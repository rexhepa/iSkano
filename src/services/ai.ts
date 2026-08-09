import { apple } from '@react-native-ai/apple';
import { streamText } from 'ai';
import * as FileSystem from 'expo-file-system/legacy';
import { initLlama, LlamaContext } from 'llama.rn';
import { Platform } from 'react-native';

export function appleAIAvailable(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return apple.isAvailable();
  } catch {
    return false;
  }
}

export const MODEL_INFO = {
  name: 'Qwen 2.5 1.5B Instruct',
  sizeLabel: '1.0 GB',
  url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
};

const MODELS_DIR = `${FileSystem.documentDirectory}models/`;
const MODEL_PATH = `${MODELS_DIR}qwen2.5-1.5b-instruct-q4_k_m.gguf`;

let context: LlamaContext | null = null;

export async function isModelDownloaded(): Promise<boolean> {
  const info = await FileSystem.getInfoAsync(MODEL_PATH);
  return info.exists && (info.size ?? 0) > 500_000_000;
}

export async function downloadModel(onProgress: (fraction: number) => void): Promise<void> {
  await FileSystem.makeDirectoryAsync(MODELS_DIR, { intermediates: true }).catch(() => {});
  const download = FileSystem.createDownloadResumable(MODEL_INFO.url, MODEL_PATH, {}, (p) => {
    if (p.totalBytesExpectedToWrite > 0) {
      onProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
    }
  });
  const result = await download.downloadAsync();
  if (!result || result.status !== 200) {
    await FileSystem.deleteAsync(MODEL_PATH, { idempotent: true });
    throw new Error(`Download failed (status ${result?.status ?? 'unknown'})`);
  }
}

export async function deleteModel(): Promise<void> {
  if (context) {
    await context.release().catch(() => {});
    context = null;
  }
  await FileSystem.deleteAsync(MODEL_PATH, { idempotent: true });
}

async function getContext(): Promise<LlamaContext> {
  if (!context) {
    context = await initLlama({
      model: MODEL_PATH.replace('file://', ''),
      n_ctx: 4096,
      n_gpu_layers: 99,
    });
  }
  return context;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function chat(
  messages: ChatMessage[],
  onToken: (partial: string) => void
): Promise<string> {
  if (appleAIAvailable()) {
    const result = streamText({ model: apple(), messages });
    let acc = '';
    for await (const chunk of result.textStream) {
      acc += chunk;
      onToken(acc);
    }
    return acc.trim();
  }

  const ctx = await getContext();
  let acc = '';
  const result = await ctx.completion(
    {
      messages,
      n_predict: 512,
      temperature: 0.4,
      stop: ['<|im_end|>', '<|endoftext|>'],
    },
    (data) => {
      acc += data.token;
      onToken(acc);
    }
  );
  return result.text?.trim() || acc.trim();
}

export function documentSystemPrompt(title: string, text: string): string {
  return [
    'You are ScanDoc AI, a helpful assistant that answers questions about a scanned document.',
    'Answer briefly and only from the document text. If the answer is not in the document, say so.',
    'Reply in the same language the user writes in.',
    `Document title: ${title}`,
    `Document text:\n${text.slice(0, 6000)}`,
  ].join('\n\n');
}
