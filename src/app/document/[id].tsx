import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';

import { ScrollView, Share } from 'react-native';

import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';

import { deleteDocument, getDocument, getPages, renameDocument } from '@/services/db';
import { sharePdf } from '@/services/pdf';
import {
  SmartSummary,
  aiEngineReady,
  generateSmartSummary,
  getStoredSummary,
} from '@/services/smartSummary';
import { TARGET_LANGUAGES, translateDocumentText } from '@/services/translate';

export default function DocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const docId = Number(id);
  const router = useRouter();
  const dark = useColorScheme() === 'dark';
  const { width } = useWindowDimensions();
  const [version, setVersion] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<{ lang: string; text: string } | null>(null);
  const [summary, setSummary] = useState<SmartSummary | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const stored = getStoredSummary(docId);
    if (stored) {
      setSummary(stored);
      return;
    }
    (async () => {
      if (!(await aiEngineReady())) return;
      if (cancelled) return;
      setSummarizing(true);
      try {
        const result = await generateSmartSummary(docId);
        if (!cancelled && result) {
          setSummary(result);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      } catch {
      } finally {
        if (!cancelled) setSummarizing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [docId]);

  const copyFact = useCallback((value: string) => {
    Clipboard.setStringAsync(value);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, []);

  const doc = useMemo(() => getDocument(docId), [docId, version]);
  const pages = useMemo(() => getPages(docId), [docId, version]);

  const onRename = useCallback(() => {
    if (!doc) return;
    Alert.prompt?.('Rename document', undefined, (title) => {
      if (title?.trim()) {
        renameDocument(docId, title.trim());
        setVersion((v) => v + 1);
      }
    }, 'plain-text', doc.title);
  }, [doc, docId]);

  const onDelete = useCallback(() => {
    Alert.alert('Delete document?', 'This removes the scan and its pages from your phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteDocument(docId);
          router.back();
        },
      },
    ]);
  }, [docId, router]);

  const onShare = useCallback(async () => {
    setSharing(true);
    try {
      await sharePdf(docId);
    } catch (e) {
      Alert.alert('Could not create PDF', String(e));
    } finally {
      setSharing(false);
    }
  }, [docId]);

  const onTranslate = useCallback(() => {
    const fullText = pages.map((p) => p.text).join('\n').trim();
    if (!fullText) {
      Alert.alert('No text found', 'This document has no recognized text to translate.');
      return;
    }
    Alert.alert('Translate to', 'The language pack downloads once, then works offline.', [
      ...TARGET_LANGUAGES.map((l) => ({
        text: l.label,
        onPress: async () => {
          setTranslating(true);
          try {
            const text = await translateDocumentText(fullText, l.code);
            setTranslation({ lang: l.label, text });
          } catch (e) {
            Alert.alert('Translation failed', String(e));
          } finally {
            setTranslating(false);
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }, [pages]);

  const c = dark ? palette.dark : palette.light;
  if (!doc) return null;

  if (translation) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: `Translation — ${translation.lang}` }} />
        <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingBottom: 120 }}>
          <Text style={{ color: c.text, fontSize: 16, lineHeight: 24 }}>{translation.text}</Text>
        </ScrollView>
        <View style={styles.barStack}>
          <View style={styles.bar}>
            <Pressable
              style={[styles.btn, { backgroundColor: '#1D9E75' }]}
              onPress={() => Share.share({ message: translation.text })}>
              <Text style={styles.btnText}>Share text</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, { backgroundColor: '#534AB7' }]}
              onPress={() => setTranslation(null)}>
              <Text style={styles.btnText}>Back to scan</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Stack.Screen options={{ title: doc.category }} />
      <Pressable onPress={onRename}>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
          {doc.title}
        </Text>
        <Text style={[styles.meta, { color: c.muted }]}>
          {pages.length} {pages.length === 1 ? 'page' : 'pages'} ·{' '}
          {new Date(doc.created_at).toLocaleString()} · tap title to rename
        </Text>
      </Pressable>

      <FlatList
        data={pages}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 12 }}
        ListHeaderComponent={
          summary || summarizing ? (
            <View style={[styles.aiCard, { backgroundColor: c.card }]}>
              <Text style={styles.aiCardLabel}>AI summary</Text>
              {summarizing && !summary ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="small" color="#1D9E75" />
                  <Text style={{ color: c.muted, fontSize: 14 }}>Reading your document…</Text>
                </View>
              ) : summary ? (
                <>
                  <Text style={{ color: c.text, fontSize: 15, lineHeight: 21 }}>
                    {summary.summary}
                  </Text>
                  {summary.facts.length > 0 && (
                    <View style={styles.factWrap}>
                      {summary.facts.map((f, i) => (
                        <Pressable
                          key={i}
                          style={[styles.factChip, { borderColor: '#1D9E75' }]}
                          onPress={() => copyFact(f.value)}>
                          <Text style={{ color: c.muted, fontSize: 11 }}>{f.label}</Text>
                          <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>
                            {f.value}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  <Text style={{ color: c.muted, fontSize: 11 }}>Tap a value to copy it</Text>
                </>
              ) : null}
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Image
            source={{ uri: item.uri }}
            style={{
              width: width - 32,
              height: (width - 32) * 1.35,
              alignSelf: 'center',
              marginBottom: 16,
              borderRadius: 8,
              backgroundColor: '#fff',
            }}
            resizeMode="contain"
          />
        )}
      />

      <View style={styles.barStack}>
        <View style={styles.bar}>
          <Pressable
            style={[styles.btn, { backgroundColor: '#534AB7' }]}
            onPress={onTranslate}
            disabled={translating}>
            {translating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Translate</Text>
            )}
          </Pressable>
          <Pressable
            style={[styles.btn, { backgroundColor: '#185FA5' }]}
            onPress={() => router.push(`/ask?docId=${docId}`)}>
            <Text style={styles.btnText}>Ask AI</Text>
          </Pressable>
        </View>
        <View style={styles.bar}>
          <Pressable style={[styles.btn, { backgroundColor: '#1D9E75' }]} onPress={onShare} disabled={sharing}>
            {sharing ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Share PDF</Text>}
          </Pressable>
          <Pressable style={[styles.btn, { backgroundColor: '#A32D2D' }]} onPress={onDelete}>
            <Text style={styles.btnText}>Delete</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const palette = {
  light: { bg: '#F7F6F2', card: '#FFFFFF', text: '#1C1C1A', muted: '#75746E' },
  dark: { bg: '#161614', card: '#232320', text: '#F3F2ED', muted: '#9C9B93' },
};

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 20, fontWeight: '700', marginTop: 12 },
  meta: { fontSize: 12, marginTop: 4 },
  aiCard: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    gap: 8,
  },
  aiCardLabel: {
    color: '#1D9E75',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  factWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  factChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  barStack: {
    position: 'absolute',
    bottom: 32,
    left: 16,
    right: 16,
    gap: 10,
  },
  bar: {
    flexDirection: 'row',
    gap: 12,
  },
  btn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
