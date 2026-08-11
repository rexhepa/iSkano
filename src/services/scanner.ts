import TextRecognition from '@react-native-ml-kit/text-recognition';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import DocumentScanner from 'react-native-document-scanner-plugin';

import { tryBackupInBackground } from '@/services/backup';
import { getSetting, insertDocument } from '@/services/db';

export const SCAN_QUALITIES = [
  { key: 'max', label: 'Maximum', value: 100, hint: 'Best detail, biggest files' },
  { key: 'high', label: 'High', value: 90, hint: 'Near-perfect, half the size' },
  { key: 'compact', label: 'Compact', value: 75, hint: 'Small files, still sharp' },
] as const;

export function scanQuality() {
  const key = getSetting('scan_quality') ?? 'max';
  return SCAN_QUALITIES.find((q) => q.key === key) ?? SCAN_QUALITIES[0];
}

const SCANS_DIR = `${FileSystem.documentDirectory}scans/`;

const CATEGORY_RULES: [RegExp, string][] = [
  [/\b(reisepass|passeport|pasaport[ëa]?|passport)\b/i, 'Passports'],
  [
    /\b(personalausweis|ausweis|identity\s*card|id\s*card|letërnjoftim|carta\s+d'identità|aufenthaltstitel|führerschein|patent[ëa]|driv(er'?s)?\s*licen[cs]e)\b/i,
    'IDs',
  ],
  [/\b(invoice|rechnung|fatur[ëe]|faktur)/i, 'Invoices'],
  [/\b(receipt|kassenbon|quittung|kupon|bon)\b/i, 'Receipts'],
  [/\b(contract|vertrag|kontrat[ëe]|agreement|mietvertrag)/i, 'Contracts'],
];

function detectMrz(text: string): 'passport' | 'id' | null {
  const mrzLines = text
    .split('\n')
    .map((l) => l.replace(/\s/g, ''))
    .filter((l) => l.length >= 25 && /^[A-Z0-9<]+$/.test(l) && (l.match(/</g)?.length ?? 0) >= 4);
  if (mrzLines.length === 0) return null;
  return mrzLines.some((l) => l.startsWith('P<')) ? 'passport' : 'id';
}

function guessCategory(text: string): string {
  const mrz = detectMrz(text);
  if (mrz === 'passport') return 'Passports';
  if (mrz === 'id') return 'IDs';
  for (const [re, cat] of CATEGORY_RULES) if (re.test(text)) return cat;
  return 'Documents';
}

function guessTitle(text: string): string {
  const line = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length >= 4 && /[A-Za-zÀ-ž]/.test(l));
  const date = new Date().toISOString().slice(0, 10);
  return line ? `${line.slice(0, 60)} — ${date}` : `Scan ${date}`;
}

export async function scanAndSave(
  onProgress?: (done: number, total: number) => void,
  forceCategory?: string
): Promise<number | null> {
  const { scannedImages } = await DocumentScanner.scanDocument({
    croppedImageQuality: scanQuality().value,
  });
  if (!scannedImages || scannedImages.length === 0) return null;

  await FileSystem.makeDirectoryAsync(SCANS_DIR, { intermediates: true }).catch(() => {});

  const stamp = Date.now();
  const total = scannedImages.length;
  let done = 0;
  onProgress?.(0, total);

  const pages = await Promise.all(
    scannedImages.map(async (img, i) => {
      const src = img.startsWith('file://') ? img : `file://${img}`;
      const dest = `${SCANS_DIR}${stamp}-${i}.jpg`;
      await FileSystem.copyAsync({ from: src, to: dest });
      let text = '';
      try {
        const result = await TextRecognition.recognize(dest);
        text = result.text ?? '';
      } catch {}
      done++;
      onProgress?.(done, total);
      return { uri: dest, text };
    })
  );

  const allText = pages.map((p) => p.text).join('\n');
  const docId = insertDocument(
    guessTitle(allText),
    forceCategory ?? guessCategory(allText),
    pages
  );
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  tryBackupInBackground(docId);
  return docId;
}
