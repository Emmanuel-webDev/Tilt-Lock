import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color, levelColor, type } from '../theme/tokens';
import type { TiltLevel } from '../core/types';

const SIZE = 280;
const STROKE = 22;
const R = (SIZE - STROKE) / 2;
const CX = SIZE / 2;
const CY = SIZE / 2;

function arc(from: number, to: number): string {
  const p = (deg: number) => {
    const rad = (Math.PI / 180) * deg;
    return `${CX + R * Math.cos(rad)} ${CY + R * Math.sin(rad)}`;
  };
  return `M ${p(from)} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`;
}

/** Half-circle gauge: how close you are to your tightest limit. The warn tick sits at 70%. */
export function TiltDial({ pressure, level }: { pressure: number; level: TiltLevel }) {
  const clamped = Math.max(0, Math.min(1, pressure));
  const end = 180 + 180 * Math.max(clamped, 0.001);
  const tint = levelColor[level];
  const warnAngle = 180 + 180 * 0.7;
  const tick = (deg: number, len: number) => {
    const rad = (Math.PI / 180) * deg;
    const inner = R - STROKE / 2 - 2;
    return `M ${CX + inner * Math.cos(rad)} ${CY + inner * Math.sin(rad)} L ${CX + (inner - len) * Math.cos(rad)} ${CY + (inner - len) * Math.sin(rad)}`;
  };
  return (
    <View style={s.wrap} accessible accessibilityLabel={`${Math.round(pressure * 100)} percent of your tightest limit`}>
      <Svg width={SIZE} height={SIZE / 2 + STROKE}>
        <Path d={arc(180, 360)} stroke={color.raised} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
        <Path d={arc(180, end)} stroke={tint} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
        <Path d={tick(warnAngle, 10)} stroke={color.warn} strokeWidth={2} />
      </Svg>
      <View style={s.center}>
        <Text style={[type.hero, { color: tint }]}>{Math.round(pressure * 100)}%</Text>
        <Text style={[type.small, { color: color.muted }]}>of your tightest limit</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', height: SIZE / 2 + STROKE + 56 },
  center: { position: 'absolute', top: SIZE / 2 - 56, alignItems: 'center' },
});
