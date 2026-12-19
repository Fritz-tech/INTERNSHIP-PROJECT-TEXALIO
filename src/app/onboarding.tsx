import { router } from 'expo-router';
import {
  Calculator,
  MessageCircle,
  Music2,
  Phone,
  Sparkles,
  Video,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  FadeInDown,
  LinearTransition,
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandSplash } from '@/components/BrandSplash';
import { markOnboardingSeen } from '@/features/onboarding/onboardingStorage';
import { fonts } from '@/theme/tokens';

interface IntroPage {
  key: string;
  bg: string;
  ink: string;
  soft: string;
  tile: string;
  tileInk: string;
  chip: string;
  chipInk: string;
  icon: LucideIcon;
  sideIcons: [LucideIcon, LucideIcon];
  eyebrow: string;
  title: string;
  body: string;
  light: boolean;
}

const PAGES: IntroPage[] = [
  {
    key: 'chat',
    bg: '#5B4EF5',
    ink: '#FFFFFF',
    soft: '#E4E1FF',
    tile: '#FFFFFF',
    tileInk: '#5B4EF5',
    chip: '#D7F25A',
    chipInk: '#111116',
    icon: MessageCircle,
    sideIcons: [Sparkles, Music2],
    eyebrow: 'Chat',
    title: 'Messages that feel close',
    body: 'Texts, voice notes and photos with the people who matter, all in one calm place.',
    light: true,
  },
  {
    key: 'call',
    bg: '#0C0C10',
    ink: '#FFFFFF',
    soft: '#A3A3B2',
    tile: '#6E63FF',
    tileInk: '#FFFFFF',
    chip: '#D7F25A',
    chipInk: '#111116',
    icon: Video,
    sideIcons: [Phone, MessageCircle],
    eyebrow: 'Call',
    title: 'Voice and video in one tap',
    body: 'Clear calls with friends and groups. Pick up right where the chat left off.',
    light: true,
  },
  {
    key: 'share',
    bg: '#DCD8FF',
    ink: '#1E1A4D',
    soft: '#3F3A7A',
    tile: '#5B4EF5',
    tileInk: '#FFFFFF',
    chip: '#FFFFFF',
    chipInk: '#5B4EF5',
    icon: Music2,
    sideIcons: [Sparkles, MessageCircle],
    eyebrow: 'Share',
    title: 'Post your day as a status',
    body: 'Photos, videos or a few words with music. Gone in 24 hours, unless you keep it longer.',
    light: false,
  },
  {
    key: 'ai',
    bg: '#D7F25A',
    ink: '#111116',
    soft: '#3E4A00',
    tile: '#111116',
    tileInk: '#D7F25A',
    chip: '#5B4EF5',
    chipInk: '#FFFFFF',
    icon: Sparkles,
    sideIcons: [Calculator, MessageCircle],
    eyebrow: 'Texalo AI',
    title: 'An assistant that shows its work',
    body: 'Ask anything, draft replies, or solve a math problem step by step.',
    light: false,
  },
];

const SPLASH_MS = 1600;
const PAGE_BGS = PAGES.map((p) => p.bg);

function Illustration({ page, size }: { page: IntroPage; size: number }) {
  const Icon = page.icon;
  const [SideA, SideB] = page.sideIcons;
  const tile = Math.round(size * 0.62);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={[
          styles.ring,
          { width: size, height: size, borderRadius: size / 2, borderColor: page.ink, opacity: 0.12 },
        ]}
      />
      <View
        style={[
          styles.ring,
          {
            width: size * 0.8,
            height: size * 0.8,
            borderRadius: size * 0.4,
            borderColor: page.ink,
            opacity: 0.18,
          },
        ]}
      />
      <View
        style={[
          styles.tile,
          { width: tile, height: tile, borderRadius: tile * 0.3, backgroundColor: page.tile },
        ]}
      >
        <Icon size={tile * 0.42} color={page.tileInk} strokeWidth={2} />
      </View>
      <View style={[styles.chip, { backgroundColor: page.chip, top: size * 0.12, right: size * 0.08 }]}>
        <SideA size={20} color={page.chipInk} strokeWidth={2.2} />
      </View>
      <View
        style={[
          styles.chip,
          styles.chipSmall,
          { backgroundColor: page.ink, bottom: size * 0.14, left: size * 0.06 },
        ]}
      >
        <SideB size={16} color={page.bg} strokeWidth={2.2} />
      </View>
    </View>
  );
}

