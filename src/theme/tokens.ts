/**
 * Design tokens extracted from the Textlio UI design (light + dark screens).
 * Every component reads from here so colors/spacing/radius never drift
 * from the design. If your app already has a theme file, keep it and map
 * these names onto it instead of duplicating.
 */

export interface ThemeColors {
  background: string;   // screen background
  surface: string;      // cards, header, composer, bottom bar
  surfaceStrong: string;// pinned banner / selected tint (e.g. #E5E1FA)
  text: string;         // primary text
  muted: string;        // secondary text, placeholders, inactive icons
  accent: string;       // primary purple (buttons, outgoing bubbles, badges)
  accentText: string;   // WCAG AA high-contrast accent for TEXT (including accentSoft)
  accentSoft: string;   // soft purple fills (round call buttons, input field)
  accentTint5: string;  // 5% opacity brand tint for subtle card/surface highlights
  accentBorder5: string;// subtle tinted border for secondary controls
  onAccent: string;     // text/icons on top of accent
  bubbleIn: string;     // incoming message bubble
  line: string;         // hairline dividers / borders
  danger: string;       // errors, "Not sent", Log out
  online: string;       // green online indicator dot
  onlineText: string;   // WCAG AA green for "Online" text labels
}

export const lightColors: ThemeColors = {
  background: '#F5F3FF',
  surface: '#FFFFFF',
  surfaceStrong: '#E5E1FA',
  text: '#1E1B2E',
  muted: '#6E6A85',
  accent: '#6C5CE7',
  accentText: '#4E3EC9',
  accentSoft: '#E5E1FA',
  accentTint5: 'rgba(108, 92, 231, 0.06)',
  accentBorder5: 'rgba(108, 92, 231, 0.14)',
  onAccent: '#FFFFFF',
  bubbleIn: '#ECE9FA',
  line: '#E0DCF3',
  danger: '#C9303A',
  online: '#2FA86B',
  onlineText: '#157A49',
};

export const darkColors: ThemeColors = {
  background: '#12111D',
  surface: '#1C1B2E',
  surfaceStrong: '#2F2A55',
  text: '#F1EFFF',
  muted: '#A9A5C4',
  accent: '#6C5CE7',
  accentText: '#B4A9FA',
  accentSoft: '#2F2A55',
  accentTint5: 'rgba(180, 169, 250, 0.08)',
  accentBorder5: 'rgba(180, 169, 250, 0.16)',
  onAccent: '#FFFFFF',
  bubbleIn: '#24233A',
  line: '#2A2942',
  danger: '#FF6B73',
  online: '#4CC98B',
  onlineText: '#4CC98B',
};

export const whiteColors: ThemeColors = {
  background: '#F7F7F9',
  surface: '#FFFFFF',
  surfaceStrong: '#EFEFF2',
  text: '#111114',
  muted: '#64646D',
  accent: '#18181B',
  accentText: '#111114',
  accentSoft: '#EFEFF2',
  accentTint5: 'rgba(24, 24, 27, 0.04)',
  accentBorder5: 'rgba(24, 24, 27, 0.10)',
  onAccent: '#FFFFFF',
  bubbleIn: '#FFFFFF',
  line: '#E6E6EA',
  danger: '#C81E1E',
  online: '#22C55E',
  onlineText: '#15803D',
};

export const blackElegantColors: ThemeColors = {
  background: '#08070E',
  surface: '#141322',
  surfaceStrong: '#1F1D34',
  text: '#F4F2FF',
  muted: '#B9B3E6',
  accent: '#6C5CE7',
  accentText: '#B9ADFF',
  accentSoft: '#231F44',
  accentTint5: 'rgba(185, 173, 255, 0.07)',
  accentBorder5: 'rgba(185, 173, 255, 0.15)',
  onAccent: '#FFFFFF',
  bubbleIn: '#1A192D',
  line: '#2A2845',
  danger: '#FF7A88',
  online: '#34D399',
  onlineText: '#34D399',
};

