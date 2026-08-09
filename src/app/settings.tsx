import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  useColorScheme,
} from 'react-native';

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
  const c = dark ? palette.dark : palette.light;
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

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Stack.Screen options={{ title: 'Settings' }} />

      <View style={[styles.card, { backgroundColor: c.card }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.text }]}>Auto-backup new scans</Text>
            <Text style={[styles.rowSub, { color: c.muted }]}>
              Each scan is saved as a PDF to your own storage — never to any ScanDoc server.
            </Text>
          </View>
          <Switch value={enabled} onValueChange={onToggle} trackColor={{ true: '#1D9E75' }} />
        </View>
        {enabled && (
          <Text style={[styles.dest, { color: c.muted }]}>
            Destination: {backupDestinationLabel()}
          </Text>
        )}
      </View>

      {enabled && pending > 0 && (
        <Pressable style={styles.backupBtn} onPress={onBackupAll} disabled={busy}>
          {busy ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <ActivityIndicator color="#fff" />
              {progress && <Text style={styles.btnText}>{progress}</Text>}
            </View>
          ) : (
            <Text style={styles.btnText}>
              Back up {pending} existing document{pending === 1 ? '' : 's'} now
            </Text>
          )}
        </Pressable>
      )}

      <Text style={[styles.note, { color: c.muted }]}>
        On iPhone, backups go to iCloud Drive under ScanDoc, sorted by category. On Android you
        choose any folder — including a Google Drive folder — and PDFs are saved there.
      </Text>
    </View>
  );
}

const palette = {
  light: { bg: '#F7F6F2', card: '#FFFFFF', text: '#1C1C1A', muted: '#75746E' },
  dark: { bg: '#161614', card: '#232320', text: '#F3F2ED', muted: '#9C9B93' },
};

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16, gap: 16 },
  card: { borderRadius: 14, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  dest: { fontSize: 13 },
  backupBtn: {
    backgroundColor: '#1D9E75',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  note: { fontSize: 13, lineHeight: 19 },
});