export default function OnboardingScreen() {
  const { width, height } = useWindowDimensions();
  const [showSplash, setShowSplash] = useState(true);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<Animated.ScrollView>(null);
  const scrollX = useSharedValue(0);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), SPLASH_MS);
    return () => clearTimeout(t);
  }, []);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  // Plain arrays built on the JS thread; the worklet below may only read them.
  const inputRange = useMemo(() => PAGES.map((_, i) => i * width), [width]);
  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(scrollX.value, inputRange, PAGE_BGS),
  }));

  const page = PAGES[index];
  const isLast = index === PAGES.length - 1;
  const art = Math.min(width * 0.72, height * 0.36, 320);

  const finish = async (to: '/(auth)/welcome' | '/(auth)/login') => {
    await markOnboardingSeen();
    router.replace(to);
  };

  const goTo = (i: number) => {
    scrollRef.current?.scrollTo({ x: i * width, animated: true });
    setIndex(i);
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(Math.max(0, Math.min(PAGES.length - 1, i)));
  };

  return (
    <Animated.View style={[styles.root, bgStyle]}>
      <StatusBar barStyle={page.light ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Text style={[styles.brand, { color: page.ink }]}>textlio</Text>
          {!isLast ? (
            <Pressable
              onPress={() => void finish('/(auth)/welcome')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Skip intro"
            >
              <Text style={[styles.skip, { color: page.soft }]}>Skip</Text>
            </Pressable>
          ) : null}
        </View>

        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={onMomentumEnd}
          style={styles.pager}
        >
          {PAGES.map((p) => (
            <View key={p.key} style={[styles.page, { width }]}>
              <Illustration page={p} size={art} />
              <View style={styles.copy}>
                <Text style={[styles.eyebrow, { color: p.soft }]}>{p.eyebrow.toUpperCase()}</Text>
                <Text
                  maxFontSizeMultiplier={1.25}
                  style={[styles.title, { color: p.ink }]}
                  accessibilityRole="header"
                >
                  {p.title}
                </Text>
                <Text maxFontSizeMultiplier={1.35} style={[styles.body, { color: p.soft }]}>
                  {p.body}
                </Text>
              </View>
            </View>
          ))}
        </Animated.ScrollView>

        <View style={styles.footer}>
          <View style={styles.dots} accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`}>
            {PAGES.map((p, i) => (
              <Pressable key={p.key} onPress={() => goTo(i)} hitSlop={8} accessibilityLabel={`Go to ${p.eyebrow}`}>
                <Animated.View
                  layout={LinearTransition.duration(220)}
                  style={[
                    styles.dot,
                    {
                      width: i === index ? 24 : 8,
                      backgroundColor: page.ink,
                      opacity: i === index ? 1 : 0.3,
                    },
                  ]}
                />
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={() => (isLast ? void finish('/(auth)/welcome') : goTo(index + 1))}
            style={({ pressed }) => [
              styles.cta,
              { backgroundColor: page.ink, opacity: pressed ? 0.85 : 1 },
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.ctaText, { color: page.bg }]}>
              {isLast ? 'Get started' : 'Next'}
            </Text>
          </Pressable>

          {isLast ? (
            <Animated.View entering={FadeInDown.duration(220)}>
              <Pressable onPress={() => void finish('/(auth)/login')} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.secondary, { color: page.soft }]}>I already have an account</Text>
              </Pressable>
            </Animated.View>
          ) : (
            <View style={styles.secondarySpacer} />
          )}
        </View>
      </SafeAreaView>

      {showSplash ? <BrandSplash variant="brand" overlay /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 8,
    height: 48,
  },
  brand: {
    fontFamily: fonts.display,
    fontSize: 22,
    letterSpacing: -0.8,
  },
  skip: {
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  pager: { flex: 1 },
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 36,
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  chip: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  copy: {
    alignItems: 'center',
    gap: 10,
    maxWidth: 360,
  },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.2,
    textAlign: 'center',
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    gap: 18,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  cta: {
    alignSelf: 'stretch',
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  secondary: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    paddingVertical: 4,
  },
  secondarySpacer: { height: 27 },
});
