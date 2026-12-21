/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/** SafeVoice brand colours, copied from the Stitch design (tailwind config). */
export const Brand = {
  primary: '#C62828',
  primaryHover: '#B91D20',
  primarySoft: '#FFDAD6',
  surfaceTint: '#FDECEC',
  surfaceSubtle: '#F3F0EF',
  text: '#1F1F1F',
  textMuted: '#6B6B6B',
  outline: '#C8C6C5',
  border: '#E5E2E1',
  error: '#BA1A1A',
  white: '#FFFFFF',
} as const;

/** Corner roundness from the Stitch design. */
export const Radius = {
  sm: 8,
  field: 16,
  button: 16,
  lg: 24,
  hero: 32,
} as const;

/**
 * Font names as loaded in src/app/_layout.tsx.
 * On Android, a custom font must be picked by its exact weight name,
 * so we never combine these with `fontWeight`.
 */
export const AppFonts = {
  headingSemiBold: 'PlusJakartaSans_600SemiBold',
  headingBold: 'PlusJakartaSans_700Bold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
} as const;

/** Text styles from the Stitch design (same names as its fontSize tokens). */
export const Type = {
  displayMobile: { fontFamily: AppFonts.headingBold, fontSize: 28, lineHeight: 35, letterSpacing: -0.35 },
  headlineLg: { fontFamily: AppFonts.headingBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.25 },
  headlineMd: { fontFamily: AppFonts.headingBold, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  titleLg: { fontFamily: AppFonts.headingBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.1 },
  titleMd: { fontFamily: AppFonts.headingSemiBold, fontSize: 16, lineHeight: 22 },
  bodyLg: { fontFamily: AppFonts.body, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: AppFonts.body, fontSize: 15, lineHeight: 22 },
  bodySm: { fontFamily: AppFonts.body, fontSize: 12, lineHeight: 18, letterSpacing: 0.1 },
  labelLg: { fontFamily: AppFonts.headingSemiBold, fontSize: 16, lineHeight: 20, letterSpacing: 0.1 },
  labelMd: { fontFamily: AppFonts.headingSemiBold, fontSize: 14, lineHeight: 18, letterSpacing: 0.1 },
  labelSm: { fontFamily: AppFonts.headingSemiBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
} as const;

/** The soft shadow Stitch puts under fields and buttons: 0 2px 8px rgba(31,31,31,0.04). */
export const Shadow = {
  soft: {
    shadowColor: '#1F1F1F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
} as const;
