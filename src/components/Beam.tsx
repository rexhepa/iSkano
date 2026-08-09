import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export function Beam({
  height = 44,
  radius = 12,
  once = false,
}: {
  height?: number;
  radius?: number;
  once?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(-0.4);

  useEffect(() => {
    if (width === 0) return;
    progress.value = -0.4;
    if (once) {
      progress.value = withTiming(3.6, {
        duration: 600,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
      });
    } else {
      progress.value = withRepeat(
        withSequence(
          withTiming(3.6, { duration: 1400, easing: Easing.bezier(0.45, 0, 0.55, 1) }),
          withTiming(3.6, { duration: 400 })
        ),
        -1,
        false
      );
    }
    return () => cancelAnimation(progress);
  }, [width, once, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.value * width * 0.28 - width * 0.14 },
      { skewX: '-12deg' },
    ],
  }));

  return (
    <View
      style={{ height, borderRadius: radius, overflow: 'hidden' }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden>
      {width > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, { width: width * 0.28 }, style]}>
          <LinearGradient
            colors={['transparent', 'rgba(169, 240, 212, 0.55)', 'transparent']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}
