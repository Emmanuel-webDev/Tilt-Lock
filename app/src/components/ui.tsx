import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Edge } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { color, font, radius, space, type } from '../theme/tokens';

const COINGECKO_LOGO_WHITE = require('../../assets/images/coingecko-logo-white.png');
const COINGECKO_URL = 'https://www.coingecko.com?utm_source=tiltlock&utm_medium=referral';

export function Screen({
  children,
  scroll = true,
  dark = true,
  edges,
  footer,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  dark?: boolean;
  edges?: Edge[];
  footer?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = dark ? color.darkBg : color.bg;
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[s.content, style]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[s.content, { flex: 1 }, style]}>{children}</View>
  );
  return (
    <SafeAreaView style={[s.screen, { backgroundColor: bg }]} edges={edges}>
      <View style={{ flex: 1 }}>{body}</View>
      {footer ? <View style={s.footerDock}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/** Crescent moon + amber warning-tick dot brand mark (mirrors assets/brand/logo.svg). */
export function BrandMark({ size = 38 }: { size?: number }) {
  const maskId = `tiltlock-moon-${size}`;
  return (
    <View
      style={[s.brandBox, { width: size, height: size, borderRadius: Math.round(size * 0.24) }]}
      accessible
      accessibilityLabel="TiltLock crescent moon logo"
    >
      <Svg width={size} height={size} viewBox="0 0 1024 1024">
        <Defs>
          <Mask id={maskId}>
            <Rect width="1024" height="1024" fill="#ffffff" />
            <Circle cx="598" cy="434" r="236" fill="#000000" />
          </Mask>
        </Defs>
        <Rect width="1024" height="1024" rx="224" fill={color.bg} />
        <Circle cx="486" cy="536" r="286" fill={color.moon} mask={`url(#${maskId})`} />
        <Circle cx="696" cy="328" r="42" fill={color.spark} />
      </Svg>
    </View>
  );
}

/** Sentence-case status tag (semantic tones only). */
export function Tag({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'ok' | 'warn' | 'trip' | 'dark';
}) {
  const palette = {
    neutral: { bg: color.raised, fg: color.muted, border: color.line },
    ok: { bg: color.okSoft, fg: color.okInk, border: color.okBorder },
    warn: { bg: color.warnSoft, fg: color.warnInk, border: color.warnBorder },
    trip: { bg: color.tripSoft, fg: color.tripInk, border: color.tripBorder },
    dark: { bg: color.darkRaised, fg: color.darkText, border: color.darkLine },
  }[tone];
  return (
    <View style={[s.tag, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[s.tagText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

/** Functional live pulse shown ONLY while a scan, signing request, or active guard is running. Honours Reduce Motion. */
export function LivePulse({ tone = color.ok, size = 8 }: { tone?: string; size?: number }) {
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.5, 0.14, 0] });

  return (
    <View style={{ width: size * 2.2, height: size * 2.2, alignItems: 'center', justifyContent: 'center' }}>
      {!reduceMotion && (
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: tone,
            transform: [{ scale: ringScale }],
            opacity: ringOpacity,
          }}
        />
      )}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone }} />
    </View>
  );
}

/** Shimmer card shown during live scanning/fetching (static when Reduce Motion is on). */
export function ScanningCard({ label, sublabel, dark = true }: { label: string; sublabel?: string; dark?: boolean }) {
  const reduceMotion = useReduceMotion();
  const shimmer = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reduceMotion) {
      shimmer.setValue(0.6);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 0.9, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0.35, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer, reduceMotion]);

  const barBg = dark ? color.darkRaised : color.raised;
  return (
    <Card dark={dark}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LivePulse tone={color.glow} size={8} />
        <View style={{ flex: 1 }}>
          <Text style={[type.subtitle, { color: dark ? color.darkText : color.text }]}>{label}</Text>
          {sublabel ? <Small dark={dark}>{sublabel}</Small> : null}
        </View>
      </View>
      <Animated.View style={{ height: 11, borderRadius: 6, backgroundColor: barBg, width: '86%', opacity: shimmer }} />
      <Animated.View style={{ height: 11, borderRadius: 6, backgroundColor: barBg, width: '62%', opacity: shimmer }} />
    </Card>
  );
}

export const H1 = ({ children, style, dark = true }: { children: React.ReactNode; style?: StyleProp<TextStyle>; dark?: boolean }) => (
  <Text accessibilityRole="header" style={[type.title, { color: dark ? color.darkText : color.text }, style]}>
    {children}
  </Text>
);

