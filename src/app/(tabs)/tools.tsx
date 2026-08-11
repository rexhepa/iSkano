import { useRouter } from 'expo-router';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';

import { useScan } from '@/components/ScanContext';
import { TOOL_COLORS, ToolTile } from '@/components/ToolTile';
import { fonts, themes } from '@/constants/theme';

export default function Tools() {
  const router = useRouter();
  const { startScan } = useScan();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;

  const rows: {
    icon: string;
    fallback: string;
    label: string;
    color: (typeof TOOL_COLORS)[string];
    onPress: () => void;
  }[][] = [
    [
      { icon: 'doc.viewfinder.fill', fallback: '🗎', label: 'Scan document', color: TOOL_COLORS.blue, onPress: () => startScan() },
      { icon: 'person.crop.rectangle.fill', fallback: '🪪', label: 'Scan ID card', color: TOOL_COLORS.purple, onPress: () => startScan('IDs') },
    ],
    [
      { icon: 'globe.europe.africa.fill', fallback: '🛂', label: 'Scan passport', color: TOOL_COLORS.teal, onPress: () => startScan('Passports') },
      { icon: 'receipt.fill', fallback: '🧾', label: 'Scan receipt', color: TOOL_COLORS.amber, onPress: () => startScan('Receipts') },
    ],
    [
      { icon: 'signature', fallback: '✍', label: 'My signature', color: TOOL_COLORS.indigo, onPress: () => router.push('/sign') },
      { icon: 'sparkles', fallback: '✦', label: 'Ask AI', color: TOOL_COLORS.green, onPress: () => router.push('/files') },
    ],
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={[styles.title, { color: c.ink }]}>Tools</Text>
        <Text style={[styles.subtitle, { color: c.secondary }]}>
          Everything free · everything on this phone
        </Text>
        {rows.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((t) => (
              <ToolTile key={t.label} {...t} size="lg" />
            ))}
          </View>
        ))}
        <Text style={[styles.hint, { color: c.secondary }]}>
          Translate, Extract text, Sign & send and ID-card PDF live inside every document — open one
          from Home or Files.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 28, fontFamily: fonts.display, marginHorizontal: 20, marginTop: 8 },
  subtitle: { fontSize: 13, marginHorizontal: 20, marginTop: 4, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 10, marginHorizontal: 20, marginBottom: 10 },
  hint: { fontSize: 13, lineHeight: 19, marginHorizontal: 20, marginTop: 12, textAlign: 'center' },
});
