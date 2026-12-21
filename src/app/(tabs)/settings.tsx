import * as LocalAuthentication from 'expo-local-authentication';
import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useColorScheme,
} from 'react-native';

import { mono, themes } from '@/constants/theme';
import { MODELS, ModelKey, selectedModel, setSelectedModel } from '@/services/ai';
import { SCAN_QUALITIES, scanQuality } from '@/services/scanner';
import {
  BackupDest,
  availableDestinations,
  backupAllPending,
  backupDestinationLabel,
  disableBackup,
  enableBackup,
  isBackupEnabled,
} from '@/services/backup';
import { getSetting, listPendingBackup, setSetting } from '@/services/db';
import { Lang, useT } from '@/services/i18n';

export default function SettingsScreen() {
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const { t, lang, setLang } = useT();
  const [enabled, setEnabled] = useState(isBackupEnabled());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const pending = listPendingBackup().length;

  const [modelName, setModelName] = useState(selectedModel().name);
  const [qualityLabel, setQualityLabel] = useState(scanQuality().label);
  const [lockEnabled, setLockEnabled] = useState(getSetting('app_lock') === '1');

  const onToggleLock = useCallback(async (value: boolean) => {
    if (!value) {
      setSetting('app_lock', '0');
      setLockEnabled(false);
      return;
    }
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !enrolled) {
      Alert.alert('Face ID unavailable', 'Set up Face ID or a passcode in iOS Settings first.');
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Enable app lock' });
    if (result.success) {
      setSetting('app_lock', '1');
      setLockEnabled(true);
    }
  }, []);


  const onPickQuality = useCallback(() => {
    Alert.alert('Scan quality', 'Applies to new scans.', [
      ...SCAN_QUALITIES.map((q) => ({
        text: `${q.label} — ${q.hint}`,
        onPress: () => {
          setSetting('scan_quality', q.key);
          setQualityLabel(q.label);
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }, []);

  const pickDestination = useCallback((onDone: () => void) => {
    const dests = availableDestinations();
    Alert.alert('Back up to', 'Files go straight from your phone to your own storage.', [
      ...dests.map((d) => ({
        text: d.configured ? d.label : `${d.label} (setup needed)`,
        onPress: async () => {
          const result = await enableBackup(d.key as BackupDest);
          if (result.ok) {
            setEnabled(true);
            onDone();
          } else {
            Alert.alert('Could not enable backup', result.error);
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }, []);

  const onToggle = useCallback(
    (value: boolean) => {
      if (!value) {
        disableBackup();
        setEnabled(false);
        return;
      }
      pickDestination(() => {});
    },
    [pickDestination]
  );

  const onPickModel = useCallback(() => {
    Alert.alert(
      'AI model',
      'High quality is noticeably smarter but needs a 2.1 GB one-time download and a recent phone.',
      [
        ...Object.values(MODELS).map((m) => ({
          text: m.name,
          onPress: () => {
            setSelectedModel(m.key as ModelKey);
            setModelName(m.name);
          },
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ]
    );
  }, []);

  const onBackupAll = useCallback(async () => {
    setBusy(true);
    try {
      const result = await backupAllPending((done, total) => setProgress(`${done}/${total}`));
      Alert.alert(
        'Backup finished',
        `${result.done} document${result.done === 1 ? '' : 's'} backed up${result.failed ? `, ${result.failed} failed` : ''}.`
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }, []);

  const Section = ({ label }: { label: string }) => (
    <Text style={[styles.section, { color: c.secondary }]}>{label}</Text>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Settings' }} />

      <Section label={t('settings_general')} />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <Pressable
          style={styles.row}
          onPress={() =>
            Alert.alert(t('language'), undefined, [
              { text: 'English', onPress: () => setLang('en' as Lang) },
              { text: 'Shqip', onPress: () => setLang('sq' as Lang) },
              { text: '简体中文', onPress: () => setLang('zh' as Lang) },
              { text: t('cancel'), style: 'cancel' },
            ])
          }>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>{t('language')}</Text>
            <Text style={[styles.rowSub, { color: c.secondary }]}>
              {lang === 'sq' ? 'Shqip' : lang === 'zh' ? '简体中文' : 'English'}
            </Text>
          </View>
        </Pressable>
      </View>

      <Section label={t('settings_security')} />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>{t('lock_title')}</Text>
            <Text style={[styles.rowSub, { color: c.secondary }]}>
{t('lock_sub')}</Text>
          </View>
          <Switch
            value={lockEnabled}
            onValueChange={onToggleLock}
            trackColor={{ true: c.accent }}
          />
        </View>
      </View>

      <Section label={t('settings_privacy')} />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>Cloud backup</Text>
            <Text style={[styles.rowSub, { color: c.secondary }]}>
              Off by default. Documents stay on this phone. If you turn it on, PDFs are saved to
              your own iCloud Drive or chosen folder — never to any iSkano server.
            </Text>
          </View>
          <Switch
            value={enabled}
            onValueChange={onToggle}
            trackColor={{ true: c.accent, false: c.toggleOff }}
          />
        </View>
        {enabled && (
          <Pressable
            style={[styles.subRow, { borderTopColor: c.hairline }]}
            onPress={() => pickDestination(() => {})}>
            <Text style={[styles.rowSub, { color: c.secondary }]}>
              Destination: {backupDestinationLabel()} · tap to change
            </Text>
          </Pressable>
        )}
        {enabled && pending > 0 && (
          <Pressable
            style={[styles.subRow, { borderTopColor: c.hairline }]}
            onPress={onBackupAll}
            disabled={busy}>
            {busy ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <ActivityIndicator color={c.accent} />
                {progress && (
                  <Text style={[styles.rowSub, { color: c.secondary, fontFamily: mono }]}>
                    {progress}
                  </Text>
                )}
              </View>
            ) : (
              <Text style={[styles.rowTitle, { color: c.accentText }]}>
                Back up {pending} existing document{pending === 1 ? '' : 's'} now
              </Text>
            )}
          </Pressable>
        )}
      </View>

      <Section label={t('settings_scanning')} />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <Pressable style={styles.row} onPress={onPickQuality}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>Scan quality</Text>
            <Text style={[styles.rowSub, { color: c.secondary }]}>{qualityLabel}</Text>
          </View>
          <Text style={[styles.rowSub, { color: c.accentText }]}>Change</Text>
        </Pressable>
      </View>

      <Section label="AI" />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <Pressable style={styles.row} onPress={onPickModel}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>On-device AI model</Text>
            <Text style={[styles.rowSub, { color: c.secondary }]}>{modelName}</Text>
          </View>
          <Text style={[styles.rowSub, { color: c.accentText }]}>Change</Text>
        </Pressable>
      </View>

      <Section label="ABOUT" />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <View style={styles.row}>
          <Text style={[styles.rowTitle, { color: c.ink }]}>Source code</Text>
          <Text style={[styles.rowSub, { color: c.secondary }]}>GPL-3.0 · open source</Text>
        </View>
        <View style={[styles.subRow, { borderTopColor: c.hairline, flexDirection: 'row', justifyContent: 'space-between' }]}>
          <Text style={[styles.rowTitle, { color: c.ink }]}>Version</Text>
          <Text style={[styles.rowSub, { color: c.secondary, fontFamily: mono }]}>1.0.0</Text>
        </View>
      </View>

      <Text style={[styles.footer, { color: c.secondary }]}>
        Every feature. No ads. No subscription. Nothing leaves your phone.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 6, paddingBottom: 60 },
  section: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.9,
    marginTop: 14,
    marginBottom: 4,
    marginLeft: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    minHeight: 50,
  },
  subRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2, lineHeight: 19 },
  footer: { textAlign: 'center', fontSize: 12, marginTop: 24, lineHeight: 18 },
});
