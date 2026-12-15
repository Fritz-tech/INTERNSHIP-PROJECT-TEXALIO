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

  const brandGradient: [string, string] = isWhite
    ? ['#18181B', '#27272A']
    : isGlassmorphism
      ? ['#7C6BF5', '#5546DA']
      : ['#7A6BF2', '#5645D4'];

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
