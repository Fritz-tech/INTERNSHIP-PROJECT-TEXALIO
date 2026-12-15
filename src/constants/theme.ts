/**
 * Compatibility bridge forwarding starter template tokens to the canonical
 * Textlio design system (`@/theme/tokens`).
 */

import '@/global.css';

import { Platform } from 'react-native';

import { darkColors, fonts, lightColors, spacing } from '@/theme/tokens';

export const Colors = {
  light: {
    text: lightColors.text,
    background: lightColors.background,
    backgroundElement: lightColors.surfaceStrong,
    backgroundSelected: lightColors.accentSoft,
    textSecondary: lightColors.muted,
  },
  dark: {
    text: darkColors.text,
    background: darkColors.background,
    backgroundElement: darkColors.surface,
    backgroundSelected: darkColors.surfaceStrong,
    textSecondary: darkColors.muted,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  default: {
    sans: fonts.regular,
    serif: 'serif',
    rounded: fonts.medium,
    mono: 'monospace',
  },
  web: {
    sans: fonts.regular,
    serif: 'var(--font-serif)',
    rounded: fonts.medium,
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: spacing.xs,
  two: spacing.sm,
  three: spacing.lg,
  four: spacing.xl,
  five: spacing.xxl,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
