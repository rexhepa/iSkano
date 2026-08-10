import { SymbolView } from 'expo-symbols';
import { Platform, Text } from 'react-native';

export function Icon({
  name,
  fallback,
  size = 18,
  color,
}: {
  name: string;
  fallback: string;
  size?: number;
  color?: string;
}) {
  if (Platform.OS === 'ios') {
    return <SymbolView name={name as never} size={size} tintColor={color} />;
  }
  return <Text style={{ fontSize: size, color }}>{fallback}</Text>;
}
