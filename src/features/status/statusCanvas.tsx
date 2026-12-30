import { type ReactNode, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { fonts as tf } from '@/theme/tokens';

/** Backgrounds for text statuses. White text passes AA for large type on all. */
export const STATUS_COLORS = [
  '#C94A17',
  '#5B4EF5',
  '#111116',
  '#0F766E',
  '#BE185D',
  '#2563EB',
] as const;

export const STATUS_SOFT_TEXT = 'rgba(255,255,255,0.84)';
export const STATUS_CHIP = 'rgba(17,17,22,0.28)';
/** Darker chip for photos and videos, where the background is unpredictable. */
export const STATUS_CHIP_ON_MEDIA = 'rgba(17,17,22,0.58)';

const HEX_RE = /^#[0-9a-f]{6}$/i;

export function safeStatusColor(color: string | null | undefined): string {
  return color && HEX_RE.test(color) ? color : STATUS_COLORS[0];
}

/** Mixes a hex color toward white (positive) or black (negative). */
function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0;
  const weight = Math.abs(amount);
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16);
    return Math.round(value + (target - value) * weight);
  };
  return `rgb(${channel(1)}, ${channel(3)}, ${channel(5)})`;
}

/** Solid color ground with the two soft shapes from the design. */
export function StatusGround({ color }: { color: string }) {
  const base = safeStatusColor(color);
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.ground, { backgroundColor: base }]}
      pointerEvents="none"
    >
      <View style={[styles.circle, { backgroundColor: shade(base, 0.09) }]} />
      <View style={[styles.square, { backgroundColor: shade(base, -0.1) }]} />
    </View>
  );
}

/** Text shrinks in steps so a long status still fits the screen. */
export function statusTextSize(length: number): { fontSize: number; lineHeight: number } {
  const fontSize = length <= 60 ? 44 : length <= 120 ? 34 : 26;
  return { fontSize, lineHeight: Math.round(fontSize * (fontSize > 30 ? 1.1 : 1.22)) };
}

const BARS = [10, 16, 7, 13];

function EqualizerBar({ height, index, playing }: { height: number; index: number; playing: boolean }) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (playing && !reducedMotion) {
      scale.value = withDelay(
        index * 110,
        withRepeat(
          withTiming(height > 11 ? 0.4 : 1.6, {
            duration: 360 + index * 70,
            easing: Easing.inOut(Easing.quad),
          }),
          -1,
          true
        )
      );
    } else {
      cancelAnimation(scale);
      scale.value = withTiming(1, { duration: 160 });
    }
    return () => cancelAnimation(scale);
  }, [height, index, playing, reducedMotion, scale]);

  const animated = useAnimatedStyle(() => ({ height: height * scale.value }));
  return <Animated.View style={[styles.bar, animated]} />;
}

/** Ink tile with lime bars that move while a song is playing. */
export function EqualizerTile({ playing, size = 34 }: { playing: boolean; size?: number }) {
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.3, paddingBottom: size * 0.26 },
      ]}
    >
      {BARS.map((height, index) => (
        <EqualizerBar key={index} height={height} index={index} playing={playing} />
      ))}
    </View>
  );
}

/** The song chip shown on a status. */
export function MusicChip({
  title,
  artist,
  playing,
  onMedia = false,
  trailing,
}: {
  title: string;
  artist: string | null;
  playing: boolean;
  onMedia?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <View
      style={[styles.chip, { backgroundColor: onMedia ? STATUS_CHIP_ON_MEDIA : STATUS_CHIP }]}
    >
      <EqualizerTile playing={playing} />
      <View style={styles.chipText}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.chipTitle}>
          {title}
        </Text>
        {artist ? (
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.chipArtist}>
            {artist}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { overflow: 'hidden' },
  circle: {
    position: 'absolute',
    right: -90,
    top: 180,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  square: {
    position: 'absolute',
    left: -70,
    bottom: 170,
    width: 200,
    height: 200,
    borderRadius: 44,
    transform: [{ rotate: '18deg' }],
  },
  tile: {
    backgroundColor: '#111116',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
  },
  bar: { width: 3, borderRadius: 2, backgroundColor: '#D7F25A' },
  chip: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
  },
  chipText: { flexShrink: 1, minWidth: 0 },
  chipTitle: { color: '#FFFFFF', fontSize: 13, lineHeight: 16, fontFamily: tf.semibold },
  chipArtist: { color: STATUS_SOFT_TEXT, fontSize: 11, lineHeight: 13, fontFamily: tf.regular },
});
