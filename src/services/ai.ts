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

export const MODELS = {
  standard: {
    key: 'standard' as const,
    name: 'Qwen 2.5 1.5B (Standard)',
    sizeLabel: '1.0 GB',
    minBytes: 500_000_000,
    url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    file: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
  },
  high: {
    key: 'high' as const,
    name: 'Qwen 2.5 3B (High quality)',
    sizeLabel: '2.1 GB',
    minBytes: 1_500_000_000,
    url: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',
    file: 'qwen2.5-3b-instruct-q4_k_m.gguf',
  },
};
export type ModelKey = keyof typeof MODELS;

const MODELS_DIR = `${FileSystem.documentDirectory}models/`;

import { getSetting, setSetting } from '@/services/db';

export function selectedModel() {
  const key = (getSetting('ai_model') as ModelKey) ?? 'standard';
  return MODELS[key] ?? MODELS.standard;
}

export function setSelectedModel(key: ModelKey) {
  setSetting('ai_model', key);
  if (context) {
    context.release().catch(() => {});
    context = null;
  }
}

let context: LlamaContext | null = null;
let contextFile: string | null = null;

export async function isModelDownloaded(): Promise<boolean> {
  const m = selectedModel();
  const info = await FileSystem.getInfoAsync(`${MODELS_DIR}${m.file}`);
  return info.exists && (info.size ?? 0) > m.minBytes;
}

export async function downloadModel(onProgress: (fraction: number) => void): Promise<void> {
  const m = selectedModel();
  const path = `${MODELS_DIR}${m.file}`;
  await FileSystem.makeDirectoryAsync(MODELS_DIR, { intermediates: true }).catch(() => {});
  const download = FileSystem.createDownloadResumable(m.url, path, {}, (p) => {
    if (p.totalBytesExpectedToWrite > 0) {
      onProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
    }
  });
  const result = await download.downloadAsync();
  if (!result || result.status !== 200) {
    await FileSystem.deleteAsync(path, { idempotent: true });
    throw new Error(`Download failed (status ${result?.status ?? 'unknown'})`);
  }
}

export async function deleteModel(): Promise<void> {
  if (context) {
    await context.release().catch(() => {});
    context = null;
  }
  for (const m of Object.values(MODELS)) {
    await FileSystem.deleteAsync(`${MODELS_DIR}${m.file}`, { idempotent: true });
  }
}

async function getContext(): Promise<LlamaContext> {
  const m = selectedModel();
  const path = `${MODELS_DIR}${m.file}`;
  if (context && contextFile !== m.file) {
    await context.release().catch(() => {});
    context = null;
  }
  if (!context) {
    context = await initLlama({
      model: path.replace('file://', ''),
      n_ctx: 4096,
      n_gpu_layers: 99,
    });
    contextFile = m.file;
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
    'You are iSkano AI, a helpful assistant that answers questions about a scanned document.',
    'Answer briefly and only from the document text. If the answer is not in the document, say so.',
    'Reply in the same language the user writes in.',
    `Document title: ${title}`,
    `Document text:\n${text.slice(0, 6000)}`,
  ].join('\n\n');
}
