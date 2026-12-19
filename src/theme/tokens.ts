/**
 * Textlio design tokens (2026 redesign).
 *
 * Neutral ground, ink chrome, one iris accent for actions and a lime "spark"
 * for AI, live and new moments. Every component reads from here so colors,
 * spacing and radius never drift from the design canvas.
 */

export interface ThemeColors {
  background: string;   // screen background (ground)
  surface: string;      // cards, header, composer
  surfaceStrong: string;// pinned banner / selected tint / pressed rows
  text: string;         // primary text
  muted: string;        // secondary text, placeholders, inactive icons
  accent: string;       // iris (buttons, outgoing bubbles, badges)
  accentText: string;   // WCAG AA accent for TEXT
  accentSoft: string;   // soft accent fills (round call buttons, tinted chips)
  accentTint5: string;  // subtle accent tint for surfaces
  accentBorder5: string;// subtle tinted border for secondary controls
  onAccent: string;     // text/icons on top of accent
  bubbleIn: string;     // incoming message bubble
  line: string;         // hairline dividers / borders
  danger: string;       // errors, "Not sent", Log out
  online: string;       // green online indicator dot
  onlineText: string;   // WCAG AA green for "Online" text labels
  ink: string;          // strongest fill: primary icon buttons, active chips
  onInk: string;        // text/icons on ink
  spark: string;        // lime highlight: AI, live, new
  onSpark: string;      // text/icons on spark
  tabBar: string;       // floating tab bar background
  tabActiveBg: string;  // active tab pill
  tabActiveFg: string;  // active tab icon + label
  tabInactive: string;  // inactive tab icons
}

const LIME = '#D7F25A';

export const lightColors: ThemeColors = {
  background: '#F3F3F6',
  surface: '#FFFFFF',
  surfaceStrong: '#ECEAFE',
  text: '#111116',
  muted: '#6B6B76',
  accent: '#5B4EF5',
  accentText: '#4A3DE0',
  accentSoft: '#ECEAFE',
  accentTint5: 'rgba(91, 78, 245, 0.06)',
  accentBorder5: 'rgba(91, 78, 245, 0.14)',
  onAccent: '#FFFFFF',
  bubbleIn: '#FFFFFF',
  line: '#E7E7EC',
  danger: '#C9303A',
  online: '#21A366',
  onlineText: '#157A49',
  ink: '#111116',
  onInk: '#FFFFFF',
  spark: LIME,
  onSpark: '#111116',
  tabBar: '#111116',
  tabActiveBg: '#FFFFFF',
  tabActiveFg: '#111116',
  tabInactive: '#A0A0AC',
};

export const darkColors: ThemeColors = {
  background: '#0C0C10',
  surface: '#18181F',
  surfaceStrong: '#24213F',
  text: '#F4F4F8',
  muted: '#9C9CA8',
  accent: '#6E63FF',
  accentText: '#A39CFF',
  accentSoft: '#24213F',
  accentTint5: 'rgba(163, 156, 255, 0.08)',
  accentBorder5: 'rgba(163, 156, 255, 0.18)',
  onAccent: '#FFFFFF',
  bubbleIn: '#1E1E27',
  line: '#26262F',
  danger: '#FF6B73',
  online: '#4CC98B',
  onlineText: '#4CC98B',
  ink: '#F4F4F8',
  onInk: '#0C0C10',
  spark: LIME,
  onSpark: '#111116',
  tabBar: '#1E1E27',
  tabActiveBg: LIME,
  tabActiveFg: '#111116',
  tabInactive: '#8E8E9A',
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
  ink: '#18181B',
  onInk: '#FFFFFF',
  spark: LIME,
  onSpark: '#111116',
  tabBar: '#18181B',
  tabActiveBg: '#FFFFFF',
  tabActiveFg: '#18181B',
  tabInactive: '#9A9AA3',
};

export const blackElegantColors: ThemeColors = {
  background: '#000000',
  surface: '#111114',
  surfaceStrong: '#1C1C1F',
  text: '#F5F5F7',
  muted: '#9A9AA2',
  accent: '#F5F5F7',
  accentText: LIME,
  accentSoft: '#1C1C1F',
  accentTint5: 'rgba(215, 242, 90, 0.06)',
  accentBorder5: 'rgba(255, 255, 255, 0.14)',
  onAccent: '#000000',
  bubbleIn: '#1A1A1D',
  line: '#232327',
  danger: '#FF7A88',
  online: '#34D399',
  onlineText: '#34D399',
  ink: '#F5F5F7',
  onInk: '#000000',
  spark: LIME,
  onSpark: '#111116',
  tabBar: '#1C1C1F',
  tabActiveBg: LIME,
  tabActiveFg: '#111116',
  tabInactive: '#8E8E96',
};

