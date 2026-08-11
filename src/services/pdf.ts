import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { getDocument, getFilter, getPages } from '@/services/db';

export const PDF_FILTERS = [
  { key: 'original', label: 'Original', css: 'none' },
  { key: 'document', label: 'Document', css: 'contrast(1.25) brightness(1.08) saturate(0.85)' },
  { key: 'grayscale', label: 'Grayscale', css: 'grayscale(1) contrast(1.1)' },
  { key: 'bw', label: 'B&W', css: 'grayscale(1) contrast(2.4) brightness(1.15)' },
  { key: 'ink', label: 'Save ink', css: 'grayscale(1) brightness(1.35) contrast(0.95)' },
] as const;

function filterCss(key: string): string {
  return PDF_FILTERS.find((f) => f.key === key)?.css ?? 'none';
}

export async function buildPdf(
  docId: number,
  opts?: { signaturePath?: string }
): Promise<{ uri: string; name: string } | null> {
  const doc = getDocument(docId);
  const pages = getPages(docId);
  if (!doc || pages.length === 0) return null;

  let sigTag = '';
  if (opts?.signaturePath) {
    const sig = await FileSystem.readAsStringAsync(opts.signaturePath, {
      encoding: FileSystem.EncodingType.Base64,
    });
    sigTag = `<img src="data:image/png;base64,${sig}"
      style="position: absolute; bottom: 6%; right: 6%; width: 26%; mix-blend-mode: multiply;" />`;
  }

  const css = filterCss(getFilter(docId));
  const imgs: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const b64 = await FileSystem.readAsStringAsync(pages[i].uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const isLast = i === pages.length - 1;
    imgs.push(
      `<div style="page-break-after: always; position: relative; display: flex; align-items: center; justify-content: center;">
         <img src="data:image/jpeg;base64,${b64}" style="max-width: 100%; max-height: 100%; filter: ${css};" />
         ${isLast ? sigTag : ''}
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

export async function sharePdf(docId: number, opts?: { signaturePath?: string }): Promise<void> {
  const built = await buildPdf(docId, opts);
  if (!built) return;
  await Sharing.shareAsync(built.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}

export async function shareIdCardPdf(docId: number): Promise<void> {
  const doc = getDocument(docId);
  const pages = getPages(docId).slice(0, 2);
  if (!doc || pages.length === 0) return;

  const sides: string[] = [];
  for (const p of pages) {
    const b64 = await FileSystem.readAsStringAsync(p.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    sides.push(
      `<img src="data:image/jpeg;base64,${b64}"
        style="max-width: 62%; max-height: 40%; border-radius: 8px;" />`
    );
  }

  const html = `<html><head><meta charset="utf-8" />
    <style>@page { margin: 0; } body { margin: 0; }</style>
    </head><body>
    <div style="height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5vh;">
      ${sides.join('')}
    </div>
    </body></html>`;

  const { uri } = await Print.printToFileAsync({ html });
  const named = `${FileSystem.cacheDirectory}ID card.pdf`;
  await FileSystem.deleteAsync(named, { idempotent: true });
  await FileSystem.copyAsync({ from: uri, to: named });
  await Sharing.shareAsync(named, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
