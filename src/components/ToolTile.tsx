import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { Icon } from '@/components/Icon';
import { themes } from '@/constants/theme';

export interface ToolColor {
  tint: string;
  bgLight: string;
  bgDark: string;
}

export const TOOL_COLORS: Record<string, ToolColor> = {
  green: { tint: '#0E9F6E', bgLight: '#DEF7EC', bgDark: '#0B3B2A' },
  blue: { tint: '#3B82F6', bgLight: '#DBEAFE', bgDark: '#152B4E' },
  purple: { tint: '#8B5CF6', bgLight: '#EDE9FE', bgDark: '#2A1F4E' },
  teal: { tint: '#14B8A6', bgLight: '#CCFBF1', bgDark: '#0B3835' },
  amber: { tint: '#F59E0B', bgLight: '#FEF3C7', bgDark: '#42300A' },
  coral: { tint: '#F97316', bgLight: '#FFEDD5', bgDark: '#43220C' },
  pink: { tint: '#EC4899', bgLight: '#FCE7F3', bgDark: '#43122C' },
  indigo: { tint: '#6366F1', bgLight: '#E0E7FF', bgDark: '#1F2258' },
};

export function ToolTile({
  icon,
  fallback,
  label,
  color,
  onPress,
  size = 'sm',
}: {
  icon: string;
  fallback: string;
  label: string;
  color: ToolColor;
  onPress: () => void;
  size?: 'sm' | 'lg';
}) {
  const dark = useColorScheme() === 'dark';
  const c = dark ? themes.dark : themes.light;
  const big = size === 'lg';
  return (
    <Pressable
      style={({ pressed }) => [
        styles.tile,
        big && styles.tileLg,
        { backgroundColor: c.card, transform: [{ scale: pressed ? 0.96 : 1 }] },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <View
        style={[
          styles.iconWrap,
          big && styles.iconWrapLg,
          { backgroundColor: dark ? color.bgDark : color.bgLight },
        ]}>
        <Icon name={icon} fallback={fallback} size={big ? 30 : 24} color={color.tint} />
      </View>
      <Text
        style={[styles.label, big && styles.labelLg, { color: c.ink }]}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 8,
  },
  tileLg: { paddingVertical: 22, borderRadius: 20 },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapLg: { width: 64, height: 64, borderRadius: 18 },
  label: { fontSize: 12.5, fontWeight: '600' },
  labelLg: { fontSize: 14.5 },
});
