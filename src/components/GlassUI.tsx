import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { type LucideIcon } from 'lucide-react-native';
import React, { type ReactNode, useId } from 'react';
import {
  Platform,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/useTheme';

import { ScalePressable } from './ScalePressable';

const USE_NATIVE_LIQUID_GLASS =
  Platform.OS === 'ios' &&
  typeof isLiquidGlassAvailable === 'function' &&
  isLiquidGlassAvailable();

/**
 * Clean architectural background layer for Black Elegant and Glassmorphism themes.
 * Uses subtle tonal surfaces without decorative blurry glow blobs.
 */
export function ElegantBackdrop() {
  const { isBlackElegant, isGlassmorphism, colors } = useTheme();

  if (!isBlackElegant && !isGlassmorphism) return null;

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.background },
      ]}
      pointerEvents="none"
    />
  );
}

/**
 * Retained for explicit single-hero brand fills where declared intentionally.
 */
export function BrandGradientFill({
  colors: customColors,
  style,
}: {
  colors?: [string, string];
  style?: StyleProp<ViewStyle>;
}) {
  const { brandGradient } = useTheme();
  const gradId = useId();
  const [c0, c1] = customColors ?? brandGradient;

  return (
    <View
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}
      pointerEvents="none"
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={c0} stopOpacity="1" />
            <Stop offset="100%" stopColor={c1} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}

export function GlassSurface({
  children,
  style,
  borderRadius = 24,
  elevated = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  elevated?: boolean;
}) {
  const { glass, colors, isGlassTheme, isGlassmorphism, isBlackElegant, elevation } = useTheme();

  if (USE_NATIVE_LIQUID_GLASS && !isBlackElegant) {
    return (
      <GlassView
        glassEffectStyle="regular"
        tintColor={glass.cardBg}
        style={[
          styles.base,
          {
            borderRadius,
            borderColor: glass.border,
          },
          elevated && elevation.card,
          elevated && { shadowColor: glass.shadowColor },
          style,
        ]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.base,
        {
          borderRadius,
          backgroundColor: isGlassTheme ? glass.cardBg : colors.surface,
          borderColor: isGlassmorphism ? glass.border : 'transparent',
          borderWidth: isGlassmorphism ? 1 : 0,
        },
        elevated && elevation.card,
        elevated && { shadowColor: glass.shadowColor },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function GlassPillButton({
  children,
  onPress,
  style,
  accessibilityLabel,
  darkAccent = false,
}: {
  children: ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  darkAccent?: boolean;
}) {
  const { glass, colors, elevation } = useTheme();

  return (
    <ScalePressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.pillBtn,
        elevation.card,
        {
          backgroundColor: darkAccent ? colors.accent : glass.pillBg,
          borderColor: darkAccent ? 'transparent' : glass.border,
          shadowColor: glass.shadowColor,
        },
        style,
      ]}
    >
      {children}
    </ScalePressable>
  );
}

export function GlassIconButton({
  icon: Icon,
  onPress,
  label,
  size = 44,
}: {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  size?: number;
}) {
  const { colors, glass, isGlassTheme, isGlassmorphism } = useTheme();
  const effectiveSize = Math.max(44, size);

  return (
    <ScalePressable
      onPress={onPress}
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: effectiveSize,
        height: effectiveSize,
        borderRadius: effectiveSize / 2,
        backgroundColor: isGlassTheme ? glass.pillBg : colors.surface,
        borderWidth: isGlassmorphism ? 1 : 0,
        borderColor: glass.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon
        size={Math.round(effectiveSize * 0.45)}
        color={colors.text}
        strokeWidth={2}
      />
    </ScalePressable>
  );
}

export function GradientCircleButton({
  icon: Icon,
  onPress,
  label,
  size = 44,
}: {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  size?: number;
}) {
  const { colors, elevation, glass } = useTheme();
  const effectiveSize = Math.max(44, size);

  return (
    <ScalePressable
      onPress={onPress}
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        elevation.card,
        {
          width: effectiveSize,
          height: effectiveSize,
          borderRadius: effectiveSize / 2,
          backgroundColor: colors.accent,
          shadowColor: glass.shadowColor,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      <Icon
        size={Math.round(effectiveSize * 0.44)}
        color={colors.onAccent}
        strokeWidth={2.2}
      />
    </ScalePressable>
  );
}

export function FilterChip({
  label,
  selected,
  onPress,
  count,
  icon: Icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Optional count shown as an accent badge (e.g. unread). */
  count?: number;
  icon?: LucideIcon;
}) {
  const { colors, glass, isGlassmorphism, fonts } = useTheme();
  const fg = selected ? colors.onInk : colors.text;
  return (
    <ScalePressable
      onPress={onPress}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          borderColor: glass.border,
          borderWidth: isGlassmorphism && !selected ? 1 : 0,
          backgroundColor: selected ? colors.ink : isGlassmorphism ? glass.pillBg : colors.surface,
          paddingRight: count ? 8 : 16,
        },
      ]}
    >
      {Icon ? <Icon size={15} color={fg} strokeWidth={2} /> : null}
      <Text
        maxFontSizeMultiplier={1.35}
        style={{
          color: fg,
          fontFamily: selected ? fonts.semibold : fonts.medium,
          fontSize: 14,
          includeFontPadding: false,
        }}
      >
        {label}
      </Text>
      {count ? (
        <View style={[styles.chipCount, { backgroundColor: colors.accent }]}>
          <Text
            maxFontSizeMultiplier={1.2}
            style={{ color: colors.onAccent, fontFamily: fonts.bold, fontSize: 11, includeFontPadding: false }}
          >
            {count > 99 ? '99+' : count}
          </Text>
        </View>
      ) : null}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  pillBtn: {
    minHeight: 44,
    minWidth: 44,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 38,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipCount: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
