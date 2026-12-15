import { Lock, MessageSquare, PhoneCall, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop } from '@/components/GlassUI';
import { ScalePressable } from '@/components/ScalePressable';
import { useTheme } from '@/theme/useTheme';

export interface WelcomeScreenProps {
  onRegister: () => void;
  onLogin: () => void;
}

export function WelcomeScreen({ onRegister, onLogin }: WelcomeScreenProps) {
  const { colors, fonts, glass, isDark, isGlassTheme, elevation, radius } =
    useTheme();

  const surfaceColor = isGlassTheme ? glass.cardBg : colors.surface;
  const borderColor = isGlassTheme ? glass.border : colors.line;

  return (
    <SafeAreaView
      style={[st.safe, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <View style={st.inner}>
        {/* TOP BRAND MARK */}
        <View style={st.brandHeader}>
          <View style={[st.logoBadge, { backgroundColor: colors.accent }]}>
            <MessageSquare size={22} color={colors.onAccent} strokeWidth={2.2} />
          </View>
          <Text style={[st.brandName, { color: colors.text, fontFamily: fonts.bold }]}>
            Textlio
          </Text>
        </View>

        {/* CENTER SINGLE-STAGE PRODUCT SPECIMEN */}
        <View style={st.centerStage}>
          <View
            style={[
              st.previewFrame,
              elevation.card,
              {
                backgroundColor: surfaceColor,
                borderColor,
                borderRadius: radius.card,
                shadowColor: glass.shadowColor,
              },
            ]}
          >
            <View style={st.previewRowIn}>
              <View style={[st.bubbleIn, { backgroundColor: colors.bubbleIn }]}>
                <Text
                  style={[
                    st.bubbleText,
                    { color: colors.text, fontFamily: fonts.regular },
                  ]}
                >
                  Ready for the 5 PM design sync?
                </Text>
              </View>
            </View>

            <View style={st.previewRowOut}>
              <View style={[st.bubbleOut, { backgroundColor: colors.accent }]}>
                <Text
                  style={[
                    st.bubbleText,
                    { color: colors.onAccent, fontFamily: fonts.regular },
                  ]}
                >
                  Joining now. Screen share is ready.
                </Text>
                <Text
                  style={[
                    st.bubbleMeta,
                    { color: 'rgba(255,255,255,0.78)', fontFamily: fonts.medium },
                  ]}
                >
                  16:59 · Read
                </Text>
              </View>
            </View>

            <View style={[st.previewDivider, { backgroundColor: colors.line }]} />

            <View style={st.featureStrip}>
              <View style={st.featureItem}>
                <PhoneCall size={15} color={colors.accentText} strokeWidth={2} />
                <Text
                  style={[
                    st.featureText,
                    { color: colors.muted, fontFamily: fonts.medium },
                  ]}
                >
                  HD voice & video
                </Text>
              </View>

              <View style={st.featureItem}>
                <Sparkles size={15} color={colors.accentText} strokeWidth={2} />
                <Text
                  style={[
                    st.featureText,
                    { color: colors.muted, fontFamily: fonts.medium },
                  ]}
                >
                  Texalo AI
                </Text>
              </View>

              <View style={st.featureItem}>
                <Lock size={15} color={colors.accentText} strokeWidth={2} />
                <Text
                  style={[
                    st.featureText,
                    { color: colors.muted, fontFamily: fonts.medium },
                  ]}
                >
                  Persistent sessions
                </Text>
              </View>
            </View>
          </View>

          <Text
            style={[
              st.headline,
              { color: colors.text, fontFamily: fonts.bold },
            ]}
          >
            Direct messaging, calls, and creative tools in one place.
          </Text>
          <Text
            style={[
              st.subhead,
              { color: colors.muted, fontFamily: fonts.regular },
            ]}
          >
            Fast real-time chats, live screen sharing, status updates, and built-in
            image and video generation.
          </Text>
        </View>

        {/* BOTTOM THUMB-ZONE CTAs */}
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
                shadowColor: glass.shadowColor,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.35}
              style={[
                st.primaryBtnText,
                { color: colors.onAccent, fontFamily: fonts.bold },
              ]}
            >
              Create Account
            </Text>
          </ScalePressable>

          <ScalePressable
            onPress={onLogin}
            accessibilityRole="button"
            accessibilityLabel="Sign in to an existing account"
            style={[
              st.secondaryBtn,
              {
                backgroundColor: surfaceColor,
                borderColor,
                borderRadius: radius.button,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.35}
              style={[
                st.secondaryBtnText,
                { color: colors.text, fontFamily: fonts.semibold },
              ]}
            >
              Log in to Existing Account
            </Text>
          </ScalePressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: {
    flex: 1,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    justifyContent: 'space-between',
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 21,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  centerStage: {
    gap: 16,
  },
  previewFrame: {
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  previewRowIn: {
    alignItems: 'flex-start',
  },
  previewRowOut: {
    alignItems: 'flex-end',
  },
  bubbleIn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomLeftRadius: 6,
    maxWidth: '84%',
  },
  bubbleOut: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomRightRadius: 6,
    maxWidth: '86%',
  },
  bubbleText: {
    fontSize: 14.5,
    lineHeight: 20,
    includeFontPadding: false,
  },
  bubbleMeta: {
    fontSize: 11,
    marginTop: 4,
    alignSelf: 'flex-end',
    includeFontPadding: false,
  },
  previewDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  featureStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 2,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  featureText: {
    fontSize: 12.5,
    includeFontPadding: false,
  },
  headline: {
    fontSize: 27,
    lineHeight: 33,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  subhead: {
    fontSize: 15,
    lineHeight: 22,
    includeFontPadding: false,
  },
  ctaGroup: {
    gap: 10,
  },
  primaryBtn: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryBtnText: {
    fontSize: 16,
    includeFontPadding: false,
  },
  secondaryBtn: {
    minHeight: 50,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  secondaryBtnText: {
    fontSize: 15.5,
    includeFontPadding: false,
  },
});
