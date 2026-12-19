import { Play } from 'lucide-react-native';
import React from 'react';
import { StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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

/** The brand stage stays dark in every theme so the mark reads the same. */
const STAGE_BG = '#111116';
const CHIP_BG = '#24242D';
const IRIS = '#5B4EF5';
const LIME = '#D7F25A';
const ONLINE = '#21A366';

/** Composition is drawn on a 390-wide stage, like the design board. */
const STAGE_W = 390;
const STAGE_H = 410;
const WAVE = [8, 16, 11, 18, 9, 14];

export function WelcomeScreen({ onRegister, onLogin }: WelcomeScreenProps) {
  const { colors, fonts, glass, isGlassTheme } = useTheme();
  const { width } = useWindowDimensions();
  const scale = Math.min(1, width / STAGE_W);

  const sheetBg = isGlassTheme ? glass.cardBg : colors.surface;

  return (
    <View style={[st.root, { backgroundColor: STAGE_BG }]}>
      <StatusBar barStyle="light-content" />

      <SafeAreaView style={st.stageWrap} edges={['top']}>
        <Animated.View
          entering={FadeInUp.duration(600)}
          style={[st.stage, { transform: [{ scale }] }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={st.ringOuter} />
          <View style={st.ringInner} />

          <View style={st.logo}>
            <TextlioMark
              size={120}
              bubble={IRIS}
              letter="#FFFFFF"
              spark={LIME}
              cutout="#18181F"
              accessibilityLabel="Textlio logo"
            />
          </View>

          <View style={st.wordmark}>
            <TextlioWordmark size={40} color="#FFFFFF" />
          </View>

          {/* Floating chat moments around the mark */}
          <View style={[st.chip, st.chipIncoming]}>
            <View style={st.chipAvatar}>
              <Text style={[st.chipAvatarText, { fontFamily: fonts.bold }]}>AO</Text>
            </View>
            <Text style={[st.chipText, { fontFamily: fonts.regular }]}>See you at 6?</Text>
          </View>

          <View style={[st.chip, st.chipOutgoing]}>
            <Text style={[st.chipText, { fontFamily: fonts.regular }]}>On my way</Text>
          </View>

          <View style={st.voice}>
            <View style={st.voicePlay}>
              <Play size={11} color={LIME} fill={LIME} strokeWidth={0} />
            </View>
            {WAVE.map((h, i) => (
              <View key={i} style={[st.voiceBar, { height: h }]} />
            ))}
            <Text style={[st.voiceTime, { fontFamily: fonts.semibold }]}>0:42</Text>
          </View>

          <View style={[st.chip, st.chipCalling]}>
            <View style={st.callingDot} />
            <Text style={[st.chipTextSmall, { fontFamily: fonts.regular }]}>
              Ahmed is calling
            </Text>
          </View>
        </Animated.View>
      </SafeAreaView>

      <Animated.View
        entering={FadeInDown.duration(520).delay(120)}
        style={[st.sheet, { backgroundColor: sheetBg }]}
      >
        <SafeAreaView edges={['bottom']} style={st.sheetInner}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.3}
            style={[st.headline, { color: colors.text, fontFamily: fonts.display }]}
          >
            Chat, call and share in one place.
          </Text>
          <Text
            maxFontSizeMultiplier={1.4}
            style={[st.subhead, { color: colors.muted, fontFamily: fonts.regular }]}
          >
            Messages, voice notes, HD calls and an AI study buddy for everyone you
            care about.
          </Text>

          <ScalePressable
            onPress={onRegister}
            accessibilityRole="button"
            accessibilityLabel="Create a Textlio account"
            style={[st.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Text
              maxFontSizeMultiplier={1.35}
              style={[st.primaryBtnText, { color: colors.onAccent, fontFamily: fonts.semibold }]}
            >
              Create account
            </Text>
          </ScalePressable>

          <ScalePressable
            onPress={onLogin}
            accessibilityRole="button"
            accessibilityLabel="I already have an account. Log in"
            style={st.loginLink}
          >
            <Text
              maxFontSizeMultiplier={1.35}
              style={[st.loginText, { color: colors.muted, fontFamily: fonts.regular }]}
            >
              I already have an account.{' '}
              <Text style={{ color: colors.accentText, fontFamily: fonts.semibold }}>
                Log in
              </Text>
            </Text>
          </ScalePressable>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1 },
  stageWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    width: STAGE_W,
    height: STAGE_H,
  },
  ringOuter: {
    position: 'absolute',
    left: 25,
    top: 20,
    width: 340,
    height: 340,
    borderRadius: 170,
    borderWidth: 1,
    borderColor: CHIP_BG,
  },
  ringInner: {
    position: 'absolute',
    left: 75,
    top: 70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#18181F',
  },
  logo: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 120,
    alignItems: 'center',
  },
  wordmark: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 332,
    alignItems: 'center',
  },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CHIP_BG,
  },
  chipIncoming: {
    left: 22,
    top: 52,
    gap: 8,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    paddingVertical: 9,
    paddingLeft: 9,
    paddingRight: 12,
  },
  chipAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFE7D9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAvatarText: {
    fontSize: 10,
    color: '#A4471A',
    includeFontPadding: false,
    fontFamily: tf.bold,
  },
  chipOutgoing: {
    right: 22,
    top: 92,
    backgroundColor: IRIS,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 13,
  },
  chipText: {
    fontSize: 13,
    color: '#FFFFFF',
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  chipCalling: {
    right: 20,
    top: 242,
    gap: 7,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  callingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: ONLINE,
  },
  chipTextSmall: {
    fontSize: 12,
    color: '#FFFFFF',
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  voice: {
    position: 'absolute',
    left: 18,
    top: 260,
    height: 38,
    borderRadius: 19,
    backgroundColor: LIME,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingLeft: 5,
    paddingRight: 12,
  },
  voicePlay: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#111116',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  voiceBar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: '#111116',
  },
  voiceTime: {
    fontSize: 11,
    color: '#111116',
    marginLeft: 6,
    includeFontPadding: false,
    fontFamily: tf.semibold,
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
    paddingTop: 30,
    paddingBottom: 16,
  },
  headline: {
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.6,
    includeFontPadding: false,
    fontFamily: tf.display,
  },
  subhead: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  primaryBtn: {
    marginTop: 24,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryBtnText: {
    fontSize: 16,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  loginLink: {
    marginTop: 12,
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  loginText: {
    fontSize: 15,
    textAlign: 'center',
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
});
