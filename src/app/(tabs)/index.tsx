import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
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
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Beam } from '@/components/Beam';
import { Icon } from '@/components/Icon';
import { useScan } from '@/components/ScanContext';
import { TOOL_COLORS, ToolTile } from '@/components/ToolTile';
import { fonts, themes } from '@/constants/theme';
import { Doc, deleteDocument, searchDocuments, totalPages } from '@/services/db';
import { useT } from '@/services/i18n';
import { sharePdf } from '@/services/pdf';

export default function Home() {
  const router = useRouter();
  const { startScan } = useScan();
  const { t } = useT();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const [query, setQuery] = useState('');
  const [docs, setDocs] = useState<Doc[]>([]);
  const [pages, setPages] = useState(0);

  const refresh = useCallback((q: string) => {
    setDocs(searchDocuments(q));
    setPages(totalPages());
  }, []);

  useFocusEffect(useCallback(() => refresh(query), [refresh, query]));

  const onRowMenu = useCallback(
    (doc: Doc) => {
      Alert.alert(doc.title, undefined, [
        { text: t('share_pdf'), onPress: () => sharePdf(doc.id) },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: () => {
            deleteDocument(doc.id);
            refresh(query);
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ]);
    },
    [refresh, query, t]
  );

  const tools = [
    { icon: 'doc.text.fill', fallback: '🗎', label: t('tool_document'), color: TOOL_COLORS.blue, onPress: () => startScan() },
    { icon: 'person.crop.rectangle.fill', fallback: '🪪', label: t('tool_id'), color: TOOL_COLORS.purple, onPress: () => startScan('IDs') },
    { icon: 'globe.europe.africa.fill', fallback: '🛂', label: t('tool_passport'), color: TOOL_COLORS.teal, onPress: () => startScan('Passports') },
    { icon: 'receipt.fill', fallback: '🧾', label: t('tool_receipt'), color: TOOL_COLORS.amber, onPress: () => startScan('Receipts') },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={['top']}>
      <FlatList
        data={docs}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={[styles.wordmark, { color: c.ink }]}>
                <Text style={{ color: c.accent }}>i</Text>Skano
              </Text>
              {pages > 0 && (
                <Text style={[styles.stats, { color: c.secondary }]}>
                  {t('stats_line', {
                    pages: pages.toLocaleString(),
                    cm: (pages * 0.01).toFixed(pages > 100 ? 0 : 1),
                  })}
                </Text>
              )}
            </View>

            <View style={[styles.searchPill, { backgroundColor: c.card }]}>
              <Icon name="magnifyingglass" fallback="⌕" size={15} color={c.secondary} />
              <TextInput
                style={[styles.searchInput, { color: c.ink }]}
                placeholder={t('search_placeholder')}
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

            {!query && (
              <View style={styles.toolRow}>
                {tools.map((t) => (
                  <ToolTile key={t.label} {...t} />
                ))}
              </View>
            )}

            {docs.length > 0 && (
              <Text style={[styles.sectionTitle, { color: c.ink }]}>
                {query ? t('results') : t('recents')}
              </Text>
            )}
          </>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyGlyph}>
              <View style={[styles.emptyDot, { backgroundColor: c.accent }]} />
              <View style={[styles.emptyPage, { backgroundColor: c.card }]}>
                <View style={[styles.emptyLine, { backgroundColor: c.hairline }]} />
                <View style={[styles.emptyLine, { backgroundColor: c.hairline, width: '55%' }]} />
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Beam height={120} radius={14} />
                </View>
              </View>
            </View>
            <Text style={[styles.emptyTitle, { color: c.ink }]}>
              {query ? t('no_matches', { q: query }) : t('nothing_scanned')}
            </Text>
            <Text style={[styles.emptyBody, { color: c.secondary }]}>
{query ? t('search_hint') : t('empty_hint')}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 30).duration(200)}>
            <Pressable
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: c.card, transform: [{ scale: pressed ? 0.985 : 1 }] },
              ]}
              onPress={() => router.push(`/document/${item.id}`)}
              accessibilityRole="button">
              {item.cover_uri ? (
                <Image source={{ uri: item.cover_uri }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, { backgroundColor: c.hairline }]} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: c.ink }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.rowMeta, { color: c.secondary }]} numberOfLines={1}>
                  {item.backed_up ? '☁ ' : ''}
                  {new Date(item.created_at).toLocaleDateString(undefined, {
                    day: '2-digit',
                    month: '2-digit',
                    year: '2-digit',
                  })}{' '}
                  · {item.page_count} {item.page_count === 1 ? t('page') : t('pages')}
                </Text>
                {item.snip ? (
                  <Text style={[styles.rowSnip, { color: c.secondary }]} numberOfLines={1}>
                    {item.snip}
                  </Text>
                ) : null}
              </View>
              <Pressable hitSlop={8} onPress={() => sharePdf(item.id)} accessibilityLabel="Share">
                <Icon name="square.and.arrow.up" fallback="↑" size={19} color={c.secondary} />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => onRowMenu(item)} accessibilityLabel="More">
                <Icon name="ellipsis" fallback="⋯" size={19} color={c.secondary} />
              </Pressable>
            </Pressable>
          </Animated.View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { marginHorizontal: 20, marginTop: 8, marginBottom: 14 },
  wordmark: { fontSize: 28, fontFamily: fonts.display },
  stats: { fontSize: 13, marginTop: 4 },
  searchPill: {
    marginHorizontal: 20,
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  toolRow: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontFamily: fonts.displaySemi,
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
  },
  thumb: { width: 46, height: 60, borderRadius: 8 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowMeta: { fontSize: 12.5, marginTop: 3 },
  rowSnip: { fontSize: 12, marginTop: 2, fontStyle: 'italic' },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 40 },
  emptyGlyph: { marginBottom: 18, alignItems: 'center' },
  emptyDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 8 },
  emptyPage: {
    width: 96,
    height: 120,
    borderRadius: 14,
    padding: 14,
    gap: 8,
    overflow: 'hidden',
  },
  emptyLine: { height: 8, borderRadius: 4, width: '80%' },
  emptyTitle: { fontSize: 19, fontFamily: fonts.displaySemi, marginBottom: 8, textAlign: 'center' },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
});
