import { AlertTriangle } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '@/theme/useTheme';

import { ScalePressable } from './ScalePressable';
import { fonts as tf } from '@/theme/tokens';

const ROW_WIDTHS: [number, number][] = [
  [52, 78],
  [44, 64],
  [56, 74],
  [46, 72],
  [38, 60],
];

function useSkeletonPulse() {
  const [opacity] = useState(() => new Animated.Value(0.48));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.95,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [opacity]);

  return opacity;
}

export function ChatsSkeletonCard({ rows = 5 }: { rows?: number }) {
  const { colors, radius } = useTheme();
  const pulse = useSkeletonPulse();
  const fill = colors.surfaceStrong;
  const count = Math.max(1, Math.min(rows, ROW_WIDTHS.length));

  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          borderColor: colors.line,
        },
      ]}
    >
      {ROW_WIDTHS.slice(0, count).map(([topPct, bottomPct], idx) => (
        <View key={idx}>
          <Animated.View style={[styles.row, { opacity: pulse }]}>
            <View style={[styles.avatar, { backgroundColor: fill }]} />
            <View style={styles.lines}>
              <View
                style={[
                  styles.bar,
                  styles.barTop,
                  { width: `${topPct}%`, backgroundColor: fill },
                ]}
              />
              <View
                style={[
                  styles.bar,
                  styles.barBottom,
                  { width: `${bottomPct}%`, backgroundColor: fill },
                ]}
              />
            </View>
          </Animated.View>
          {idx < count - 1 ? (
            <View style={[styles.divider, { backgroundColor: colors.line }]} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const BUBBLE_ROWS: { outgoing: boolean; widthPct: number; tall?: boolean }[] = [
  { outgoing: false, widthPct: 58 },
  { outgoing: true, widthPct: 48 },
  { outgoing: false, widthPct: 68, tall: true },
  { outgoing: true, widthPct: 54 },
  { outgoing: false, widthPct: 42 },
];

export function MessagesSkeletonList() {
  const { colors } = useTheme();
  const pulse = useSkeletonPulse();
  const inFill = colors.bubbleIn;
  const outFill = colors.surfaceStrong;

  return (
    <View style={styles.messagesWrap}>
      {BUBBLE_ROWS.map((item, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.messageSkeleton,
            {
              opacity: pulse,
              alignSelf: item.outgoing ? 'flex-end' : 'flex-start',
              width: `${item.widthPct}%`,
              height: item.tall ? 80 : 48,
              backgroundColor: item.outgoing ? outFill : inFill,
              borderColor: colors.line,
            },
          ]}
        />
      ))}
    </View>
  );
}

export function ConnectionErrorState({
  title,
  subtitle = 'Check your connection and try again.',
  onRetry,
  retrying = false,
}: {
  title: string;
  subtitle?: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  const { colors, fonts, radius, elevation, glass } = useTheme();

  return (
    <View style={styles.errorWrap}>
      <View
        style={[
          styles.errorIconTile,
          {
            backgroundColor: colors.accentTint5,
            borderColor: colors.accentBorder5,
          },
        ]}
      >
        <AlertTriangle size={34} color={colors.accentText} strokeWidth={2} />
      </View>
      <Text
        style={[
          styles.errorTitle,
          { color: colors.text, fontFamily: fonts.bold },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.errorSubtitle,
          { color: colors.muted, fontFamily: fonts.regular },
        ]}
      >
        {subtitle}
      </Text>
      <ScalePressable
        onPress={onRetry}
        disabled={retrying}
        scaleTo={0.96}
        style={[
          styles.retryButton,
          elevation.card,
          {
            backgroundColor: colors.accent,
            borderRadius: radius.button,
            shadowColor: glass.shadowColor,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Retry"
      >
        <Text
          maxFontSizeMultiplier={1.35}
          style={[
            styles.retryText,
            { color: colors.onAccent, fontFamily: fonts.bold },
          ]}
        >
          {retrying ? 'Retrying…' : 'Retry'}
        </Text>
      </ScalePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
  bar: {
    height: 12,
    borderRadius: 6,
  },
  barTop: {
    height: 12,
  },
  barBottom: {
    height: 10,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 76,
  },
  messagesWrap: {
    width: '100%',
    gap: 12,
    paddingVertical: 8,
  },
  messageSkeleton: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  errorWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  errorIconTile: {
    width: 80,
    height: 80,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 19,
    textAlign: 'center',
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  errorSubtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    fontFamily: tf.regular,
  },
  retryButton: {
    minHeight: 48,
    paddingHorizontal: 32,
    paddingVertical: 12,
    minWidth: 144,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 15,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
});
