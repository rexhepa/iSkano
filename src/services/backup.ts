import {
  createDirAsync,
  isICloudAvailableAsync,
  uploadFileAsync,
} from '@oleg_svetlichnyi/expo-icloud-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { getDocument, getSetting, listPendingBackup, setBackedUp, setSetting } from '@/services/db';
import { buildPdf } from '@/services/pdf';

const KEY_ENABLED = 'backup_enabled';
const KEY_ANDROID_DIR = 'backup_android_dir';

export function isBackupEnabled(): boolean {
  return getSetting(KEY_ENABLED) === '1';
}

export function backupDestinationLabel(): string {
  if (Platform.OS === 'ios') return 'iCloud Drive → ScanDoc';
  const dir = getSetting(KEY_ANDROID_DIR);
  if (!dir) return 'No folder chosen';
  const decoded = decodeURIComponent(dir);
  return decoded.split(':').pop() || 'Chosen folder';
}

export async function enableBackup(): Promise<{ ok: boolean; error?: string }> {
  if (Platform.OS === 'ios') {
    const available = await isICloudAvailableAsync();
    if (!available) {
      return { ok: false, error: 'iCloud is not available. Sign in to iCloud and enable iCloud Drive in Settings.' };
    }
    setSetting(KEY_ENABLED, '1');
    return { ok: true };
  }
  const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'No folder was chosen.' };
  setSetting(KEY_ANDROID_DIR, perm.directoryUri);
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

  if (Platform.OS === 'ios') {
    await createDirAsync(doc.category).catch(() => {});
    await uploadFileAsync({
      destinationPath: `${doc.category}/${built.name}`,
      filePath: built.uri,
    });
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
