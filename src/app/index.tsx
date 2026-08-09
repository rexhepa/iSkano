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
import { SafeAreaView } from 'react-native-safe-area-context';

import { Doc, searchDocuments, totalPages } from '@/services/db';
import { scanAndSave } from '@/services/scanner';

export default function Library() {
  const router = useRouter();
  const dark = useColorScheme() === 'dark';
  const [query, setQuery] = useState('');
  const [docs, setDocs] = useState<Doc[]>([]);
  const [pages, setPages] = useState(0);
  const [busy, setBusy] = useState(false);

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
        router.push(`/document/${id}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const c = dark ? palette.dark : palette.light;
  const stackCm = (pages * 0.01).toFixed(pages > 100 ? 0 : 1);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[styles.title, { color: c.text }]}>ScanDoc</Text>
          <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
            <Text style={{ fontSize: 24 }}>⚙️</Text>
          </Pressable>
        </View>
        {pages > 0 && (
          <Text style={[styles.stats, { color: c.muted }]}>
            {pages} pages digitized · a {stackCm} cm paper stack saved
          </Text>
        )}
      </View>

      <TextInput
        style={[styles.search, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
        placeholder="Search inside all your scans…"
        placeholderTextColor={c.muted}
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          refresh(t);
        }}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />

      <FlatList
        data={docs}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 16 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: c.text }]}>
              {query ? 'No matches' : 'Scan your first document'}
            </Text>
            <Text style={[styles.emptyBody, { color: c.muted }]}>
              {query
                ? 'Try another word — search covers the full text of every page.'
                : 'Point your camera at any paper. Pages are captured automatically, cleaned up, and made searchable — all on your phone.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}
            onPress={() => router.push(`/document/${item.id}`)}>
            {item.cover_uri ? (
              <Image source={{ uri: item.cover_uri }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, { backgroundColor: c.border }]} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.rowMeta, { color: c.muted }]} numberOfLines={1}>
                {item.backed_up ? '☁️ ' : ''}
                {item.category} · {item.page_count} {item.page_count === 1 ? 'page' : 'pages'} ·{' '}
                {new Date(item.created_at).toLocaleDateString()}
              </Text>
              {item.snip ? (
                <Text style={[styles.rowSnip, { color: c.muted }]} numberOfLines={2}>
                  {item.snip}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )}
      />

      <Pressable style={[styles.fab, busy && { opacity: 0.6 }]} onPress={onScan} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.fabText}>Scan</Text>
        )}
      </Pressable>
    </SafeAreaView>
  );
}

const palette = {
  light: { bg: '#F7F6F2', card: '#FFFFFF', text: '#1C1C1A', muted: '#75746E', border: '#E6E4DC' },
  dark: { bg: '#161614', card: '#232320', text: '#F3F2ED', muted: '#9C9B93', border: '#33322E' },
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  title: { fontSize: 32, fontWeight: '700' },
  stats: { fontSize: 13, marginTop: 4 },
  search: {
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
    alignItems: 'center',
  },
  thumb: { width: 48, height: 64, borderRadius: 6, backgroundColor: '#eee' },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowMeta: { fontSize: 12, marginTop: 2 },
  rowSnip: { fontSize: 12, marginTop: 4, fontStyle: 'italic' },
  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginBottom: 8 },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  fab: {
    position: 'absolute',
    bottom: 32,
    alignSelf: 'center',
    backgroundColor: '#1D9E75',
    borderRadius: 32,
    paddingHorizontal: 36,
    paddingVertical: 16,
    minWidth: 120,
    alignItems: 'center',
  },
  fabText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
