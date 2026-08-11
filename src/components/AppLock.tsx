import * as LocalAuthentication from 'expo-local-authentication';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { fonts, themes } from '@/constants/theme';
import { getSetting } from '@/services/db';
import { useT } from '@/services/i18n';

export function appLockEnabled(): boolean {
  return getSetting('app_lock') === '1';
}

export function AppLock({ children }: { children: ReactNode }) {
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const { t } = useT();
  const [locked, setLocked] = useState(appLockEnabled());
  const authenticating = useRef(false);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock iSkano',
      });
      if (result.success) setLocked(false);
    } finally {
      authenticating.current = false;
    }
  }, []);

  useEffect(() => {
    if (locked) unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && appLockEnabled()) setLocked(true);
    });
    return () => sub.remove();
  }, []);

  if (!locked) return <>{children}</>;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Text style={[styles.title, { color: c.ink }]}>
        <Text style={{ color: c.accent }}>i</Text>Skano
      </Text>
      <Text style={[styles.body, { color: c.secondary }]}>{t('locked_body')}</Text>
      <Pressable
        style={[styles.btn, { backgroundColor: c.accent }]}
        onPress={unlock}
        accessibilityRole="button">
        <Text style={styles.btnText}>{t('unlock')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  title: { fontSize: 30, fontFamily: fonts.display },
  body: { fontSize: 15 },
  btn: { marginTop: 12, borderRadius: 22, paddingHorizontal: 24, paddingVertical: 12 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
