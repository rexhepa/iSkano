import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ReactNode, createContext, useCallback, useContext, useState } from 'react';
import { Alert, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { Beam } from '@/components/Beam';
import { themes } from '@/constants/theme';
import { useT } from '@/services/i18n';
import { scanAndSave } from '@/services/scanner';
import { shareAsWord } from '@/services/word';

interface ScanApi {
  startScan: (category?: string, toWord?: boolean) => void;
  pickMode: () => void;
  busy: boolean;
}

const ScanContext = createContext<ScanApi>({
  startScan: () => {},
  pickMode: () => {},
  busy: false,
});

export const useScan = () => useContext(ScanContext);

export function ScanProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState<{ done: number; total: number } | null>(null);

  const startScan = useCallback(
    async (category?: string, toWord?: boolean) => {
      if (busy) return;
      setBusy(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      try {
        const id = await scanAndSave((done, total) => setProcessing({ done, total }), category);
        if (id) {
          router.push(`/document/${id}`);
          if (toWord) shareAsWord(id).catch(() => {});
        }
      } finally {
        setBusy(false);
        setProcessing(null);
      }
    },
    [busy, router]
  );

  const pickMode = useCallback(() => {
    Alert.alert(t('scan_mode'), undefined, [
      { text: t('tool_document'), onPress: () => startScan() },
      { text: t('mode_id'), onPress: () => startScan('IDs') },
      { text: t('tool_passport'), onPress: () => startScan('Passports') },
      { text: t('tool_receipt'), onPress: () => startScan('Receipts') },
      { text: t('cancel'), style: 'cancel' },
    ]);
  }, [startScan, t]);

  return (
    <ScanContext.Provider value={{ startScan, pickMode, busy }}>
      {children}
      {processing && (
        <View style={styles.overlay} pointerEvents="none">
          <View style={[styles.card, { backgroundColor: c.card }]}>
            <Beam height={40} radius={12} />
            <Text style={[styles.cardText, { color: c.ink }]}>
              {t('reading_page', { d: processing.done, t: processing.total })}
            </Text>
            <Text style={{ color: c.secondary, fontSize: 12 }}>{t('on_device_ocr')}</Text>
          </View>
        </View>
      )}
    </ScanContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: 260,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  cardText: { fontSize: 15, fontWeight: '600' },
});