export function BackHeader({ onPress, label = 'Back', dark = true }: { onPress: () => void; label?: string; dark?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Go back to ${label}`}
      style={({ pressed }) => [
        s.backBtn,
        {
          backgroundColor: dark ? color.darkRaised : color.surface,
          borderColor: dark ? color.darkLine : color.line,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <Text style={[s.backText, { color: dark ? color.darkText : color.text }]}>← {label}</Text>
    </Pressable>
  );
}

export const P = ({ children, style, dark = true }: { children: React.ReactNode; style?: StyleProp<TextStyle>; dark?: boolean }) => (
  <Text style={[type.body, { color: dark ? color.darkMuted : color.muted }, style]}>{children}</Text>
);

export const Small = ({
  children,
  style,
  dark = true,
  numberOfLines,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  dark?: boolean;
  numberOfLines?: number;
}) => (
  <Text style={[type.small, { color: dark ? color.darkMuted : color.muted }, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);

interface BtnProps {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger' | 'brand';
  dark?: boolean;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  accessibilityLabel,
  onPress,
  kind = 'primary',
  dark = true,
  disabled,
  loading,
  style,
}: BtnProps) {
  const bg = {
    primary: color.moon,
    brand: color.ok,
    danger: color.trip,
    secondary: dark ? color.darkRaised : color.raised,
    quiet: 'transparent',
  }[kind];
  const fg = {
    primary: color.onAccent,
    brand: color.onSignal,
    danger: color.onSignal,
    secondary: dark ? color.darkText : color.text,
    quiet: dark ? color.darkMuted : color.muted,
  }[kind];
  const border =
    kind === 'secondary'
      ? { borderWidth: 1, borderColor: dark ? color.darkLine : color.line }
      : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        border,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.84 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Card({ children, style, dark = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; dark?: boolean }) {
  return (
    <View
      style={[
        s.card,
        dark ? { backgroundColor: color.darkSurface, borderColor: color.darkLine } : undefined,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Stat({ label, value, tint }: { label: string; value: string; tint?: string }) {
  return (
    <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[type.number, { color: tint ?? color.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Small numberOfLines={1}>{label}</Small>
    </View>
  );
}

export function Banner({ text, tone = 'warn', dark = true }: { text: string; tone?: 'warn' | 'trip' | 'ok'; dark?: boolean }) {
  const map = {
    warn: { bg: dark ? color.darkWarnBg : color.warnSoft, border: dark ? color.darkWarnBorder : color.warnBorder, fg: dark ? color.darkWarnInk : color.warnInk },
    trip: { bg: dark ? color.darkTripBg : color.tripSoft, border: dark ? color.darkTripBorder : color.tripBorder, fg: dark ? color.darkTripInk : color.tripInk },
    ok: { bg: dark ? color.darkOkBg : color.okSoft, border: dark ? color.darkOkBorder : color.okBorder, fg: dark ? color.darkOkInk : color.okInk },
  }[tone];
  return (
    <View style={[s.banner, { backgroundColor: map.bg, borderColor: map.border }]} accessibilityRole="alert">
      <Text style={[type.small, { color: map.fg, fontFamily: font.medium }]}>{text}</Text>
    </View>
  );
}

/** Official CoinGecko attribution (required wording, unmodified official logotype, hyperlink). */
export function CoinGeckoBadge({ dark = true }: { dark?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [s.badge, { opacity: pressed ? 0.72 : 1 }]}
      onPress={() => void Linking.openURL(COINGECKO_URL)}
      accessibilityRole="link"
      accessibilityLabel="Data powered by CoinGecko"
    >
      <Small dark={dark}>Data powered by</Small>
      <Image
        source={COINGECKO_LOGO_WHITE}
        style={s.badgeLogo}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </Pressable>
  );
}

export const usd = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: n !== 0 && Math.abs(n) < 10 ? 2 : 0 })}`;

const s = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xl,
    gap: space.md,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  footerDock: {
    borderTopWidth: 1,
    borderTopColor: color.line,
    backgroundColor: color.bg,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  brandBox: {
    backgroundColor: color.raised,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: {
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  tagText: { fontFamily: font.semibold, fontSize: 13 },
  btn: {
    minHeight: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  btnText: { fontFamily: font.semibold, fontSize: 16 },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: color.line,
  },
  stat: {
    flex: 1,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 3,
    borderWidth: 1,
    borderColor: color.line,
  },
  banner: { borderWidth: 1, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    minHeight: 48,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
  },
  badgeLogo: { width: 79, height: 22 },
  backBtn: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  backText: { fontFamily: font.semibold, fontSize: 14 },
});
