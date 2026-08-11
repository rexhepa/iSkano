import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ReactNode, createContext, useCallback, useContext, useState } from 'react';
import { Alert, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { Beam } from '@/components/Beam';
import { themes } from '@/constants/theme';
import { scanAndSave } from '@/services/scanner';

interface ScanApi {
  startScan: (category?: string) => void;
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
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState<{ done: number; total: number } | null>(null);

  const startScan = useCallback(
    async (category?: string) => {
      if (busy) return;
      setBusy(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      try {
        const id = await scanAndSave((done, total) => setProcessing({ done, total }), category);
        if (id) router.push(`/document/${id}`);
      } finally {
        setBusy(false);
        setProcessing(null);
      }
    },
    [busy, router]
  );

  const pickMode = useCallback(() => {
    Alert.alert('Scan mode', undefined, [
      { text: 'Document', onPress: () => startScan() },
      { text: 'ID card (front & back)', onPress: () => startScan('IDs') },
      { text: 'Passport', onPress: () => startScan('Passports') },
      { text: 'Receipt', onPress: () => startScan('Receipts') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [startScan]);

  return (
    <ScanContext.Provider value={{ startScan, pickMode, busy }}>
      {children}
      {processing && (
        <View style={styles.overlay} pointerEvents="none">
          <View style={[styles.card, { backgroundColor: c.card }]}>
            <Beam height={40} radius={12} />
            <Text style={[styles.cardText, { color: c.ink }]}>
              Reading page {processing.done} of {processing.total}…
            </Text>
            <Text style={{ color: c.secondary, fontSize: 12 }}>on-device OCR</Text>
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
