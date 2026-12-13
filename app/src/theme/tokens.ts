// Calm night theme tokens for TiltLock.
// Semantic signal colours (ok, warn, trip) are strictly functional — never decorative.
// No literal hex colours should appear outside this file.
export const color = {
  bg: '#0D1424',
  surface: '#151F36',
  raised: '#1E2B47',
  line: '#2A3A5C',
  moon: '#E8E6F5',
  glow: '#8E9BFF',
  spark: '#F6B93B',

  text: '#E8E6F5',
  muted: '#A6B1CE',
  accent: '#E8E6F5',
  onAccent: '#0D1424',
  onSignal: '#FFFFFF',

  // Functional signal tokens (only ever mean calm, close to limit, or tripped).
  ok: '#0F9D75',
  okSoft: '#102824',
  okInk: '#5CE0B8',
  okBorder: '#1E5B4C',

  warn: '#C97A10',
  warnSoft: '#292114',
  warnInk: '#F6C46A',
  warnBorder: '#6B4C1A',

  trip: '#D63B3B',
  tripSoft: '#2C161D',
  tripInk: '#F89696',
  tripBorder: '#7A2934',

  // Aliases kept for dark-mode component props (unified with the night canvas).
  darkBg: '#0D1424',
  darkSurface: '#151F36',
  darkRaised: '#1E2B47',
  darkLine: '#2A3A5C',
  darkText: '#E8E6F5',
  darkMuted: '#A6B1CE',
  darkWarnBg: '#292114',
  darkWarnBorder: '#6B4C1A',
  darkWarnInk: '#F6C46A',
  darkTripBg: '#2C161D',
  darkTripBorder: '#7A2934',
  darkTripInk: '#F89696',
  darkOkBg: '#102824',
  darkOkBorder: '#1E5B4C',
  darkOkInk: '#5CE0B8',
} as const;

/** Low-opacity ambient glow tints for the Overlay vertical gradient by local day phase. */
export const phaseGlow = {
  earlyMorning: '#F4B79A',
  midday: '#8DB8FF',
  evening: '#B79CFF',
  night: '#7F8CFF',
  lateNight: '#7F8CFF',
} as const;

export const font = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 22, xl: 36 } as const;
export const radius = { sm: 12, md: 16, lg: 22 } as const;

// Big numeric displays omit Manrope and use the system font with tabular-nums
// so digits align reliably across Android OEMs.
export const type = {
  hero: { fontSize: 52, fontWeight: '700' as const, letterSpacing: -1.6, fontVariant: ['tabular-nums' as const] },
  title: { fontFamily: font.display, fontSize: 28, letterSpacing: -0.4, lineHeight: 35 },
  subtitle: { fontFamily: font.semibold, fontSize: 17, letterSpacing: -0.1, lineHeight: 23 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  number: { fontSize: 21, fontWeight: '700' as const, fontVariant: ['tabular-nums' as const] },
};

export const levelColor = { ok: color.ok, warn: color.warn, tripped: color.trip } as const;
