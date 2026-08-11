import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { TOOL_COLORS, ToolColor } from '@/components/ToolTile';
import { fonts, themes } from '@/constants/theme';
import { Doc, listDocuments } from '@/services/db';
import { useT } from '@/services/i18n';

const CATEGORY_STYLE: Record<string, { icon: string; fallback: string; color: ToolColor }> = {
  Documents: { icon: 'doc.text.fill', fallback: '🗎', color: TOOL_COLORS.blue },
  Invoices: { icon: 'eurosign.circle.fill', fallback: '€', color: TOOL_COLORS.green },
  Receipts: { icon: 'receipt.fill', fallback: '🧾', color: TOOL_COLORS.amber },
  Contracts: { icon: 'signature', fallback: '✍', color: TOOL_COLORS.indigo },
  IDs: { icon: 'person.crop.rectangle.fill', fallback: '🪪', color: TOOL_COLORS.purple },
  Passports: { icon: 'globe.europe.africa.fill', fallback: '🛂', color: TOOL_COLORS.teal },
};

export default function Files() {
  const router = useRouter();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const { t } = useT();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [category, setCategory] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setDocs(listDocuments());
    }, [])
  );

  const folders = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of docs) map.set(d.category, (map.get(d.category) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [docs]);

  const shown = category ? docs.filter((d) => d.category === category) : docs;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={['top']}>
      <Text style={[styles.title, { color: c.ink }]}>
        {category ?? t('files_title')}
        {category && (
          <Text style={{ color: c.accent, fontSize: 15 }} onPress={() => setCategory(null)}>
            {'   '}‹ {t('all')}
          </Text>
        )}
      </Text>

      {!category && folders.length > 1 && (
        <View style={styles.folderWrap}>
          {folders.map(([name, count]) => {
            const s = CATEGORY_STYLE[name] ?? CATEGORY_STYLE.Documents;
            return (
              <Pressable
                key={name}
                style={({ pressed }) => [
                  styles.folder,
                  { backgroundColor: c.card, transform: [{ scale: pressed ? 0.96 : 1 }] },
                ]}
                onPress={() => setCategory(name)}
                accessibilityRole="button">
                <View
                  style={[
                    styles.folderIcon,
                    { backgroundColor: dark ? s.color.bgDark : s.color.bgLight },
                  ]}>
                  <Icon name={s.icon} fallback={s.fallback} size={22} color={s.color.tint} />
                </View>
                <Text style={[styles.folderName, { color: c.ink }]} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={{ color: c.secondary, fontSize: 12 }}>{count}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <FlatList
        data={shown}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={{ paddingBottom: 40, paddingTop: 8 }}
        ListEmptyComponent={
          <Text style={{ color: c.secondary, textAlign: 'center', marginTop: 60, fontSize: 15 }}>
{t('nothing_here')}</Text>
        }
        renderItem={({ item }) => (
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
              <Text style={[styles.rowMeta, { color: c.secondary }]}>
                {item.backed_up ? '☁ ' : ''}
                {item.category} · {item.page_count} {item.page_count === 1 ? t('page') : t('pages')}
              </Text>
            </View>
            <Icon name="chevron.right" fallback="›" size={15} color={c.secondary} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: {
    fontSize: 28,
    fontFamily: fonts.display,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 14,
  },
  folderWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  folder: {
    width: '30%',
    flexGrow: 1,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  folderIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderName: { fontSize: 13, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
  },
  thumb: { width: 44, height: 56, borderRadius: 8 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowMeta: { fontSize: 12.5, marginTop: 3 },
});
