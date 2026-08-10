import * as FileSystem from 'expo-file-system/legacy';
import { Stack, useRouter } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import SignatureScreen, { SignatureViewRef } from 'react-native-signature-canvas';

import { themes } from '@/constants/theme';
import { setSetting } from '@/services/db';

export const SIGNATURE_PATH = `${FileSystem.documentDirectory}signature.png`;

export default function SignScreen() {
  const router = useRouter();
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const ref = useRef<SignatureViewRef>(null);

  const onOK = async (signature: string) => {
    const base64 = signature.replace(/^data:image\/\w+;base64,/, '');
    await FileSystem.writeAsStringAsync(SIGNATURE_PATH, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    setSetting('signature_path', SIGNATURE_PATH);
    router.back();
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Stack.Screen options={{ title: 'Your signature' }} />
      <Text style={[styles.hint, { color: c.secondary }]}>
        Sign with your finger. Saved only on this phone — stamp it on any document with one tap.
      </Text>
      <View style={styles.canvasWrap}>
        <SignatureScreen
          ref={ref}
          onOK={onOK}
          descriptionText=""
          clearText="Clear"
          confirmText="Save"
          penColor="#1C2A5E"
          backgroundColor="rgba(255,255,255,1)"
          webStyle={`.m-signature-pad { box-shadow: none; border: none; }
            .m-signature-pad--body { border: none; }
            .m-signature-pad--footer .button { background-color: #1D9E75; color: #fff; }`}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hint: { fontSize: 14, lineHeight: 20, padding: 20, textAlign: 'center' },
  canvasWrap: { flex: 1, margin: 16, borderRadius: 16, overflow: 'hidden' },
});
