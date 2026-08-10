import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { initDb } from '@/services/db';

initDb();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false, title: 'Library' }} />
        <Stack.Screen name="document/[id]" options={{ title: '' }} />
        <Stack.Screen name="ask" options={{ title: 'Ask AI' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="sign" options={{ title: 'Your signature' }} />
      </Stack>
    </ThemeProvider>
  );
}
