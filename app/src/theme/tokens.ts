// Palette: harbor navy surfaces with three signal colours that only ever mean
// "fine", "close" and "stop". Nothing else on screen uses them.
export const color = {
  bg: '#101A2B',
  surface: '#18263D',
  raised: '#213453',
  line: '#2E4366',
  text: '#EAF0F8',
  muted: '#93A4BE',
  ok: '#46D2B0',
  warn: '#F6B93B',
  trip: '#F0605D',
  accent: '#7AA2FF',
  onSignal: '#0B1422',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 } as const;
export const radius = { sm: 8, md: 14, lg: 22 } as const;

export const type = {
  hero: { fontSize: 64, fontWeight: '700' as const, letterSpacing: -2, fontVariant: ['tabular-nums' as const] },
  title: { fontSize: 26, fontWeight: '700' as const, letterSpacing: -0.5 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 18 },
  number: { fontSize: 22, fontWeight: '600' as const, fontVariant: ['tabular-nums' as const] },
};

export const levelColor = { ok: color.ok, warn: color.warn, tripped: color.trip } as const;
