// Hallmark-compliant theme tokens: warm paper canvas, crisp white surfaces,
// charcoal ink, and three functional signal colours (ok, warn, trip).
// No literal hex colours should appear outside this file.
export const color = {
  bg: '#F5F4F0',
  surface: '#FFFFFF',
  raised: '#ECEAE3',
  line: '#E2DFD7',
  text: '#141413',
  muted: '#66655F',
  accent: '#141413',
  onSignal: '#FFFFFF',

  // Functional signal tokens (only ever mean calm, close to limit, or tripped).
  ok: '#0F9D75',
  okSoft: '#E7F6F0',
  okInk: '#0A6E52',
  okBorder: '#B7E6D5',

  warn: '#C97A10',
  warnSoft: '#FDF3E1',
  warnInk: '#8C5308',
  warnBorder: '#F2D59B',

  trip: '#D63B3B',
  tripSoft: '#FDECEC',
  tripInk: '#9E2424',
  tripBorder: '#F4BCBC',

  // High-contrast dark surface reserved strictly for the full-screen Tilt Overlay.
  darkBg: '#111214',
  darkSurface: '#1A1C20',
  darkRaised: '#24272D',
  darkLine: '#2F333B',
  darkText: '#F5F4F0',
  darkMuted: '#9B9A94',
  darkWarnBg: '#2A2112',
  darkWarnBorder: '#6B4811',
  darkWarnInk: '#F3B44B',
  darkTripBg: '#2C1517',
  darkTripBorder: '#7A2326',
  darkTripInk: '#F47E7E',
  darkOkBg: '#102820',
  darkOkBorder: '#1A624B',
  darkOkInk: '#4CD4A9',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 22, xl: 36 } as const;
export const radius = { sm: 10, md: 14, lg: 20 } as const;

export const type = {
  hero: { fontSize: 52, fontWeight: '700' as const, letterSpacing: -1.8, fontVariant: ['tabular-nums' as const] },
  title: { fontSize: 27, fontWeight: '700' as const, letterSpacing: -0.6, lineHeight: 33 },
  subtitle: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 19 },
  number: { fontSize: 21, fontWeight: '700' as const, fontVariant: ['tabular-nums' as const] },
};

export const levelColor = { ok: color.ok, warn: color.warn, tripped: color.trip } as const;
