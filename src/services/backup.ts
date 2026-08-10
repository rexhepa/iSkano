import {
  createDirAsync,
  isICloudAvailableAsync,
  uploadFileAsync,
} from '@oleg_svetlichnyi/expo-icloud-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import {
  CloudProvider,
  connectProvider,
  providerConfigured,
  uploadPdf,
} from '@/services/cloudConnections';
import { getDocument, getSetting, listPendingBackup, setBackedUp, setSetting } from '@/services/db';
import { buildPdf } from '@/services/pdf';

const KEY_ENABLED = 'backup_enabled';
const KEY_DEST = 'backup_dest';
const KEY_ANDROID_DIR = 'backup_android_dir';

export type BackupDest = 'icloud' | 'gdrive' | 'dropbox' | 'folder';

export function isBackupEnabled(): boolean {
  return getSetting(KEY_ENABLED) === '1';
}

export function backupDestination(): BackupDest {
  const stored = getSetting(KEY_DEST) as BackupDest | null;
  if (stored) return stored;
  return Platform.OS === 'ios' ? 'icloud' : 'folder';
}

export function backupDestinationLabel(): string {
  switch (backupDestination()) {
    case 'icloud':
      return 'iCloud Drive → iSkano';
    case 'gdrive':
      return 'Google Drive → iSkano';
    case 'dropbox':
      return 'Dropbox → Apps/iSkano';
    case 'folder': {
      const dir = getSetting(KEY_ANDROID_DIR);
      if (!dir) return 'No folder chosen';
      return decodeURIComponent(dir).split(':').pop() || 'Chosen folder';
    }
  }
}

export function availableDestinations(): { key: BackupDest; label: string; configured: boolean }[] {
  const dests: { key: BackupDest; label: string; configured: boolean }[] = [];
  if (Platform.OS === 'ios') dests.push({ key: 'icloud', label: 'iCloud Drive', configured: true });
  if (Platform.OS === 'android')
    dests.push({ key: 'folder', label: 'A folder I choose', configured: true });
  dests.push({ key: 'gdrive', label: 'Google Drive', configured: providerConfigured('gdrive') });
  dests.push({ key: 'dropbox', label: 'Dropbox', configured: providerConfigured('dropbox') });
  return dests;
}

export async function enableBackup(dest: BackupDest): Promise<{ ok: boolean; error?: string }> {
  if (dest === 'icloud') {
    const available = await isICloudAvailableAsync();
    if (!available) {
      return {
        ok: false,
        error: 'iCloud is not available. Sign in to iCloud and enable iCloud Drive in Settings.',
      };
    }
  } else if (dest === 'folder') {
    const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!perm.granted) return { ok: false, error: 'No folder was chosen.' };
    setSetting(KEY_ANDROID_DIR, perm.directoryUri);
  } else {
    if (!providerConfigured(dest as CloudProvider)) {
      return {
        ok: false,
        error:
          dest === 'gdrive'
            ? 'Google Drive needs a one-time developer setup (OAuth client id) before it can be connected.'
            : 'Dropbox needs a one-time developer setup (app key) before it can be connected.',
      };
    }
    const connected = await connectProvider(dest as CloudProvider);
    if (!connected) return { ok: false, error: 'Sign-in was cancelled.' };
  }
  setSetting(KEY_DEST, dest);
  setSetting(KEY_ENABLED, '1');
  return { ok: true };
}

export function disableBackup() {
  setSetting(KEY_ENABLED, '0');
}

export async function backupDocument(docId: number): Promise<boolean> {
  if (!isBackupEnabled()) return false;
  const doc = getDocument(docId);
  if (!doc) return false;
  const built = await buildPdf(docId);
  if (!built) return false;
  const dest = backupDestination();

  if (dest === 'icloud') {
    await createDirAsync(doc.category).catch(() => {});
    await uploadFileAsync({
      destinationPath: `${doc.category}/${built.name}`,
      filePath: built.uri,
    });
  } else if (dest === 'gdrive' || dest === 'dropbox') {
    await uploadPdf(dest, built.uri, built.name, doc.category);
  } else {
    const dir = getSetting(KEY_ANDROID_DIR);
    if (!dir) return false;
    const base64 = await FileSystem.readAsStringAsync(built.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
      dir,
      built.name.replace(/\.pdf$/, ''),
      'application/pdf'
    );
    await FileSystem.writeAsStringAsync(fileUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }
  setBackedUp(docId, true);
  return true;
}

export async function backupAllPending(
  onProgress?: (done: number, total: number) => void
): Promise<{ done: number; failed: number }> {
  const pending = listPendingBackup();
  let done = 0;
  let failed = 0;
  for (const id of pending) {
    try {
      if (await backupDocument(id)) done++;
      else failed++;
    } catch {
      failed++;
    }
    onProgress?.(done + failed, pending.length);
  }
  return { done, failed };
}

export function tryBackupInBackground(docId: number) {
  backupDocument(docId).catch(() => {});
}
