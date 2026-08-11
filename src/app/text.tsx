import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';

import { fonts, themes } from '@/constants/theme';
import { getPages } from '@/services/db';
import { useT } from '@/services/i18n';

export default function TextScreen() {
  const { docId } = useLocalSearchParams<{ docId: string }>();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const { t } = useT();
  const [copied, setCopied] = useState(false);

  const pages = useMemo(() => getPages(Number(docId)), [docId]);
  const fullText = useMemo(
    () => pages.map((p) => p.text.trim()).filter(Boolean).join('\n\n'),
    [pages]
  );

  const onCopy = async () => {
    await Clipboard.setStringAsync(fullText);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Stack.Screen options={{ title: 'Text' }} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        {fullText ? (
          pages.map((p, i) => (
            <View key={p.id} style={{ marginBottom: 20 }}>
              {pages.length > 1 && (
                <Text style={[styles.pageLabel, { color: c.accent }]}>PAGE {i + 1}</Text>
              )}
              <Text selectable style={{ color: c.ink, fontSize: 15, lineHeight: 23 }}>
                {p.text.trim()}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: c.secondary, fontSize: 15, textAlign: 'center', marginTop: 60 }}>
{t('no_text')}</Text>
        )}
      </ScrollView>
      {fullText ? (
        <View style={styles.bar}>
          <Pressable
            style={[styles.btn, { backgroundColor: copied ? c.accent : c.card, borderColor: c.hairline }]}
            onPress={onCopy}
            accessibilityRole="button">
            <Text style={[styles.btnText, { color: copied ? '#fff' : c.accentText }]}>
              {copied ? t('copied') : t('copy_all')}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.btn, { backgroundColor: c.card, borderColor: c.hairline }]}
            onPress={() => Share.share({ message: fullText })}
            accessibilityRole="button">
            <Text style={[styles.btnText, { color: c.accentText }]}>{t('share_text')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pageLabel: {
    fontSize: 11,
    fontFamily: fonts.mono,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  bar: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 15, fontWeight: '600' },
});
