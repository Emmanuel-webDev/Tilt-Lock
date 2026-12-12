import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { color, radius, space, type } from '../theme/tokens';

const COINGECKO_LOGO_COLOR = require('../../assets/images/coingecko-logo-color.png');
const COINGECKO_LOGO_WHITE = require('../../assets/images/coingecko-logo-white.png');
const COINGECKO_URL = 'https://www.coingecko.com?utm_source=tiltlock&utm_medium=referral';

export function Screen({
  children,
  scroll = true,
  dark = false,
  footer,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  dark?: boolean;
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
    <SafeAreaView style={[s.screen, { backgroundColor: bg }]}>
      <View style={{ flex: 1 }}>{body}</View>
      {footer}
    </SafeAreaView>
  );
}

/** Geometric TiltLock brand mark (padlock + circuit-breaker cut). */
export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <View style={[s.brandBox, { width: size, height: size, borderRadius: Math.round(size * 0.26) }]}>
      <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <Rect x="4" y="10" width="16" height="11" rx="3.5" fill={color.onSignal} />
        <Path
          d="M8 10V7.5C8 5.015 9.79 3 12 3C14.21 3 16 5.015 16 7.5V10"
          stroke={color.ok}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <Path d="M12.5 13L10.3 16H12.2L11.5 18.5L13.9 15.2H12L12.5 13Z" fill={color.text} />
      </Svg>
    </View>
  );
}

/** Sentence-case status tag (no decorative dots, no tracked caps). */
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

/** Functional live pulse shown ONLY while a scan, signing request, or active guard is running. */
export function LivePulse({ tone = color.ok, size = 8 }: { tone?: string; size?: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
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
  }, [pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.5, 0.14, 0] });

  return (
    <View style={{ width: size * 2.2, height: size * 2.2, alignItems: 'center', justifyContent: 'center' }}>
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
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone }} />
    </View>
  );
}

