import React from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, radius, space, type } from '../theme/tokens';

const COINGECKO_LOGO = require('../../assets/images/coingecko-logo-white.png');
const COINGECKO_URL = 'https://www.coingecko.com?utm_source=tiltlock&utm_medium=referral';

export function Screen({ children, scroll = true, style }: { children: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle> }) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={[s.content, style]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  ) : (
    <View style={[s.content, { flex: 1 }, style]}>{children}</View>
  );
  return <SafeAreaView style={s.screen}>{body}</SafeAreaView>;
}

export const H1 = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[type.title, { color: color.text }, style]}>{children}</Text>;
export const P = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[type.body, { color: color.muted }, style]}>{children}</Text>;
export const Small = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[type.small, { color: color.muted }, style]}>{children}</Text>;

interface BtnProps {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
  disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>;
}
export function Button({ label, onPress, kind = 'primary', disabled, loading, style }: BtnProps) {
  const bg = { primary: color.accent, danger: color.trip, secondary: color.raised, quiet: 'transparent' }[kind];
  const fg = kind === 'primary' || kind === 'danger' ? color.onSignal : color.text;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Stat({ label, value, tint }: { label: string; value: string; tint?: string }) {
  return (
    <View style={s.stat}>
      <Text style={[type.number, { color: tint ?? color.text }]}>{value}</Text>
      <Small>{label}</Small>
    </View>
  );
}

export function Banner({ text, tone = 'warn' }: { text: string; tone?: 'warn' | 'trip' }) {
  const c = tone === 'warn' ? color.warn : color.trip;
  return (
    <View style={[s.banner, { borderColor: c }]} accessibilityRole="alert">
      <Text style={[type.small, { color: c }]}>{text}</Text>
    </View>
  );
}

/** Official CoinGecko attribution (required wording, unmodified white logotype, hyperlink). */
export function CoinGeckoBadge() {
  return (
    <Pressable
      style={({ pressed }) => [s.badge, { opacity: pressed ? 0.75 : 1 }]}
      onPress={() => void Linking.openURL(COINGECKO_URL)}
      accessibilityRole="link"
      accessibilityLabel="Data powered by CoinGecko"
    >
      <Small>Data powered by</Small>
      <Image source={COINGECKO_LOGO} style={s.badgeLogo} resizeMode="contain" accessibilityIgnoresInvertColors />
    </Pressable>
  );
}

export const usd = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: n !== 0 && Math.abs(n) < 10 ? 2 : 0 })}`;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl },
  btn: { minHeight: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  btnText: { fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.md, gap: space.sm, borderWidth: 1, borderColor: color.line },
  stat: { flex: 1, gap: 2 },
  banner: { borderWidth: 1, borderRadius: radius.sm, padding: space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingVertical: space.sm, paddingHorizontal: space.sm },
  badgeLogo: { width: 79, height: 22 },
});
