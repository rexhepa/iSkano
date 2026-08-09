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
import {
  backupAllPending,
  backupDestinationLabel,
  disableBackup,
  enableBackup,
  isBackupEnabled,
} from '@/services/backup';
import { listPendingBackup } from '@/services/db';

export default function SettingsScreen() {
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const [enabled, setEnabled] = useState(isBackupEnabled());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const pending = listPendingBackup().length;

  const onToggle = useCallback(async (value: boolean) => {
    if (!value) {
      disableBackup();
      setEnabled(false);
      return;
    }
    const result = await enableBackup();
    if (result.ok) {
      setEnabled(true);
    } else {
      Alert.alert('Could not enable backup', result.error);
    }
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

      <Section label="PRIVACY" />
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
          <View style={[styles.subRow, { borderTopColor: c.hairline }]}>
            <Text style={[styles.rowSub, { color: c.secondary }]}>
              Destination: {backupDestinationLabel()}
            </Text>
          </View>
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

      <Section label="SCANNING" />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <View style={styles.row}>
          <Text style={[styles.rowTitle, { color: c.ink }]}>Scan quality</Text>
          <Text style={[styles.rowSub, { color: c.secondary }]}>Maximum</Text>
        </View>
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
