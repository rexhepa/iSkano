import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { getDocument, getPages } from '@/services/db';

export async function buildPdf(docId: number): Promise<{ uri: string; name: string } | null> {
  const doc = getDocument(docId);
  const pages = getPages(docId);
  if (!doc || pages.length === 0) return null;

  const imgs: string[] = [];
  for (const p of pages) {
    const b64 = await FileSystem.readAsStringAsync(p.uri, { encoding: FileSystem.EncodingType.Base64 });
    imgs.push(
      `<div style="page-break-after: always; display: flex; align-items: center; justify-content: center;">
         <img src="data:image/jpeg;base64,${b64}" style="max-width: 100%; max-height: 100%;" />
       </div>`
    );
  }

  const html = `<html><head><meta charset="utf-8" />
    <style>@page { margin: 0; } body { margin: 0; }</style>
    </head><body>${imgs.join('')}</body></html>`;

  const { uri } = await Print.printToFileAsync({ html });
  const safe = doc.title.replace(/[^\w\d\- ]+/g, '').trim().slice(0, 40) || 'scan';
  const named = `${FileSystem.cacheDirectory}${safe}.pdf`;
  await FileSystem.deleteAsync(named, { idempotent: true });
  await FileSystem.copyAsync({ from: uri, to: named });
  return { uri: named, name: `${safe}.pdf` };
}

export async function sharePdf(docId: number): Promise<void> {
  const built = await buildPdf(docId);
  if (!built) return;
  await Sharing.shareAsync(built.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
