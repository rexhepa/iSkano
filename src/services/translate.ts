import IdentifyLanguages from '@react-native-ml-kit/identify-languages';
import TranslateText from '@react-native-ml-kit/translate-text';

export const TARGET_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'sq', label: 'Shqip' },
  { code: 'fr', label: 'Français' },
  { code: 'it', label: 'Italiano' },
] as const;

function chunk(text: string, size: number): string[] {
  const parts: string[] = [];
  let current = '';
  for (const line of text.split('\n')) {
    if (current.length + line.length + 1 > size) {
      if (current) parts.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current) parts.push(current);
  return parts;
}

export async function translateDocumentText(text: string, target: string): Promise<string> {
  let source = 'en';
  try {
    const detected = await IdentifyLanguages.identify(text.slice(0, 1000));
    if (detected && detected !== 'und') source = detected.split('-')[0];
  } catch {}
  if (source === target) return text;

  const out: string[] = [];
  for (const part of chunk(text, 3000)) {
    const res: unknown = await TranslateText.translate({
      text: part,
      sourceLanguage: source as never,
      targetLanguage: target as never,
      downloadModelIfNeeded: true,
      requireWifi: false,
    } as never);
    out.push(typeof res === 'string' ? res : String((res as { text?: string })?.text ?? ''));
  }
  return out.join('\n');
}
