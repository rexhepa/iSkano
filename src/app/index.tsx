import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Beam } from '@/components/Beam';
import { Icon } from '@/components/Icon';
import { fabGradient, fonts, themes } from '@/constants/theme';
import { Doc, searchDocuments, totalPages } from '@/services/db';
import { scanAndSave } from '@/services/scanner';

export default function Library() {
  const router = useRouter();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const [query, setQuery] = useState('');
  const [docs, setDocs] = useState<Doc[]>([]);
  const [pages, setPages] = useState(0);
  const [busy, setBusy] = useState(false);
  const [freshId, setFreshId] = useState<number | null>(null);
  const [processing, setProcessing] = useState<{ done: number; total: number } | null>(null);
  const [shownPages, setShownPages] = useState(0);

  const pulse = useSharedValue(1);
  const press = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.035, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) })
      ),
      -1
    );
  }, [pulse]);
  const fabStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value * press.value }],
  }));

  useEffect(() => {
    if (pages === shownPages) return;
    const start = shownPages;
    const diff = pages - start;
    const t0 = Date.now();
    const iv = setInterval(() => {
      const f = Math.min(1, (Date.now() - t0) / 700);
      setShownPages(Math.round(start + diff * (1 - Math.pow(1 - f, 3))));
      if (f >= 1) clearInterval(iv);
    }, 30);
    return () => clearInterval(iv);
  }, [pages]);

  const refresh = useCallback((q: string) => {
    setDocs(searchDocuments(q));
    setPages(totalPages());
  }, []);

  useFocusEffect(useCallback(() => refresh(query), [refresh, query]));

  const onScan = async (forceCategory?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await scanAndSave((done, total) => setProcessing({ done, total }), forceCategory);
      if (id) {
        refresh('');
        setQuery('');
        setFreshId(id);
        router.push(`/document/${id}`);
      }
    } finally {
      setBusy(false);
      setProcessing(null);
    }
  };

  const stackCm = (pages * 0.01).toFixed(pages > 100 ? 0 : 1);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.wordmark, { color: c.ink }]}>
          <Text style={{ color: c.accent }}>i</Text>Skano
        </Text>
        <Pressable
          onPress={() => router.push('/settings')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Settings">
          <Icon name="gearshape" fallback="⚙︎" size={21} color={c.secondary} />
        </Pressable>
      </View>

      <View style={[styles.searchPill, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <Icon name="magnifyingglass" fallback="⌕" size={15} color={c.secondary} />
        <TextInput
          style={[styles.searchInput, { color: c.ink }]}
          placeholder="Search documents"
          placeholderTextColor={c.secondary}
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            refresh(t);
          }}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>

      {pages > 0 && (
        <Text style={[styles.stats, { color: c.secondary }]}>
          {shownPages.toLocaleString()} pages digitized — a{' '}
          {(shownPages * 0.01).toFixed(shownPages > 100 ? 0 : 1)} cm paper stack saved
        </Text>
      )}

      {docs.length > 0 && !query && (
        <Text style={[styles.section, { color: c.secondary }]}>RECENT</Text>
      )}

      <FlatList
        data={docs}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={{ paddingBottom: 140 }}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: c.hairline }]} />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            {!query && (
              <View style={styles.emptyGlyph}>
                <View style={[styles.emptyDot, { backgroundColor: c.accent }]} />
                <View style={[styles.emptyPage, { backgroundColor: c.card, borderColor: c.hairline }]}>
                  <View style={[styles.emptyLine, { backgroundColor: c.hairline }]} />
                  <View style={[styles.emptyLine, { backgroundColor: c.hairline, width: '55%' }]} />
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Beam height={120} radius={14} />
                  </View>
                </View>
              </View>
            )}
            <Text style={[styles.emptyTitle, { color: c.ink }]}>
              {query ? `No matches for “${query}”` : 'Nothing scanned yet'}
            </Text>
            <Text style={[styles.emptyBody, { color: c.secondary }]}>
              {query
                ? 'Search covers titles and the full OCR text of every page.'
                : 'Point the camera at any page.\nIt stays on this phone.'}
            </Text>
            {!query && (
              <Pressable
                style={[styles.emptyCta, { backgroundColor: c.accent }]}
                onPress={() => onScan()}
                disabled={busy}
                accessibilityRole="button">
                <Text style={styles.emptyCtaText}>Scan your first page</Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 30).duration(200)}>
            <Pressable
              style={styles.row}
              onPress={() => router.push(`/document/${item.id}`)}
              accessibilityRole="button">
              {item.cover_uri ? (
                <Image
                  source={{ uri: item.cover_uri }}
                  style={[styles.thumb, { borderColor: c.hairline }]}
                />
              ) : (
                <View style={[styles.thumb, { backgroundColor: c.hairline }]} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: c.ink }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.rowMeta, { color: c.secondary }]} numberOfLines={1}>
                  {item.backed_up ? '☁ ' : ''}
                  {item.page_count} {item.page_count === 1 ? 'page' : 'pages'} ·{' '}
                  {new Date(item.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                {item.snip ? (
                  <Text style={[styles.rowSnip, { color: c.secondary }]} numberOfLines={1}>
                    {item.snip}
                  </Text>
                ) : null}
              </View>
              {item.id === freshId && (
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Beam height={80} radius={0} once />
                </View>
              )}
            </Pressable>
          </Animated.View>
        )}
      />

      {processing && (
        <View style={styles.processingOverlay} pointerEvents="none">
          <View style={[styles.processingCard, { backgroundColor: c.card }]}>
            <Beam height={36} radius={10} />
            <Text style={[styles.processingText, { color: c.ink }]}>
              Reading page {Math.max(processing.done, 1)} of {processing.total}…
            </Text>
            <Text style={{ color: c.secondary, fontSize: 12 }}>on-device OCR</Text>
          </View>
        </View>
      )}

      <Pressable
        style={styles.fabWrap}
        onPress={() => onScan()}
        onLongPress={() =>
          Alert.alert('Scan mode', undefined, [
            { text: 'Document', onPress: () => onScan() },
            { text: 'ID card (front & back)', onPress: () => onScan('IDs') },
            { text: 'Passport', onPress: () => onScan('Passports') },
            { text: 'Receipt', onPress: () => onScan('Receipts') },
            { text: 'Cancel', style: 'cancel' },
          ])
        }
        onPressIn={() => (press.value = withSpring(0.92, { damping: 14, stiffness: 380 }))}
        onPressOut={() => (press.value = withSpring(1, { damping: 14, stiffness: 380 }))}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Scan a document">
        <Animated.View style={fabStyle}>
        <LinearGradient
          colors={fabGradient}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={[styles.fab, busy && { opacity: 0.7 }]}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <View style={styles.fabGlyph}>
              <View style={styles.fabPage} />
              <View style={styles.fabDot} />
            </View>
          )}
        </LinearGradient>
        </Animated.View>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wordmark: { fontSize: 26, fontFamily: fonts.display, letterSpacing: 0.2 },
  searchPill: {
    marginHorizontal: 20,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  stats: { marginHorizontal: 20, marginTop: 10, fontSize: 13 },
  section: {
    marginHorizontal: 20,
    marginTop: 18,
    marginBottom: 6,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.9,
  },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 70 },
  row: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    overflow: 'hidden',
  },
  thumb: { width: 44, height: 56, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowMeta: { fontSize: 13, marginTop: 2 },
  rowSnip: { fontSize: 12, marginTop: 2, fontStyle: 'italic' },
  empty: { alignItems: 'center', paddingTop: 70, paddingHorizontal: 40 },
  emptyGlyph: {
    width: 92,
    height: 116,
    marginBottom: 24,
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: 12,
  },
  emptyDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 8 },
  emptyPage: {
    width: 68,
    height: 88,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 8,
  },
  emptyLine: { height: 6, borderRadius: 3, width: '90%' },
  emptyTitle: { fontSize: 19, fontFamily: fonts.displaySemi, marginBottom: 8, textAlign: 'center' },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
  emptyCta: {
    marginTop: 20,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  emptyCtaText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingCard: {
    width: 260,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  processingText: { fontSize: 15, fontWeight: '600' },
  fabWrap: { position: 'absolute', bottom: 30, alignSelf: 'center' },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabGlyph: { alignItems: 'center' },
  fabDot: {
    position: 'absolute',
    top: -12,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  fabPage: { width: 20, height: 26, borderRadius: 4, backgroundColor: '#fff', marginTop: 8 },
});
