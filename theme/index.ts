/**
 * Design tokens for the app. Screens and components read colours, spacing,
 * radii, type and shadows from here; nothing else should hardcode them.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  // Brand: the blue and orange of the Pristine logo, on a deep navy.
  brand: '#1D5FD0',
  brandPressed: '#174FB3',
  brandSoft: '#EAF1FE',
  brandBorder: '#C9DBFA',
  accent: '#F5A524',
  accentDeep: '#F08C1A',
  accentSoft: '#FEF4E2',

  // The header band at the top of every screen: navy running into brand blue.
  navy: '#0B1F4D',
  navyMid: '#123B8F',
  navyEnd: '#1E5AC8',

  // Neutrals
  bg: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F4F9',
  border: '#E3E8F0',
  borderStrong: '#CBD3E0',
  text: '#0F1B33',
  textSecondary: '#44516A',
  textMuted: '#66738C',
  textDisabled: '#9AA5B8',
  onDark: '#FFFFFF',
  onDarkMuted: '#C8D4EE',

  // The dark surface used for the running-shift card.
  night: '#0B1F4D',
  nightRaised: '#16306B',
  nightBorder: '#22408A',

  // Meaning
  success: '#067647',
  successPressed: '#05603A',
  successSoft: '#E7F8EE',
  successBorder: '#ABEFC6',
  successBright: '#32D583',
  danger: '#D92D20',
  dangerPressed: '#B42318',
  dangerText: '#C4261D',
  dangerSoft: '#FDECEC',
  dangerBorder: '#F9CFCB',
  warning: '#DC6803',
  warningText: '#9A4A06',
  warningSoft: '#FFF6DF',
  warningBorder: '#FBE2A4',
  violet: '#6D45C8',
  violetSoft: '#F0EAFD',

  overlay: 'rgba(11, 31, 77, 0.55)',
} as const;

/** The header band's gradient, as a style value. */
export const headerGradient = `linear-gradient(135deg, ${colors.navy} 0%, ${colors.navyMid} 58%, ${colors.navyEnd} 100%)`;

export type ColorName = keyof typeof colors;

/** 4-point spacing scale. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 28,
  pill: 999,
} as const;

/** Smallest comfortable touch target. */
export const TOUCH = 48;

export const type = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 19, lineHeight: 25, fontWeight: '700', letterSpacing: -0.2 },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  callout: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  calloutStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase' },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

export const shadow = {
  card: Platform.select<ViewStyle>({
    ios: { shadowColor: '#0B1F4D', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 5 } },
    default: { elevation: 2 },
  })!,
  raised: Platform.select<ViewStyle>({
    ios: { shadowColor: '#0B1F4D', shadowOpacity: 0.2, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } },
    default: { elevation: 8 },
  })!,
} as const;

/** Side padding of every screen. */
export const GUTTER = space.xl;
