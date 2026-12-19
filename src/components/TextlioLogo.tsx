import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { fonts } from '@/theme/tokens';

export interface TextlioMarkProps {
  size?: number;
  /** Speech bubble fill. */
  bubble?: string;
  /** The T cut into the bubble. */
  letter?: string;
  /** Lime spark dot. */
  spark?: string;
  /** Colour behind the mark, used to cut the spark out of the bubble. */
  cutout?: string;
  accessibilityLabel?: string;
}

/** The Textlio mark: a speech bubble carrying the T, with a spark at the corner. */
export function TextlioMark({
  size = 64,
  bubble = '#5B4EF5',
  letter = '#FFFFFF',
  spark = '#D7F25A',
  cutout = '#111116',
  accessibilityLabel,
}: TextlioMarkProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    >
      <Path
        d="M20 6h24a16 16 0 0 1 16 16v14a16 16 0 0 1-16 16H24l-11 8.5c-1.3 1-3 .1-3-1.5V50.6A16 16 0 0 1 4 36V22A16 16 0 0 1 20 6z"
        fill={bubble}
      />
      <Rect x={19} y={18} width={26} height={7} rx={3.5} fill={letter} />
      <Rect x={28.5} y={18} width={7} height={24} rx={3.5} fill={letter} />
      <Circle cx={52} cy={12} r={8.5} fill={spark} stroke={cutout} strokeWidth={4} />
    </Svg>
  );
}

export function TextlioWordmark({ size = 34, color = '#111116' }: { size?: number; color?: string }) {
  return (
    <Text
      maxFontSizeMultiplier={1.2}
      style={[styles.word, { fontSize: size, lineHeight: Math.round(size * 1.1), color }]}
    >
      textlio
    </Text>
  );
}

export function TextlioLockup({
  markSize = 40,
  wordSize = 30,
  wordColor,
  style,
  ...mark
}: TextlioMarkProps & {
  markSize?: number;
  wordSize?: number;
  wordColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[styles.lockup, { gap: Math.round(markSize / 4) }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Textlio"
    >
      <TextlioMark size={markSize} {...mark} />
      <TextlioWordmark size={wordSize} color={wordColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  word: {
    fontFamily: fonts.display,
    letterSpacing: -1.2,
    includeFontPadding: false,
  },
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
