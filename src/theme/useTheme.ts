import { useColorScheme } from 'react-native';

import {
  resolveThemeVariant,
  useThemePreference,
} from './themePreference';
import {
  blackElegantColors,
  blackElegantGlass,
  darkColors,
  darkGlass,
  elevation,
  fonts,
  glassmorphismColors,
  glassmorphismGlass,
  lightColors,
  lightGlass,
  radius,
  spacing,
  TOUCH,
  typography,
  whiteColors,
  whiteGlass,
} from './tokens';

/**
 * Returns the active Textlio color palette, glass tokens, and design tokens
 * for the current appearance (Light, White, Dark, Black Elegant, Glassmorphism, or System).
 */
export function useTheme() {
  const systemScheme = useColorScheme();
  const preference = useThemePreference();
  const variant = resolveThemeVariant(preference, systemScheme);
  const isBlackElegant = variant === 'blackElegant';
  const isGlassmorphism = variant === 'glassmorphism';
  const isDark = variant === 'dark' || isBlackElegant;
  const isWhite = variant === 'white';
  const isGlassTheme = isGlassmorphism || isBlackElegant || isWhite;

  const colors = isBlackElegant
    ? blackElegantColors
    : isGlassmorphism
      ? glassmorphismColors
      : isDark
        ? darkColors
        : isWhite
          ? whiteColors
          : lightColors;

  const glass = isBlackElegant
    ? blackElegantGlass
    : isGlassmorphism
      ? glassmorphismGlass
      : isDark
        ? darkGlass
        : isWhite
          ? whiteGlass
          : lightGlass;

  // The redesign uses flat fills; kept as a pair so existing callers still work.
  const brandGradient: [string, string] = [colors.accent, colors.accent];

  return {
    isDark,
    isWhite,
    isBlackElegant,
    isGlassmorphism,
    isGlassTheme,
    variant,
    colors,
    glass,
    brandGradient,
    spacing,
    radius,
    elevation,
    typography,
    fonts,
    TOUCH,
  };
}