/** Shimmer card shown during live scanning/fetching (animates opacity only). */
export function ScanningCard({ label, sublabel, dark = false }: { label: string; sublabel?: string; dark?: boolean }) {
  const shimmer = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 0.9, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0.35, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const barBg = dark ? color.darkRaised : color.raised;
  return (
    <Card dark={dark}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LivePulse tone={color.ok} size={8} />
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

export const H1 = ({ children, style, dark }: { children: React.ReactNode; style?: StyleProp<TextStyle>; dark?: boolean }) => (
  <Text style={[type.title, { color: dark ? color.darkText : color.text }, style]}>{children}</Text>
);

export function BackHeader({ onPress, label = 'Back', dark = false }: { onPress: () => void; label?: string; dark?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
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

export type MainTab = 'Dashboard' | 'Trades' | 'Park' | 'Settings';

/** Persistent bottom navigation bar so Home is always one tap away. */
export function BottomNav({
  active,
  onSelect,
}: {
  active: MainTab;
  onSelect: (tab: MainTab) => void;
}) {
  const items: { key: MainTab; label: string; icon: (stroke: string) => React.ReactNode }[] = [
    {
      key: 'Dashboard',
      label: 'Home',
      icon: (stroke) => (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="M4 10.5L12 4L20 10.5V19.5C20 20.05 19.55 20.5 19 20.5H5C4.45 20.5 4 20.05 4 19.5V10.5Z" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <Path d="M9.5 20.5V14.5H14.5V20.5" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </Svg>
      ),
    },
    {
      key: 'Trades',
      label: 'Trades',
      icon: (stroke) => (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="M4 17L9.5 11.5L13.5 15.5L20 8" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M15.5 8H20V12.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ),
    },
    {
      key: 'Park',
      label: 'Park',
      icon: (stroke) => (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="M12 3L5 6V11.5C5 16.2 8 20 12 21.5C16 20 19 16.2 19 11.5V6L12 3Z" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </Svg>
      ),
    },
    {
      key: 'Settings',
      label: 'Settings',
      icon: (stroke) => (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="M4 7H14M18 7H20M4 17H8M12 17H20" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <Rect x="14" y="4.5" width="4" height="5" rx="2" stroke={stroke} strokeWidth="2" />
          <Rect x="8" y="14.5" width="4" height="5" rx="2" stroke={stroke} strokeWidth="2" />
        </Svg>
      ),
    },
  ];

  return (
    <View style={s.navBar}>
      {items.map((item) => {
        const isActive = item.key === active;
        const tint = isActive ? color.text : color.muted;
        return (
          <Pressable
            key={item.key}
            onPress={() => { if (!isActive) onSelect(item.key); }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={item.label}
            style={({ pressed }) => [s.navItem, { opacity: pressed ? 0.7 : 1 }]}
          >
            {item.icon(tint)}
            <Text style={[s.navLabel, { color: tint, fontWeight: isActive ? '700' : '500' }]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export const P = ({ children, style, dark }: { children: React.ReactNode; style?: StyleProp<TextStyle>; dark?: boolean }) => (
  <Text style={[type.body, { color: dark ? color.darkMuted : color.muted }, style]}>{children}</Text>
);
export const Small = ({
  children,
  style,
  dark,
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
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger' | 'brand';
  dark?: boolean;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}
export function Button({ label, onPress, kind = 'primary', dark = false, disabled, loading, style }: BtnProps) {
  const bg = {
    primary: dark ? color.darkText : color.accent,
    brand: color.ok,
    danger: color.trip,
    secondary: dark ? color.darkRaised : color.surface,
    quiet: 'transparent',
  }[kind];
  const fg = {
    primary: dark ? color.darkBg : color.onSignal,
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
      accessibilityLabel={label}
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

export function Card({ children, style, dark = false }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; dark?: boolean }) {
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
    <View style={s.stat}>
      <Text style={[type.number, { color: tint ?? color.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Small numberOfLines={1}>{label}</Small>
    </View>
  );
}

export function Banner({ text, tone = 'warn', dark = false }: { text: string; tone?: 'warn' | 'trip' | 'ok'; dark?: boolean }) {
  const map = {
    warn: { bg: dark ? color.darkWarnBg : color.warnSoft, border: dark ? color.darkWarnBorder : color.warnBorder, fg: dark ? color.darkWarnInk : color.warnInk },
    trip: { bg: dark ? color.darkTripBg : color.tripSoft, border: dark ? color.darkTripBorder : color.tripBorder, fg: dark ? color.darkTripInk : color.tripInk },
    ok: { bg: dark ? color.darkOkBg : color.okSoft, border: dark ? color.darkOkBorder : color.okBorder, fg: dark ? color.darkOkInk : color.okInk },
  }[tone];
  return (
    <View style={[s.banner, { backgroundColor: map.bg, borderColor: map.border }]} accessibilityRole="alert">
      <Text style={[type.small, { color: map.fg, fontWeight: '500' }]}>{text}</Text>
    </View>
  );
}

/** Official CoinGecko attribution (required wording, unmodified official logotype, hyperlink). */
export function CoinGeckoBadge({ dark = false }: { dark?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [s.badge, { opacity: pressed ? 0.72 : 1 }]}
      onPress={() => void Linking.openURL(COINGECKO_URL)}
      accessibilityRole="link"
      accessibilityLabel="Data powered by CoinGecko"
    >
      <Small dark={dark}>Data powered by</Small>
      <Image
        source={dark ? COINGECKO_LOGO_WHITE : COINGECKO_LOGO_COLOR}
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
  brandBox: {
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  tagText: { fontSize: 13, fontWeight: '600' },
  btn: {
    minHeight: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  btnText: { fontSize: 16, fontWeight: '600' },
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
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
  },
  badgeLogo: { width: 79, height: 22 },
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  backText: { fontSize: 14, fontWeight: '600' },
  navBar: {
    flexDirection: 'row',
    backgroundColor: color.surface,
    borderTopWidth: 1,
    borderTopColor: color.line,
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: space.sm,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  navLabel: { fontSize: 12 },
});
