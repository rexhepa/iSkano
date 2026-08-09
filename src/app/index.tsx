import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Beam } from '@/components/Beam';
import { fabGradient, themes } from '@/constants/theme';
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

  const refresh = useCallback((q: string) => {
    setDocs(searchDocuments(q));
    setPages(totalPages());
  }, []);

  useFocusEffect(useCallback(() => refresh(query), [refresh, query]));

  const onScan = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await scanAndSave();
      if (id) {
        refresh('');
        setQuery('');
        setFreshId(id);
        router.push(`/document/${id}`);
      }
    } finally {
      setBusy(false);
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
          <Text style={{ fontSize: 22, color: c.secondary }}>⚙︎</Text>
        </Pressable>
      </View>

      <View style={[styles.searchPill, { backgroundColor: c.card, borderColor: c.hairline }]}>
        <Text style={{ color: c.secondary, fontSize: 15 }}>⌕</Text>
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
          {pages.toLocaleString()} pages digitized — a {stackCm} cm paper stack saved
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
            <Text style={[styles.emptyTitle, { color: c.ink }]}>
              {query ? `No matches for “${query}”` : 'Nothing scanned yet'}
            </Text>
            <Text style={[styles.emptyBody, { color: c.secondary }]}>
              {query
                ? 'Search covers titles and the full OCR text of every page.'
                : 'Point the camera at any page.\nIt stays on this phone.'}
            </Text>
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

      <Pressable
        style={styles.fabWrap}
        onPress={onScan}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Scan a document">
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
  wordmark: { fontSize: 26, fontWeight: '700', letterSpacing: 0.2 },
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
  empty: { alignItems: 'center', paddingTop: 90, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginBottom: 8, textAlign: 'center' },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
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
