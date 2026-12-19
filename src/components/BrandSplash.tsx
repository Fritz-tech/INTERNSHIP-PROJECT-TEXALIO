import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { TextlioMark } from '@/components/TextlioLogo';
import { fonts } from '@/theme/tokens';
import type { ThemeVariant } from '@/theme/themePreference';

export type SplashVariant = 'brand' | 'light' | 'white' | 'dark' | 'black' | 'glass' | 'ai';

interface SplashPalette {
  bg: string;
  bubble: string;
  letter: string;
  spark: string;
  word: string;
  dot: string;
  tagline: string;
  defaultTagline: string;
}

/** The seven splash boards from the Textlio design canvas. */
const PALETTES: Record<SplashVariant, SplashPalette> = {
  brand: {
    bg: '#5B4EF5', bubble: '#FFFFFF', letter: '#5B4EF5', spark: '#D7F25A',
    word: '#FFFFFF', dot: '#FFFFFF', tagline: '#E4E1FF', defaultTagline: 'Chat · Call · Share',
  },
  light: {
    bg: '#F3F3F6', bubble: '#5B4EF5', letter: '#FFFFFF', spark: '#D7F25A',
    word: '#111116', dot: '#5B4EF5', tagline: '#6B6B76', defaultTagline: 'Chat · Call · Share',
  },
  white: {
    bg: '#FFFFFF', bubble: '#5B4EF5', letter: '#FFFFFF', spark: '#D7F25A',
    word: '#111116', dot: '#5B4EF5', tagline: '#6B6B76', defaultTagline: 'Chat · Call · Share',
  },
  dark: {
    bg: '#0C0C10', bubble: '#6E63FF', letter: '#FFFFFF', spark: '#D7F25A',
    word: '#FFFFFF', dot: '#6E63FF', tagline: '#A3A3B2', defaultTagline: 'Chat · Call · Share',
  },
  black: {
    bg: '#000000', bubble: '#F5F5F7', letter: '#000000', spark: '#D7F25A',
    word: '#F5F5F7', dot: '#D7F25A', tagline: '#8E8E98', defaultTagline: 'Chat · Call · Share',
  },
  glass: {
    bg: '#DCD8FF', bubble: '#5B4EF5', letter: '#FFFFFF', spark: '#D7F25A',
    word: '#1E1A4D', dot: '#5B4EF5', tagline: '#3F3A7A', defaultTagline: 'Chat · Call · Share',
  },
  ai: {
    bg: '#D7F25A', bubble: '#111116', letter: '#D7F25A', spark: '#5B4EF5',
    word: '#111116', dot: '#111116', tagline: '#3E4A00', defaultTagline: 'Texalo AI is waking up',
  },
};

export function splashVariantForTheme(variant: ThemeVariant): SplashVariant {
  switch (variant) {
    case 'white':
      return 'white';
    case 'dark':
      return 'dark';
    case 'blackElegant':
      return 'black';
    case 'glassmorphism':
      return 'glass';
    default:
      return 'light';
  }
}

function LoadingDot({ color, delay, still }: { color: string; delay: number; still: boolean }) {
  const opacity = useSharedValue(still ? 0.8 : 0.3);

  useEffect(() => {
    if (still) return;
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, { duration: 600 }), withTiming(0.3, { duration: 600 })),
        -1
      )
    );
  }, [delay, opacity, still]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

export interface BrandSplashProps {
  variant?: SplashVariant;
  tagline?: string;
  /** Show the loading dots (default true). */
  loading?: boolean;
  /** Cover the screen above other content. */
  overlay?: boolean;
}

/** Animated Textlio splash: logo pop-in, wordmark, loading dots and tagline. */
export function BrandSplash({
  variant = 'light',
  tagline,
  loading = true,
  overlay = false,
}: BrandSplashProps) {
  const palette = PALETTES[variant];
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.8);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    scale.value = withSpring(1, { damping: 11, stiffness: 140 });
    opacity.value = withTiming(1, { duration: 360 });
  }, [opacity, reduceMotion, scale]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      entering={overlay ? undefined : FadeIn.duration(180)}
      exiting={FadeOut.duration(260)}
      style={[styles.root, overlay && styles.overlay, { backgroundColor: palette.bg }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Textlio. ${tagline ?? palette.defaultTagline}`}
    >
      {variant === 'glass' ? (
        <>
          <View style={[styles.blob, styles.blobA]} />
          <View style={[styles.blob, styles.blobB]} />
          <View style={[styles.blob, styles.blobC]} />
        </>
      ) : null}

      <View style={styles.center}>
        <Animated.View style={logoStyle}>
          {variant === 'glass' ? (
            <View style={styles.glassTile}>
              <TextlioMark
                size={112}
                bubble={palette.bubble}
                letter={palette.letter}
                spark={palette.spark}
                cutout="#F1EFFF"
              />
            </View>
          ) : (
            <TextlioMark
              size={124}
              bubble={palette.bubble}
              letter={palette.letter}
              spark={palette.spark}
              cutout={palette.bg}
            />
          )}
        </Animated.View>
        <Animated.Text
          entering={reduceMotion ? undefined : FadeIn.delay(160).duration(400)}
          maxFontSizeMultiplier={1.2}
          style={[styles.word, { color: palette.word }]}
        >
          textlio
        </Animated.Text>
      </View>

      <View style={styles.bottom}>
        {loading ? (
          <View style={styles.dots}>
            {[0, 200, 400].map((delay) => (
              <LoadingDot key={delay} color={palette.dot} delay={delay} still={reduceMotion} />
            ))}
          </View>
        ) : null}
        <Text maxFontSizeMultiplier={1.3} style={[styles.tagline, { color: palette.tagline }]}>
          {(tagline ?? palette.defaultTagline).toUpperCase()}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    paddingBottom: 40,
  },
  word: {
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1.5,
    includeFontPadding: false,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 56,
    alignItems: 'center',
    gap: 50,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  tagline: {
    fontFamily: fonts.medium,
    fontSize: 13,
    letterSpacing: 1,
  },
  glassTile: {
    width: 184,
    height: 184,
    borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3C32A0',
    shadowOpacity: 0.18,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: 20 },
    elevation: 10,
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
  },
  blobA: { left: -80, top: 120, width: 300, height: 300, backgroundColor: '#B3ACFF' },
  blobB: { right: -90, top: 430, width: 280, height: 280, backgroundColor: '#E9F7A8' },
  blobC: { left: 60, bottom: -80, width: 220, height: 220, backgroundColor: '#FFD2BE' },
});
