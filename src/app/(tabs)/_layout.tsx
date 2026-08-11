import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, useColorScheme } from 'react-native';

import { Icon } from '@/components/Icon';
import { ScanProvider, useScan } from '@/components/ScanContext';
import { fabGradient, themes } from '@/constants/theme';
import { useT } from '@/services/i18n';

function ScanButton() {
  const { startScan, pickMode, busy } = useScan();
  return (
    <Pressable
      style={styles.scanWrap}
      onPress={() => startScan()}
      onLongPress={pickMode}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel="Scan">
      <LinearGradient
        colors={fabGradient}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[styles.scanBtn, busy && { opacity: 0.7 }]}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Icon name="plus" fallback="+" size={26} color="#fff" />
        )}
      </LinearGradient>
    </Pressable>
  );
}

export default function TabsLayout() {
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const { t } = useT();
  return (
    <ScanProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.secondary,
          tabBarStyle: {
            backgroundColor: c.card,
            borderTopWidth: 0,
            height: 84,
            paddingTop: 8,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: t('tab_home'),
            tabBarIcon: ({ color }) => <Icon name="house.fill" fallback="⌂" size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="files"
          options={{
            title: t('tab_files'),
            tabBarIcon: ({ color }) => <Icon name="folder.fill" fallback="🗀" size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="scan"
          options={{ title: '', tabBarButton: () => <ScanButton /> }}
          listeners={{ tabPress: (e) => e.preventDefault() }}
        />
        <Tabs.Screen
          name="tools"
          options={{
            title: t('tab_tools'),
            tabBarIcon: ({ color }) => (
              <Icon name="square.grid.2x2.fill" fallback="⊞" size={22} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t('tab_settings'),
            tabBarIcon: ({ color }) => <Icon name="gearshape.fill" fallback="⚙" size={22} color={color} />,
          }}
        />
      </Tabs>
    </ScanProvider>
  );
}

const styles = StyleSheet.create({
  scanWrap: { flex: 1, alignItems: 'center' },
  scanBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    marginTop: -22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0E6B52',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