export const glassmorphismColors: ThemeColors = {
  background: '#E4E1FF',
  surface: '#FBFAFF',
  surfaceStrong: '#ECEAFE',
  text: '#1E1A4D',
  muted: '#5A5688',
  accent: '#5B4EF5',
  accentText: '#4134C9',
  accentSoft: '#ECEAFE',
  accentTint5: 'rgba(91, 78, 245, 0.06)',
  accentBorder5: 'rgba(91, 78, 245, 0.15)',
  onAccent: '#FFFFFF',
  bubbleIn: 'rgba(255, 255, 255, 0.86)',
  line: 'rgba(91, 78, 245, 0.16)',
  danger: '#C81E1E',
  online: '#22C55E',
  onlineText: '#15803D',
  ink: '#1E1A4D',
  onInk: '#FFFFFF',
  spark: LIME,
  onSpark: '#111116',
  tabBar: '#1E1A4D',
  tabActiveBg: '#FFFFFF',
  tabActiveFg: '#1E1A4D',
  tabInactive: '#A9A5D6',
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
  barBg: 'rgba(243, 243, 246, 0.96)',
  cardBg: '#FFFFFF',
  pillBg: '#FFFFFF',
  activePillBg: '#111116',
  border: '#E7E7EC',
  shadowColor: '#111116',
};

export const whiteGlass: GlassTokens = {
  barBg: 'rgba(247, 247, 249, 0.96)',
  cardBg: '#FFFFFF',
  pillBg: '#FFFFFF',
  activePillBg: '#18181B',
  border: 'rgba(17, 17, 20, 0.10)',
  shadowColor: '#000000',
};

export const darkGlass: GlassTokens = {
  barBg: 'rgba(12, 12, 16, 0.96)',
  cardBg: '#18181F',
  pillBg: '#18181F',
  activePillBg: '#F4F4F8',
  border: 'rgba(255, 255, 255, 0.08)',
  shadowColor: '#000000',
};

export const blackElegantGlass: GlassTokens = {
  barBg: 'rgba(0, 0, 0, 0.96)',
  cardBg: '#111114',
  pillBg: '#111114',
  activePillBg: '#F5F5F7',
  border: 'rgba(255, 255, 255, 0.10)',
  shadowColor: '#000000',
};

export const glassmorphismGlass: GlassTokens = {
  barBg: 'rgba(228, 225, 255, 0.92)',
  cardBg: 'rgba(255, 255, 255, 0.72)',
  pillBg: 'rgba(255, 255, 255, 0.80)',
  activePillBg: '#1E1A4D',
  border: 'rgba(255, 255, 255, 0.92)',
  shadowColor: '#2B226B',
};

/** Spacing scale (4 / 8 / 12 / 16 / 20 / 24 / 32). */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  gutter: 20,
} as const;

/** Corner radii. Cards are soft, bubbles have one tight "tail" corner. */
export const radius = {
  sm: 12,          // compact chips, badges
  md: 16,          // grouped rows, inline inputs, search field
  button: 999,     // primary and secondary action buttons are pills
  bubble: 22,      // message bubble corners
  bubbleTail: 6,   // the small "tail" corner on a bubble
  card: 24,        // grouped list cards
  input: 27,       // pill composer input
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
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  floating: {
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
} as const;

/** Inter for UI text, Space Grotesk for display headings. Loaded in the root layout. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  display: 'SpaceGrotesk_700Bold',
  displaySemibold: 'SpaceGrotesk_600SemiBold',
} as const;

export const typography = {
  display: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  title: {
    fontFamily: fonts.displaySemibold,
    fontSize: 20,
    lineHeight: 26,
    includeFontPadding: false,
  },
  subtitle: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 21,
    includeFontPadding: false,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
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
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
  },
} as const;

/** Minimum touch target used by round buttons. */
export const TOUCH = 44;

/** Height of the floating tab bar plus its gap above the home indicator (excluding inset). */
export const TAB_BAR_HEIGHT = 66;
export const TAB_BAR_GAP = 12;
