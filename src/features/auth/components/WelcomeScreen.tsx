import { Lock, PhoneCall, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScalePressable } from '@/components/ScalePressable';
import { TextlioMark, TextlioWordmark } from '@/components/TextlioLogo';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export interface WelcomeScreenProps {
  onRegister: () => void;
  onLogin: () => void;
}

/** Brand stage colours stay dark in every theme so the mark reads the same. */
const STAGE_BG = '#111116';
const RING = 'rgba(255,255,255,0.07)';

const FEATURES = [
  { icon: PhoneCall, label: 'HD calls' },
  { icon: Sparkles, label: 'Texalo AI' },
  { icon: Lock, label: 'Private' },
] as const;

export function WelcomeScreen({ onRegister, onLogin }: WelcomeScreenProps) {
  const { colors, fonts, glass, isGlassTheme, elevation, radius } = useTheme();

  const sheetBg = isGlassTheme ? glass.cardBg : colors.surface;

  return (
    <View style={[st.root, { backgroundColor: STAGE_BG }]}>
      <StatusBar barStyle="light-content" />

      <SafeAreaView style={st.stage} edges={['top']}>
        <Animated.View entering={FadeInUp.duration(500)} style={st.rings}>
          <View style={[st.ring, st.ring3]} />
          <View style={[st.ring, st.ring2]} />
          <View style={[st.ring, st.ring1]} />
          <View style={[st.markTile, { backgroundColor: '#1C1C24' }]}>
            <TextlioMark
              size={84}
              bubble={colors.accent === '#F5F5F7' ? '#6E63FF' : colors.accent}
              spark={colors.spark}
              cutout="#1C1C24"
              accessibilityLabel="Textlio logo"
            />
          </View>

          <View style={[st.floatChip, st.chipLeft]}>
            <Text style={[st.floatChipText, { fontFamily: fonts.medium }]}>
              Ready for 5 PM?
            </Text>
          </View>
          <View
            style={[st.floatChip, st.chipRight, { backgroundColor: colors.spark }]}
          >
            <Text
              style={[st.floatChipText, { color: colors.onSpark, fontFamily: fonts.semibold }]}
            >
              Joining now ✓✓
            </Text>
          </View>
        </Animated.View>

        <TextlioWordmark size={30} color="#FFFFFF" />
      </SafeAreaView>

      <Animated.View
        entering={FadeInDown.duration(520).delay(120)}
        style={[st.sheet, { backgroundColor: sheetBg }]}
      >
        <SafeAreaView edges={['bottom']} style={st.sheetInner}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={[st.headline, { color: colors.text, fontFamily: fonts.display }]}
          >
            Chats, calls and AI in one place.
          </Text>
          <Text
            maxFontSizeMultiplier={1.4}
            style={[st.subhead, { color: colors.muted, fontFamily: fonts.regular }]}
          >
            Real-time messages, screen sharing, statuses and built-in image and
            video tools.
          </Text>

          <View style={st.featureRow}>
            {FEATURES.map(({ icon: Icon, label }) => (
              <View
                key={label}
                style={[st.featurePill, { backgroundColor: colors.background }]}
              >
                <Icon size={14} color={colors.accentText} strokeWidth={2.2} />
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[st.featureText, { color: colors.text, fontFamily: fonts.medium }]}
                >
                  {label}
                </Text>
              </View>
            ))}
          </View>

          <View style={st.ctaGroup}>
            <ScalePressable
              onPress={onRegister}
              accessibilityRole="button"
              accessibilityLabel="Create a Textlio account"
              style={[
                st.primaryBtn,
                elevation.card,
                {
                  backgroundColor: colors.accent,
                  borderRadius: radius.button,
                  shadowColor: colors.accent,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.35}
                style={[st.primaryBtnText, { color: colors.onAccent, fontFamily: fonts.semibold }]}
              >
                Get started
              </Text>
            </ScalePressable>

            <ScalePressable
              onPress={onLogin}
              accessibilityRole="button"
              accessibilityLabel="Log in to an existing account"
              style={[
                st.secondaryBtn,
                { backgroundColor: colors.background, borderRadius: radius.button },
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.35}
                style={[st.secondaryBtnText, { color: colors.text, fontFamily: fonts.semibold }]}
              >
                I already have an account
              </Text>
            </ScalePressable>
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  root: {
    flex: 1,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    paddingBottom: 24,
  },
  rings: {
    width: 280,
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: RING,
    borderRadius: 999,
  },
  ring1: { width: 168, height: 168 },
  ring2: { width: 224, height: 224 },
  ring3: { width: 280, height: 280 },
  markTile: {
    width: 120,
    height: 120,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatChip: {
    position: 'absolute',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#24242E',
  },
  chipLeft: {
    left: -4,
    top: 46,
    borderBottomLeftRadius: 5,
  },
  chipRight: {
    right: -4,
    bottom: 44,
    borderBottomRightRadius: 5,
  },
  floatChipText: {
    fontSize: 12.5,
    color: '#FFFFFF',
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  sheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  sheetInner: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 12,
  },
  headline: {
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.6,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  subhead: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  featureRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: 17,
  },
  featureText: {
    fontSize: 13,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  ctaGroup: {
    gap: 10,
    marginTop: 24,
  },
  primaryBtn: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryBtnText: {
    fontSize: 16,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  secondaryBtn: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  secondaryBtnText: {
    fontSize: 15.5,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
});
