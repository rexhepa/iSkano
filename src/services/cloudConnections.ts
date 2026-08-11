import {
  AuthRequest,
  exchangeCodeAsync,
  makeRedirectUri,
  refreshAsync,
} from 'expo-auth-session';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';

import { DROPBOX_APP_KEY, GOOGLE_IOS_CLIENT_ID } from '@/services/cloudKeys';
import { getSetting, setSetting } from '@/services/db';

const redirectUri = makeRedirectUri({ scheme: 'scandoc', path: 'oauth' });

const GOOGLE_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

const DROPBOX_DISCOVERY = {
  authorizationEndpoint: 'https://www.dropbox.com/oauth2/authorize',
  tokenEndpoint: 'https://api.dropboxapi.com/oauth2/token',
};

export type CloudProvider = 'gdrive' | 'dropbox';

export function providerConfigured(p: CloudProvider): boolean {
  return p === 'gdrive' ? !!GOOGLE_IOS_CLIENT_ID : !!DROPBOX_APP_KEY;
}

export function providerConnected(p: CloudProvider): boolean {
  return getSetting(`${p}_connected`) === '1';
}

export async function connectProvider(p: CloudProvider): Promise<boolean> {
  const clientId = p === 'gdrive' ? GOOGLE_IOS_CLIENT_ID : DROPBOX_APP_KEY;
  const discovery = p === 'gdrive' ? GOOGLE_DISCOVERY : DROPBOX_DISCOVERY;
  const request = new AuthRequest({
    clientId,
    redirectUri,
    usePKCE: true,
    scopes: p === 'gdrive' ? ['https://www.googleapis.com/auth/drive.file'] : [],
    extraParams: p === 'dropbox' ? { token_access_type: 'offline' } : { access_type: 'offline', prompt: 'consent' },
  });
  const result = await request.promptAsync(discovery);
  if (result.type !== 'success' || !result.params.code) return false;
  const tokens = await exchangeCodeAsync(
    {
      clientId,
      code: result.params.code,
      redirectUri,
      extraParams: request.codeVerifier ? { code_verifier: request.codeVerifier } : undefined,
    },
    discovery
  );
  await SecureStore.setItemAsync(`${p}_access_token`, tokens.accessToken);
  if (tokens.refreshToken) {
    await SecureStore.setItemAsync(`${p}_refresh_token`, tokens.refreshToken);
  }
  setSetting(`${p}_connected`, '1');
  setSetting(`${p}_expires_at`, String(Date.now() + (tokens.expiresIn ?? 3600) * 1000));
  return true;
}

export async function disconnectProvider(p: CloudProvider) {
  await SecureStore.deleteItemAsync(`${p}_access_token`);
  await SecureStore.deleteItemAsync(`${p}_refresh_token`);
  setSetting(`${p}_connected`, '0');
  setSetting(`${p}_expires_at`, '0');
}

async function accessToken(p: CloudProvider): Promise<string> {
  const expires = Number(getSetting(`${p}_expires_at`) ?? 0);
  let token = (await SecureStore.getItemAsync(`${p}_access_token`)) ?? '';
  if (!token || Date.now() > expires - 60_000) {
    const refreshToken = await SecureStore.getItemAsync(`${p}_refresh_token`);
    if (!refreshToken) throw new Error('Not connected');
    const clientId = p === 'gdrive' ? GOOGLE_IOS_CLIENT_ID : DROPBOX_APP_KEY;
    const discovery = p === 'gdrive' ? GOOGLE_DISCOVERY : DROPBOX_DISCOVERY;
    const tokens = await refreshAsync({ clientId, refreshToken }, discovery);
    token = tokens.accessToken;
    await SecureStore.setItemAsync(`${p}_access_token`, token);
    setSetting(`${p}_expires_at`, String(Date.now() + (tokens.expiresIn ?? 3600) * 1000));
  }
  return token;
}

async function driveFolderId(token: string): Promise<string> {
  const cached = getSetting('gdrive_folder_id');
  if (cached) return cached;
  const q = encodeURIComponent(
    "name='iSkano' and mimeType='application/vnd.google-apps.folder' and trashed=false"
  );
  const found = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json());
  let id = found.files?.[0]?.id;
  if (!id) {
    const created = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'iSkano', mimeType: 'application/vnd.google-apps.folder' }),
    }).then((r) => r.json());
    id = created.id;
  }
  if (!id) throw new Error('Could not create Drive folder');
  setSetting('gdrive_folder_id', id);
  return id;
}

export async function uploadPdf(
  p: CloudProvider,
  localUri: string,
  name: string,
  category: string
): Promise<void> {
  const token = await accessToken(p);
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (p === 'dropbox') {
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    const res = await fetch('https://content.dropboxapi.com/2/files/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': JSON.stringify({
          path: `/${category}/${name}`,
          mode: 'add',
          autorename: true,
        }),
      },
      body: bytes,
    });
    if (!res.ok) throw new Error(`Dropbox upload failed (${res.status})`);
    return;
  }

  const folderId = await driveFolderId(token);
  const boundary = 'iskano_upload';
  const metadata = JSON.stringify({ name: `${category} — ${name}`, parents: [folderId] });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/pdf\r\nContent-Transfer-Encoding: base64\r\n\r\n${base64}\r\n--${boundary}--`;
  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (!res.ok) throw new Error(`Drive upload failed (${res.status})`);
}
