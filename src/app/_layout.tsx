import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
} from '@expo-google-fonts/bricolage-grotesque';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { AppLock } from '@/components/AppLock';
import { LanguageProvider } from '@/services/i18n';
import { initDb } from '@/services/db';

initDb();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    JetBrainsMono_500Medium,
  });
  if (!fontsLoaded) return null;
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <LanguageProvider>
      <AppLock>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "iSkano" }} />
          <Stack.Screen name="document/[id]" options={{ title: '' }} />
          <Stack.Screen name="ask" options={{ title: 'Ask AI' }} />
          <Stack.Screen name="sign" options={{ title: 'Your signature' }} />
          <Stack.Screen name="text" options={{ title: 'Text' }} />
        </Stack>
      </AppLock>
      </LanguageProvider>
    </ThemeProvider>
  );
}
