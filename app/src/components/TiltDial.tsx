import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color, levelColor, type } from '../theme/tokens';
import type { TiltLevel } from '../core/types';

/** Responsive half-circle gauge: how close you are to your tightest limit. Warn tick sits at 70%. */
export function TiltDial({ pressure, level }: { pressure: number; level: TiltLevel }) {
  const { width } = useWindowDimensions();
  const size = Math.max(210, Math.min(264, width - 96));
  const stroke = Math.round(size * 0.082);
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;

  const arc = (from: number, to: number): string => {
    const p = (deg: number) => {
      const rad = (Math.PI / 180) * deg;
      return `${cx + r * Math.cos(rad)} ${cy + r * Math.sin(rad)}`;
    };
    return `M ${p(from)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`;
  };

  const tick = (deg: number, len: number) => {
    const rad = (Math.PI / 180) * deg;
    const inner = r - stroke / 2 - 4;
    return `M ${cx + inner * Math.cos(rad)} ${cy + inner * Math.sin(rad)} L ${cx + (inner - len) * Math.cos(rad)} ${cy + (inner - len) * Math.sin(rad)}`;
  };

  const clamped = Math.max(0, Math.min(1, pressure));
  const end = 180 + 180 * Math.max(clamped, 0.005);
  const tint = levelColor[level];
  const warnAngle = 180 + 180 * 0.7;

  return (
    <View
      style={[s.wrap, { height: size / 2 + stroke + 36 }]}
      accessible
      accessibilityLabel={`${Math.round(pressure * 100)} percent of your tightest limit`}
    >
      <Svg width={size} height={size / 2 + stroke}>
        <Path d={arc(180, 360)} stroke={color.raised} strokeWidth={stroke} strokeLinecap="round" fill="none" />
        <Path d={arc(180, end)} stroke={tint} strokeWidth={stroke} strokeLinecap="round" fill="none" />
        <Path d={tick(warnAngle, 10)} stroke={color.warn} strokeWidth={2.5} strokeLinecap="round" />
      </Svg>
      <View style={[s.center, { top: size / 2 - 44 }]}>
        <Text style={[type.hero, { color: color.text }]}>{Math.round(pressure * 100)}%</Text>
        <Text style={[type.small, { color: color.muted }]}>of your tightest limit</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'flex-start' },
  center: { position: 'absolute', alignItems: 'center' },
});