export const glassmorphismColors: ThemeColors = {
  background: '#EAEFFD',
  surface: '#FBFBFF',
  surfaceStrong: '#E6E5FC',
  text: '#16142B',
  muted: '#5D5982',
  accent: '#6355E8',
  accentText: '#4638C2',
  accentSoft: '#EAE8FC',
  accentTint5: 'rgba(99, 85, 232, 0.06)',
  accentBorder5: 'rgba(99, 85, 232, 0.15)',
  onAccent: '#FFFFFF',
  bubbleIn: '#F3F4FF',
  line: 'rgba(108, 92, 231, 0.16)',
  danger: '#C81E1E',
  online: '#22C55E',
  onlineText: '#15803D',
};

export interface GlassTokens {
  barBg: string;
  cardBg: string;
  pillBg: string;
  activePillBg: string;
  border: string;
  shadowColor: string;
}

export const lightGlass: GlassTokens = {
  barBg: 'rgba(255, 255, 255, 0.95)',
  cardBg: 'rgba(255, 255, 255, 0.92)',
  pillBg: 'rgba(255, 255, 255, 0.88)',
  activePillBg: 'rgba(108, 92, 231, 0.14)',
  border: 'rgba(108, 92, 231, 0.16)',
  shadowColor: '#241B52',
};

export const whiteGlass: GlassTokens = {
  barBg: 'rgba(255, 255, 255, 0.96)',
  cardBg: 'rgba(255, 255, 255, 0.94)',
  pillBg: 'rgba(255, 255, 255, 0.92)',
  activePillBg: 'rgba(17, 17, 20, 0.08)',
  border: 'rgba(17, 17, 20, 0.10)',
  shadowColor: '#000000',
};

export const darkGlass: GlassTokens = {
  barBg: 'rgba(24, 22, 38, 0.95)',
  cardBg: 'rgba(28, 27, 46, 0.92)',
  pillBg: 'rgba(42, 39, 68, 0.88)',
  activePillBg: 'rgba(169, 156, 245, 0.20)',
  border: 'rgba(255, 255, 255, 0.14)',
  shadowColor: '#000000',
};

export const blackElegantGlass: GlassTokens = {
  barBg: 'rgba(18, 16, 30, 0.97)',
  cardBg: 'rgba(22, 20, 38, 0.88)',
  pillBg: 'rgba(255, 255, 255, 0.11)',
  activePillBg: 'rgba(122, 107, 242, 0.28)',
  border: 'rgba(255, 255, 255, 0.16)',
  shadowColor: '#000000',
};

export const glassmorphismGlass: GlassTokens = {
  barBg: 'rgba(250, 250, 255, 0.92)',
  cardBg: 'rgba(255, 255, 255, 0.78)',
  pillBg: 'rgba(255, 255, 255, 0.84)',
  activePillBg: 'rgba(99, 85, 232, 0.15)',
  border: 'rgba(255, 255, 255, 0.92)',
  shadowColor: '#2B226B',
};

/** Spacing scale (design uses 4 / 8 / 12 / 16 / 24 / 32 steps). */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  gutter: 16,
} as const;

/** Unified semantic corner radii across Textlio surfaces and controls. */
export const radius = {
  sm: 10,          // compact chips, badges
  md: 14,          // grouped rows, inline inputs
  button: 14,      // primary and secondary action buttons
  bubble: 18,      // message bubble corners
  bubbleTail: 6,   // the small "tail" corner on a bubble
  card: 18,        // grouped list cards
  input: 22,       // pill composer input
  circle: 999,     // round icon buttons / filter pills / avatars
} as const;

/** Cross-platform elevation levels pairing iOS shadows with Android elevation. */
export const elevation = {
  none: {
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  card: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
  },
} as const;

/** Inter is the design's typeface. Loaded globally via @expo-google-fonts/inter. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const typography = {
  display: {
    fontFamily: fonts.bold,
    fontSize: 28,
    lineHeight: 34,
    includeFontPadding: false,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    lineHeight: 24,
    includeFontPadding: false,
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 21,
    includeFontPadding: false,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15.5,
    lineHeight: 22,
    includeFontPadding: false,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
  },
  button: {
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
  },
} as const;

/** Minimum touch target used by the design's round buttons. */
export const TOUCH = 44;