import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard } from '../../modules/tilt-guard';
import { Banner, Button, CoinGeckoBadge, LivePulse, Small, usd } from '../components/ui';
import { OVERRIDE_GRACE_MS, OVERRIDE_PHRASE, OVERRIDE_WAIT_SECONDS } from '../config';
import { formatCountdown, getOverlayCopy } from '../core/copy';
import type { DayPhase, OverlayRule } from '../core/copy';
import { hapticSuccess } from '../core/haptics';
import { sampleBannerText } from '../core/sampleState';
import { nextMorning } from '../core/time';
import { useNow } from '../hooks/useNow';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTilt } from '../hooks/useTilt';
import type { RootStackParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { useStore } from '../state/store';
import { color, radius, space, type } from '../theme/tokens';

const NAVY_BG = '#0D1424';
const NIGHT_SURFACE = '#151F36';
const NIGHT_RAISED = '#1E2B47';
const NIGHT_LINE = '#2A3A5C';
const MOON_INK = '#E8E6F5';
const SOFT_MUTED = '#B2BAD4';

const PHASE_GLOW: Record<DayPhase, string> = {
  earlyMorning: '#F4B79A',
  midday: '#8DB8FF',
  evening: '#B79CFF',
  night: '#7F8CFF',
  lateNight: '#7F8CFF',
};

function BreathingOrb({ tint, reduceMotion }: { tint: string; reduceMotion: boolean }) {
  const breath = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      breath.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 4000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 4000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reduceMotion]);

  const outerScale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1.14] });
  const outerOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.34] });
  const innerScale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] });

  return (
    <View
      style={s.orbWrap}
      accessible
      accessibilityLabel={reduceMotion ? 'Calm breathing guide' : 'Slow breathing circle, four seconds in and four seconds out'}
    >
      <Animated.View
        style={[
          s.orbOuter,
          {
            backgroundColor: tint,
            opacity: reduceMotion ? 0.22 : outerOpacity,
            transform: [{ scale: reduceMotion ? 1 : outerScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          s.orbInner,
          {
            borderColor: tint,
            backgroundColor: NIGHT_SURFACE,
            transform: [{ scale: reduceMotion ? 1 : innerScale }],
          },
        ]}
      >
        <Text style={s.orbLabel}>Breathe</Text>
      </Animated.View>
    </View>
  );
}

export default function Overlay({ navigation }: NativeStackScreenProps<RootStackParamList, 'Overlay'>) {
  const { metrics, evaluation } = useTilt();
  const {
    limits,
    lockoutUntil,
    demoMode,
    sampleData,
    lastOverlayHeadline,
    setLockout,
    setOverride,
    setLastOverlayHeadline,
    logEvent,
  } = useStore();
  const now = useNow(30_000);
  const reduceMotion = useReduceMotion();
  const sampleBanner = sampleBannerText({ demoMode, sampleData });
  const [overriding, setOverriding] = useState(false);
  const [seconds, setSeconds] = useState(OVERRIDE_WAIT_SECONDS);
  const [phrase, setPhrase] = useState('');

  const nowMs = now.getTime();
  const lockedOut = nowMs < lockoutUntil;
  const loss = metrics?.loss24hUsd ?? 0;
  const streak = metrics?.losingStreak ?? 0;
  const swaps = metrics?.tradesLast60m ?? 0;

  const rule: OverlayRule = useMemo(() => {
    if (lockedOut && evaluation?.level !== 'tripped') return 'lockout';
    if (loss >= limits.lossUsd) return 'loss';
    if (streak >= limits.streak) return 'streak';
    if (swaps >= limits.tradesPerHour) return 'swaps';
    return lockedOut ? 'lockout' : 'loss';
  }, [lockedOut, evaluation?.level, loss, limits.lossUsd, limits.streak, limits.tradesPerHour, streak, swaps]);

  // Capture the previous headline once per screen visit so updating store doesn't flip the current line.
  const prevHeadlineRef = useRef<string | null>(lastOverlayHeadline);
  const copy = useMemo(
    () =>
      getOverlayCopy({
        now,
        rule,
        loss,
        streak,
        swaps,
        unlockAt: lockedOut ? lockoutUntil : null,
        previousHeadline: prevHeadlineRef.current,
      }),
    [now, rule, loss, streak, swaps, lockedOut, lockoutUntil],
  );

  useEffect(() => {
    if (copy.headline && copy.headline !== lastOverlayHeadline) {
      setLastOverlayHeadline(copy.headline);
    }
  }, [copy.headline, lastOverlayHeadline, setLastOverlayHeadline]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      TiltGuard.goHome();
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (evaluation?.level === 'tripped') logEvent('tripped', evaluation.reasons.join('; '));
  }, [evaluation?.level]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!overriding || seconds <= 0) return;
    const id = setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [overriding, seconds]);

  const goHome = () => {
    TiltGuard.goHome();
  };

  const lockout = () => {
    const until = nextMorning();
    setLockout(until);
    logEvent('lockout', `Locked out until ${new Date(until).toLocaleTimeString()}`);
    void hapticSuccess();
    syncGuard();
    TiltGuard.goHome();
  };

  const proceed = () => {
    setOverride(Date.now() + OVERRIDE_GRACE_MS);
    logEvent('override', 'Continued past the warning');
    syncGuard();
    BackHandler.exitApp();
  };

  const phaseGlow = PHASE_GLOW[copy.phase];
  const countdown = lockedOut ? formatCountdown(nowMs, lockoutUntil) : null;

  return (
    <SafeAreaView style={s.root}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="phaseGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={phaseGlow} stopOpacity="0.18" />
            <Stop offset="0.45" stopColor={phaseGlow} stopOpacity="0.05" />
            <Stop offset="1" stopColor={NAVY_BG} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#phaseGrad)" />
      </Svg>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {sampleBanner && <Banner text={sampleBanner} dark />}

        <View style={s.topSection}>
          <BreathingOrb tint={phaseGlow} reduceMotion={reduceMotion} />
          <Text style={s.headline} accessibilityRole="header">
            {copy.headline}
          </Text>
          <Text style={s.subline}>{copy.subline}</Text>
          {countdown && (
            <View style={s.countdownPill} accessible accessibilityLabel={`Locked out. ${countdown}`}>
              <Text style={s.countdownText}>{countdown}</Text>
            </View>
          )}
        </View>

        <View style={s.metricsCard}>
          <View style={s.lossBlock}>
            <Text
              style={[type.hero, s.lossValue]}
              accessibilityLabel={`Lost ${usd(loss)} in the last 24 hours`}
            >
              {usd(-loss)}
            </Text>
            <Text style={s.lossCaption}>realized in the last 24 hours</Text>
          </View>

          {evaluation && evaluation.reasons.length > 0 && (
            <View style={s.reasonsBlock}>
              {evaluation.reasons.map((r) => (
                <Text key={r} style={s.reasonText}>
                  {r}
                </Text>
              ))}
            </View>
          )}

          {metrics?.worst && (
            <Text style={s.worstText}>
              Worst trade: {metrics.worst.symbol} at {usd(metrics.worst.pnlUsd)}
            </Text>
          )}

          <View style={s.divider} />

          <Text style={s.limitsTitle}>Limits you set while calm</Text>
          <View style={s.limitsRow}>
            <Text style={s.limitItem}>{usd(limits.lossUsd)} loss</Text>
            <Text style={s.limitItem}>{limits.streak} streak</Text>
            <Text style={s.limitItem}>{limits.tradesPerHour} swaps/hr</Text>
          </View>
        </View>

        {overriding && (
          <View style={s.overrideCard}>
            <View style={s.overrideHeader}>
              <LivePulse tone={seconds > 0 ? color.warn : color.ok} size={8} />
              <Small dark style={{ flex: 1, color: SOFT_MUTED }}>
                {seconds > 0 ? `Wait ${seconds}s, then type the phrase to continue.` : `Type: ${OVERRIDE_PHRASE}`}
              </Small>
            </View>
            <TextInput
              value={phrase}
              onChangeText={setPhrase}
              editable={seconds <= 0}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={OVERRIDE_PHRASE}
              placeholderTextColor="#7F89A8"
              accessibilityLabel="Type the override phrase to continue anyway"
              style={[s.overrideInput, { opacity: seconds > 0 ? 0.45 : 1 }]}
            />
            <Button
              label="Continue to my app"
              kind="secondary"
              dark
              disabled={seconds > 0 || phrase.trim() !== OVERRIDE_PHRASE}
              onPress={proceed}
            />
          </View>
        )}

        <Text style={s.honestNote}>
          This is a speed bump you chose, not a hard block. Your override is saved in your history.
        </Text>
        <CoinGeckoBadge dark />
      </ScrollView>

      <View style={s.thumbDock}>
        <Button
          label="Park my funds"
          kind="secondary"
          dark
          onPress={() => navigation.navigate('Park')}
          style={s.secondaryBtn}
        />
        <Button
          label="Lock me out until morning"
          kind="secondary"
          dark
          onPress={lockout}
          style={s.secondaryBtn}
        />
        <Button
          label="Take me home"
          kind="primary"
          dark
          onPress={goHome}
          style={s.primaryHomeBtn}
        />

        {!overriding && (
          <Button
            label="Continue anyway"
            kind="quiet"
            dark
            onPress={() => setOverriding(true)}
            style={s.quietBtn}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: NAVY_BG,
  },
  scrollContent: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.lg,
    gap: 18,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  topSection: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
  },
  orbWrap: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  orbOuter: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  orbInner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbLabel: {
    color: MOON_INK,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  headline: {
    color: MOON_INK,
    fontSize: 26,
    lineHeight: 33,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subline: {
    color: SOFT_MUTED,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  countdownPill: {
    marginTop: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: NIGHT_RAISED,
    borderWidth: 1,
    borderColor: NIGHT_LINE,
  },
  countdownText: {
    color: MOON_INK,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  metricsCard: {
    backgroundColor: NIGHT_SURFACE,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: NIGHT_LINE,
    padding: 18,
    gap: 10,
  },
  lossBlock: {
    alignItems: 'center',
    gap: 2,
  },
  lossValue: {
    color: color.trip,
    fontSize: 54,
  },
  lossCaption: {
    color: SOFT_MUTED,
    fontSize: 14,
  },
  reasonsBlock: {
    gap: 4,
    paddingTop: 4,
  },
  reasonText: {
    color: MOON_INK,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    fontWeight: '500',
  },
  worstText: {
    color: SOFT_MUTED,
    fontSize: 13,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: NIGHT_LINE,
    marginVertical: 4,
  },
  limitsTitle: {
    color: SOFT_MUTED,
    fontSize: 13,
    textAlign: 'center',
  },
  limitsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  limitItem: {
    color: MOON_INK,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  overrideCard: {
    backgroundColor: NIGHT_SURFACE,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: NIGHT_LINE,
    padding: 16,
    gap: 12,
  },
  overrideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  overrideInput: {
    backgroundColor: NIGHT_RAISED,
    color: MOON_INK,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: NIGHT_LINE,
    padding: 14,
    fontSize: 15,
    minHeight: 48,
  },
  honestNote: {
    color: SOFT_MUTED,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  thumbDock: {
    borderTopWidth: 1,
    borderTopColor: NIGHT_LINE,
    backgroundColor: NAVY_BG,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  secondaryBtn: {
    backgroundColor: NIGHT_RAISED,
    borderColor: NIGHT_LINE,
    minHeight: 48,
  },
  primaryHomeBtn: {
    backgroundColor: MOON_INK,
    minHeight: 54,
  },
  quietBtn: {
    minHeight: 48,
  },
});
