export type DayPhase = 'lateNight' | 'earlyMorning' | 'midday' | 'evening' | 'night';
export type OverlayRule = 'loss' | 'streak' | 'swaps' | 'lockout';

export interface OverlayCopyInput {
  now: Date;
  rule: OverlayRule;
  loss?: number;
  streak?: number;
  swaps?: number;
  unlockAt?: number | null;
  previousHeadline?: string | null;
}

export interface OverlayCopy {
  headline: string;
  subline: string;
  phase: DayPhase;
}

interface CopyTemplate {
  headline: string;
  subline: string;
}

export function getDayPhase(now: Date): DayPhase {
  const h = now.getHours();
  if (h <= 4) return 'lateNight';
  if (h <= 8) return 'earlyMorning';
  if (h <= 16) return 'midday';
  if (h <= 21) return 'evening';
  return 'night';
}

export function formatLocalTime(date: Date): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h12}:${m} ${suffix}`;
}

export function formatShortClock(date: Date): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatCountdown(nowMs: number, unlockAt: number): string {
  const target = new Date(unlockAt);
  const diffMin = Math.max(1, Math.ceil((unlockAt - nowMs) / 60_000));
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  const dur = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  return `Back at ${formatShortClock(target)} · ${dur}`;
}

export function getGreeting(now: Date): string {
  const phase = getDayPhase(now);
  switch (phase) {
    case 'earlyMorning':
      return 'Good morning';
    case 'midday':
      return now.getHours() < 12 ? 'Good morning' : 'Good afternoon';
    case 'evening':
      return 'Good evening';
    case 'night':
      return 'Winding down';
    case 'lateNight':
      return 'Up late';
  }
}

const PHASE_LINES: Record<DayPhase, readonly CopyTemplate[]> = {
  lateNight: [
    { headline: "It's {time}. Nothing here is worth your sleep.", subline: 'Rest first. Decide with fresh eyes.' },
    { headline: 'The market never closes. You should.', subline: 'Close the screen and let the night do its job.' },
    { headline: '2 AM decisions rarely age well.', subline: "It's {time}. Put the phone face down." },
    { headline: 'Your limit held while your eyes got heavy.', subline: 'Sleep is the best risk manager you have.' },
    { headline: 'Still up at {time}? Time to call it.', subline: 'The charts will still be moving in the morning.' },
    { headline: 'Quiet hours. Step away from the screen.', subline: 'You set this boundary while calm for nights like this.' },
  ],
  earlyMorning: [
    { headline: 'Time out came too early. Coffee first, trades later.', subline: 'Give the morning a chance before anything else.' },
    { headline: 'Limit hit before breakfast? Step away, buddy.', subline: 'Start the day off the charts for a bit.' },
    { headline: 'Easy start. The morning is still yours.', subline: "It's {time}. Step back and take a breath." },
    { headline: 'Too early in the day to force it.', subline: 'Water, sunlight, then revisit with a clear head.' },
    { headline: 'Your morning self deserves a calm start.', subline: 'Pause here and let the noise settle.' },
    { headline: 'Pause before the day even gets going.', subline: 'Stepping away now saves the rest of your day.' },
  ],
  midday: [
    { headline: 'Hit your limit before lunch. Go touch some grass.', subline: 'Ten minutes outside beats ten minutes staring at candles.' },
    { headline: 'Take a walk. The charts will keep.', subline: 'Give your head some air and come back calmer.' },
    { headline: 'Good moment for a real break.', subline: 'Stretch, grab water, and leave the phone on the desk.' },
    { headline: 'Midday circuit-breaker tripped.', subline: 'You asked TiltLock to step in right here.' },
    { headline: 'Step away for a bit. Nothing urgent is happening here.', subline: 'A clear head is worth more than another click.' },
    { headline: 'Pause the screen, keep your afternoon.', subline: 'Your calm-self rules just did their job.' },
  ],
  evening: [
    { headline: "Day's done. Park the phone.", subline: 'Let the evening belong to something off-screen.' },
    { headline: 'Dinner time. Step away.', subline: 'You already put in enough screen time today.' },
    { headline: 'Good place to close the book for today.', subline: 'Step back and enjoy the rest of your evening.' },
    { headline: 'Sunset rule: no chasing after hours.', subline: 'Your limit is doing exactly what you set it for.' },
    { headline: 'Leave the charts at the door tonight.', subline: 'Take a slow breath and switch gears.' },
    { headline: 'Evening pause. You have had enough screen glare.', subline: 'Tomorrow starts cleaner when you stop on time.' },
  ],
  night: [
    { headline: "Wind down. Tomorrow's charts will still be there.", subline: "It's {time}. Give your brain a quiet landing." },
    { headline: 'Good night to log off early.', subline: 'Protect your sleep and your peace of mind.' },
    { headline: 'Nighttime is for resting, not reacting.', subline: 'Put the phone on the charger and step away.' },
    { headline: 'Your limit just saved your sleep.', subline: 'Let tonight be quiet.' },
    { headline: "It's {time}. Time to call it a night.", subline: 'Everything looks clearer after real rest.' },
    { headline: 'Close the app and let the night be calm.', subline: 'You set this rule while rested. Trust it.' },
  ],
};

const STREAK_LINES: readonly CopyTemplate[] = [
  { headline: '{n} losses in a row. Breathe.', subline: 'Take a step back before a streak turns into a spiral.' },
  { headline: '{n} rough ones back-to-back. Pause here.', subline: 'A short break resets more than another trade ever will.' },
  { headline: '{n} in a row is your cue to step away.', subline: 'Walk around, drink some water, let the urge pass.' },
  { headline: 'That makes {n} straight. Give it a rest.', subline: 'You set this streak limit while calm for a reason.' },
  { headline: '{n} consecutive losses. Time for a breather.', subline: 'Step off the charts and let your shoulders drop.' },
  { headline: 'Stop at {n}. Calm beats momentum.', subline: 'Nothing needs to be won back right now.' },
];

const SWAPS_LINES: readonly CopyTemplate[] = [
  { headline: "{n} swaps in an hour. That's a lot of swaps.", subline: 'Slow the tempo down and take a five-minute breather.' },
  { headline: '{n} swaps in 60 minutes. Easy on the trigger.', subline: 'Fast hands rarely mean clear thinking.' },
  { headline: 'Pace check: {n} swaps in the last hour.', subline: 'Put the phone down and let the pace cool off.' },
  { headline: '{n} swaps already this hour. Take a breath.', subline: 'You asked TiltLock to slow you down here.' },
  { headline: 'Busy hour — {n} swaps is your cap.', subline: 'Step away from the screen for a bit.' },
  { headline: '{n} swaps in an hour. Time to cool down.', subline: 'Slowing down now keeps the rest of your day intact.' },
];

const LOCKOUT_LINES: readonly CopyTemplate[] = [
  { headline: 'See you at {unlockTime}. Sleep well.', subline: 'You locked yourself out until morning. Enjoy the quiet.' },
  { headline: 'Locked out until {unlockTime}. Rest easy.', subline: 'Nothing to check here until then.' },
  { headline: 'Off the clock until {unlockTime}.', subline: 'Your earlier self bought you some peace and quiet.' },
  { headline: 'Taking a break until {unlockTime}.', subline: 'Step away and let the phone rest too.' },
  { headline: 'See you at {unlockTime}. Go unwind.', subline: 'No charts needed between now and then.' },
  { headline: 'Locked in for a break until {unlockTime}.', subline: 'Future you will be glad you stepped away.' },
];

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function localDateKey(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOverlayCopy(input: OverlayCopyInput): OverlayCopy {
  const phase = getDayPhase(input.now);
  const pool =
    input.rule === 'lockout'
      ? LOCKOUT_LINES
      : input.rule === 'streak'
        ? STREAK_LINES
        : input.rule === 'swaps'
          ? SWAPS_LINES
          : PHASE_LINES[phase];

  const unlockDate = input.unlockAt ? new Date(input.unlockAt) : new Date(input.now.getTime() + 8 * 3600_000);
  const vars: Record<string, string> = {
    time: formatLocalTime(input.now),
    unlockTime: formatShortClock(unlockDate),
    n: String(input.rule === 'streak' ? Math.max(1, input.streak ?? 1) : Math.max(1, input.swaps ?? 1)),
    loss: `$${Math.round(Math.abs(input.loss ?? 0))}`,
  };

  const seed = `${localDateKey(input.now)}:${input.rule}:${phase}`;
  let idx = hashSeed(seed) % pool.length;
  let picked = pool[idx]!;
  let headline = fill(picked.headline, vars);

  if (input.previousHeadline && headline === input.previousHeadline && pool.length > 1) {
    idx = (idx + 1) % pool.length;
    picked = pool[idx]!;
    headline = fill(picked.headline, vars);
  }

  return {
    headline,
    subline: fill(picked.subline, vars),
    phase,
  };
}
