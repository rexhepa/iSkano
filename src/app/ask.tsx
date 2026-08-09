import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';

import {
  ChatMessage,
  MODEL_INFO,
  appleAIAvailable,
  chat,
  documentSystemPrompt,
  downloadModel,
  isModelDownloaded,
} from '@/services/ai';
import { getDocument, getPages } from '@/services/db';
import { matchAnswerLanguage } from '@/services/translate';

type Bubble = { role: 'user' | 'assistant'; content: string };

export default function AskScreen() {
  const { docId } = useLocalSearchParams<{ docId: string }>();
  const dark = useColorScheme() === 'dark';
  const c = dark ? palette.dark : palette.light;

  const [modelReady, setModelReady] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [input, setInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const listRef = useRef<FlatList>(null);

  const systemPrompt = useMemo(() => {
    const id = Number(docId);
    const doc = getDocument(id);
    if (!doc) return 'You are ScanDoc AI, a helpful assistant.';
    const text = getPages(id)
      .map((p) => p.text)
      .join('\n');
    return documentSystemPrompt(doc.title, text);
  }, [docId]);

  useEffect(() => {
    if (appleAIAvailable()) {
      setModelReady(true);
    } else {
      isModelDownloaded().then(setModelReady);
    }
  }, []);

  const onDownload = useCallback(async () => {
    setProgress(0);
    try {
      await downloadModel(setProgress);
      setModelReady(true);
    } catch (e) {
      Alert.alert('Download failed', String(e));
    } finally {
      setProgress(null);
    }
  }, []);

  const onSend = useCallback(async () => {
    const question = input.trim();
    if (!question || generating) return;
    setInput('');
    setGenerating(true);
    const history: Bubble[] = [...bubbles, { role: 'user', content: question }];
    setBubbles([...history, { role: 'assistant', content: '…' }]);
    try {
      const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt }, ...history];
      const answer = await chat(messages, (partial) => {
        setBubbles([...history, { role: 'assistant', content: partial }]);
        listRef.current?.scrollToEnd({ animated: false });
      });
      const localized = await matchAnswerLanguage(question, answer);
      setBubbles([...history, { role: 'assistant', content: localized }]);
    } catch (e) {
      setBubbles([...history, { role: 'assistant', content: `Something went wrong: ${e}` }]);
    } finally {
      setGenerating(false);
    }
  }, [input, generating, bubbles, systemPrompt]);

  if (modelReady === null) return null;

  if (!modelReady) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: 'Ask AI' }} />
        <View style={styles.setup}>
          <Text style={[styles.setupTitle, { color: c.text }]}>One-time AI setup</Text>
          <Text style={[styles.setupBody, { color: c.muted }]}>
            ScanDoc uses a free, open-source AI ({MODEL_INFO.name}) that runs entirely on your
            phone. Download it once ({MODEL_INFO.sizeLabel}, Wi-Fi recommended) and your questions
            never leave your device. No account, no subscription.
          </Text>
          {progress !== null ? (
            <View style={styles.progressWrap}>
              <View style={[styles.progressBar, { backgroundColor: c.border }]}>
                <View
                  style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]}
                />
              </View>
              <Text style={[styles.setupBody, { color: c.muted }]}>
                {Math.round(progress * 100)}%
              </Text>
            </View>
          ) : (
            <Pressable style={styles.downloadBtn} onPress={onDownload}>
              <Text style={styles.btnText}>Download AI model</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: c.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: 'Ask AI' }} />
      <FlatList
        ref={listRef}
        data={bubbles}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListEmptyComponent={
          <Text style={[styles.setupBody, { color: c.muted, textAlign: 'center', marginTop: 40 }]}>
            Ask anything about this document — a summary, a date, an amount, what you need to do
            next. Answers are generated on your phone
            {appleAIAvailable() ? ' by Apple Intelligence' : ''}.
          </Text>
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.role === 'user'
                ? { alignSelf: 'flex-end', backgroundColor: '#1D9E75' }
                : { alignSelf: 'flex-start', backgroundColor: c.card },
            ]}>
            <Text style={{ color: item.role === 'user' ? '#fff' : c.text, fontSize: 15 }}>
              {item.content}
            </Text>
          </View>
        )}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
      />
      <View style={[styles.inputBar, { borderColor: c.border, backgroundColor: c.bg }]}>
        <TextInput
          style={[styles.input, { backgroundColor: c.card, color: c.text }]}
          placeholder="Ask about this document…"
          placeholderTextColor={c.muted}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={onSend}
          editable={!generating}
        />
        <Pressable style={[styles.sendBtn, generating && { opacity: 0.5 }]} onPress={onSend}>
          {generating ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Send</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const palette = {
  light: { bg: '#F7F6F2', card: '#FFFFFF', text: '#1C1C1A', muted: '#75746E', border: '#E6E4DC' },
  dark: { bg: '#161614', card: '#232320', text: '#F3F2ED', muted: '#9C9B93', border: '#33322E' },
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  setup: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, gap: 16 },
  setupTitle: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  setupBody: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  downloadBtn: {
    backgroundColor: '#1D9E75',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  progressWrap: { gap: 8 },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, backgroundColor: '#1D9E75' },
  bubble: { maxWidth: '85%', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  inputBar: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15 },
  sendBtn: {
    backgroundColor: '#1D9E75',
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
});
