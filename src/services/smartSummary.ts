import { appleAIAvailable, chat, isModelDownloaded } from '@/services/ai';
import { getAiSummary, getPages, setAiSummary } from '@/services/db';
import { matchAnswerLanguage } from '@/services/translate';

export interface SmartSummary {
  summary: string;
  facts: { label: string; value: string }[];
}

export async function aiEngineReady(): Promise<boolean> {
  return appleAIAvailable() || (await isModelDownloaded());
}

function parseSummary(raw: string): SmartSummary | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const obj = JSON.parse(match[0]);
    if (typeof obj.summary !== 'string') return null;
    const facts = Array.isArray(obj.facts)
      ? obj.facts
          .filter(
            (f: unknown): f is { label: string; value: string } =>
              !!f &&
              typeof (f as { label?: unknown }).label === 'string' &&
              typeof (f as { value?: unknown }).value === 'string'
          )
          .slice(0, 8)
      : [];
    return { summary: obj.summary.slice(0, 300), facts };
  } catch {
    return null;
  }
}

export function getStoredSummary(docId: number): SmartSummary | null {
  const raw = getAiSummary(docId);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SmartSummary;
  } catch {
    return null;
  }
}

export async function generateSmartSummary(docId: number): Promise<SmartSummary | null> {
  const text = getPages(docId)
    .map((p) => p.text)
    .join('\n')
    .trim();
  if (text.length < 20) return null;

  const prompt = [
    'Analyze this scanned document and reply with ONLY a JSON object, no other text:',
    '{"summary": "<one short sentence in English: what this is and the single most important point>",',
    ' "facts": [{"label": "<short label>", "value": "<value>"}]}',
    'Facts to extract when present: total amount, due date or deadline, sender/company, IBAN, reference or invoice number, date of the document.',
    'Maximum 6 facts. Keep values exactly as written in the document.',
    '',
    `Document text:\n${text.slice(0, 5000)}`,
  ].join('\n');

  const raw = await chat([{ role: 'user', content: prompt }], () => {});
  const parsed = parseSummary(raw);
  if (!parsed) return null;
  parsed.summary = await matchAnswerLanguage(text.slice(0, 400), parsed.summary);
  setAiSummary(docId, JSON.stringify(parsed));
  return parsed;
}
