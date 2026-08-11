import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  FadeInUp,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const fanIn = (i: number) => {
  const rot = [-7, -3, 4][i % 3];
  const delay = i * 80;
  return () => {
    'worklet';
    return {
      initialValues: {
        opacity: 0,
        transform: [{ rotate: `${rot}deg` }, { scale: 0.85 }, { translateY: 24 }],
      },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: 180 })),
        transform: [
          { rotate: withDelay(delay, withSpring('0deg', { damping: 18, stiffness: 160 })) },
          { scale: withDelay(delay, withSpring(1, { damping: 18, stiffness: 160 })) },
          { translateY: withDelay(delay, withSpring(0, { damping: 12, stiffness: 300 })) },
        ],
      },
    };
  };
};

import { Beam } from '@/components/Beam';
import { mono, themes } from '@/constants/theme';
import * as ImageManipulator from 'expo-image-manipulator';

import {
  deleteDocument,
  getDocument,
  getFilter,
  getPages,
  getSetting,
  renameDocument,
  setFilter,
  updatePageUri,
} from '@/services/db';
import { useT } from '@/services/i18n';
import { PDF_FILTERS, shareIdCardPdf, sharePdf } from '@/services/pdf';
import { shareAsWord } from '@/services/word';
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
  const c = dark ? themes.dark : themes.light;
  const { t } = useT();
  const [version, setVersion] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<{ lang: string; text: string } | null>(null);
  const [summary, setSummary] = useState<SmartSummary | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [filter, setFilterState] = useState('original');
  const { width: screenW, height: screenH } = useWindowDimensions();

  const doc = useMemo(() => getDocument(docId), [docId, version]);
  const pages = useMemo(() => getPages(docId), [docId, version]);


  useEffect(() => {
    setFilterState(getFilter(docId));
  }, [docId]);

  const onRotate = useCallback(async () => {
    if (!viewerUri || rotating) return;
    const page = pages.find((p) => p.uri === viewerUri);
    if (!page) return;
    setRotating(true);
    try {
      const result = await ImageManipulator.manipulateAsync(viewerUri, [{ rotate: 90 }], {
        compress: 1,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      updatePageUri(page.id, result.uri);
      setViewerUri(result.uri);
      setVersion((v) => v + 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (e) {
      Alert.alert('Could not rotate page', String(e));
    } finally {
      setRotating(false);
    }
  }, [viewerUri, rotating, pages]);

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

  const copyFact = useCallback((value: string, idx: number) => {
    Clipboard.setStringAsync(value);
    Haptics.selectionAsync().catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 900);
  }, []);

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
    Alert.alert(t('delete_q'), t('delete_body'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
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
    Alert.alert(t('translate_to'), t('translate_body'), [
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
      { text: t('cancel'), style: 'cancel' as const },
    ]);
  }, [pages, t]);

  if (!doc) return null;

  if (translation) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: `Translation — ${translation.lang}` }} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
          <Text style={{ color: c.ink, fontSize: 16, lineHeight: 24 }}>{translation.text}</Text>
        </ScrollView>
        <View style={styles.overlayBar}>
          <Pressable
            style={[styles.tile, { backgroundColor: c.card, borderColor: c.hairline }]}
            onPress={() => Share.share({ message: translation.text })}>
            <Text style={[styles.tileLabel, { color: c.accentText }]}>Share text</Text>
          </Pressable>
          <Pressable
            style={[styles.tile, { backgroundColor: c.card, borderColor: c.hairline }]}
            onPress={() => setTranslation(null)}>
            <Text style={[styles.tileLabel, { color: c.ink }]}>Back to scan</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const onSign = async () => {
    const sigPath = getSetting('signature_path');
    if (!sigPath) {
      Alert.alert(
        'Draw your signature first',
        'You only do this once — then any document can be signed and shared in one tap.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Draw signature', onPress: () => router.push('/sign') },
        ]
      );
      return;
    }
    setSharing(true);
    try {
      await sharePdf(docId, { signaturePath: sigPath });
    } catch (e) {
      Alert.alert('Could not sign', String(e));
    } finally {
      setSharing(false);
    }
  };

  const tiles = [
    { label: translating ? '…' : t('translate'), color: c.accentText, onPress: onTranslate },
    { label: t('ask_ai'), color: c.accentText, onPress: () => router.push(`/ask?docId=${docId}`) },
    { label: t('text'), color: c.accentText, onPress: () => router.push(`/text?docId=${docId}`) },
    { label: t('to_word'), color: c.accentText, onPress: () => shareAsWord(docId) },
    { label: sharing ? '…' : t('share_pdf'), color: c.accentText, onPress: onShare },
    { label: t('sign_send'), color: c.accentText, onPress: onSign },
    ...(pages.length === 2 || ((doc.category === 'IDs' || doc.category === 'Passports') && pages.length <= 2)
      ? [{ label: t('id_card_pdf'), color: c.accentText, onPress: () => shareIdCardPdf(docId) }]
      : []),
    { label: t('delete'), color: c.delete, onPress: onDelete },
  ];

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: c.bg }]}
      contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ title: doc.category }} />

      <Pressable onPress={onRename} style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Text style={[styles.title, { color: c.ink }]} numberOfLines={2}>
          {doc.title}
        </Text>
        <Text style={[styles.meta, { color: c.secondary }]}>
{pages.length} {pages.length === 1 ? t('page') : t('pages')} · {t('scanned')}{' '}
          {new Date(doc.created_at).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          })}{' '}
          · {t('rename_hint')}
        </Text>
      </Pressable>

      <FlatList
        horizontal
        data={pages}
        keyExtractor={(p) => String(p.id)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingVertical: 16 }}
        renderItem={({ item, index }) => (
          <Animated.View entering={fanIn(index)}>
            <Pressable
              onPress={() => setViewerUri(item.uri)}
              accessibilityRole="button"
              accessibilityLabel={`Open page ${index + 1}`}>
              <Image
                source={{ uri: item.uri }}
                style={[styles.pageThumb, { borderColor: c.hairline }]}
              />
            </Pressable>
          </Animated.View>
        )}
      />

      <Modal
        visible={viewerUri !== null}
        animationType="fade"
        onRequestClose={() => setViewerUri(null)}>
        <View style={styles.viewerRoot}>
          <ScrollView
            maximumZoomScale={5}
            minimumZoomScale={1}
            contentContainerStyle={{ width: screenW, height: screenH }}
            centerContent>
            {viewerUri && (
              <Image
                source={{ uri: viewerUri }}
                style={{ width: screenW, height: screenH }}
                resizeMode="contain"
              />
            )}
          </ScrollView>
          <Pressable
            style={styles.viewerClose}
            onPress={() => setViewerUri(null)}
            accessibilityRole="button"
            accessibilityLabel="Close">
            <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>✕</Text>
          </Pressable>
          <Pressable
            style={[styles.viewerClose, { right: 72 }]}
            onPress={onRotate}
            disabled={rotating}
            accessibilityRole="button"
            accessibilityLabel="Rotate page">
            {rotating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>⟳</Text>
            )}
          </Pressable>
        </View>
      </Modal>

      <View style={styles.filterRow}>
        {PDF_FILTERS.map((f) => (
          <Pressable
            key={f.key}
            style={[
              styles.filterChip,
              {
                backgroundColor: filter === f.key ? c.accent : c.card,
                borderColor: filter === f.key ? c.accent : c.hairline,
              },
            ]}
            onPress={() => {
              setFilter(docId, f.key);
              setFilterState(f.key);
              Haptics.selectionAsync().catch(() => {});
            }}
            accessibilityRole="button">
            <Text
              style={{
                color: filter === f.key ? '#fff' : c.secondary,
                fontSize: 12,
                fontWeight: '600',
              }}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.filterHint, { color: c.secondary }]}>
{t('filter_hint')}</Text>

      {(summary || summarizing) && (
        <View style={[styles.aiCard, { backgroundColor: c.card, borderColor: c.hairline }]}>
          <View style={styles.aiCardHeader}>
            <Text style={[styles.aiCardLabel, { color: c.accent }]}>{t('ai_summary')}</Text>
            <View style={[styles.onDevicePill, { backgroundColor: c.chipBg }]}>
              <Text style={{ color: c.chipText, fontSize: 10, fontWeight: '600' }}>{t('on_device')}</Text>
            </View>
          </View>

          {summarizing && !summary ? (
            <View style={{ gap: 8 }}>
              <View style={[styles.skeleton, { backgroundColor: c.hairline }]} />
              <View style={[styles.skeleton, { backgroundColor: c.hairline, width: '70%' }]} />
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Beam height={72} radius={16} />
              </View>
            </View>
          ) : summary ? (
            <>
              <Text style={{ color: c.ink, fontSize: 15, lineHeight: 22 }}>{summary.summary}</Text>
              {summary.facts.length > 0 && (
                <View style={styles.factWrap}>
                  {summary.facts.map((f, i) => (
                    <Animated.View key={i} entering={FadeInUp.delay(i * 60).duration(150)}>
                      <Pressable
                        style={[
                          styles.chip,
                          {
                            backgroundColor: copiedIdx === i ? c.accent : c.chipBg,
                          },
                        ]}
                        onPress={() => copyFact(f.value, i)}
                        accessibilityRole="button"
                        accessibilityLabel={`Copy ${f.label}`}>
                        <Text
                          style={{
                            color: copiedIdx === i ? '#fff' : c.chipText,
                            fontSize: 12.5,
                            fontFamily: mono,
                          }}>
                          {copiedIdx === i ? '✓ copied' : `${f.label}  ${f.value}`}
                        </Text>
                      </Pressable>
                    </Animated.View>
                  ))}
                </View>
              )}
              <Text style={{ color: c.secondary, fontSize: 11 }}>{t('tap_copy')}</Text>
            </>
          ) : null}
        </View>
      )}

      <View style={styles.tileGrid}>
        {tiles.map((t) => (
          <Pressable
            key={t.label}
            style={[styles.tile, { backgroundColor: c.card, borderColor: c.hairline }]}
            onPress={t.onPress}
            accessibilityRole="button">
            {t.label === '…' ? (
              <ActivityIndicator color={c.accent} />
            ) : (
              <Text style={[styles.tileLabel, { color: t.color }]}>{t.label}</Text>
            )}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 20, fontWeight: '700' },
  meta: { fontSize: 13, marginTop: 4 },
  pageThumb: {
    width: 150,
    height: 198,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: '#fff',
  },
  aiCard: {
    marginHorizontal: 20,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 10,
    overflow: 'hidden',
  },
  aiCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  aiCardLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.9 },
  onDevicePill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  skeleton: { height: 14, borderRadius: 7, width: '95%' },
  factWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  chip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  filterChip: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterHint: { fontSize: 11, marginHorizontal: 20, marginTop: 6 },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 16,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    height: 66,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: { fontSize: 12.5, fontWeight: '600' },
  viewerRoot: { flex: 1, backgroundColor: '#000' },
  viewerClose: {
    position: 'absolute',
    top: 56,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayBar: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
});
