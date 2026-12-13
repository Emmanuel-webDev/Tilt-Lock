import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCountdown, getDayPhase, getGreeting, getOverlayCopy } from '../src/core/copy.ts';
import type { OverlayRule } from '../src/core/copy.ts';

const local = (y: number, mo: number, d: number, h: number, m: number) => new Date(y, mo - 1, d, h, m, 0, 0);

test('getDayPhase honours all exact local time boundaries', () => {
  assert.equal(getDayPhase(local(2026, 12, 13, 0, 0)), 'lateNight');
  assert.equal(getDayPhase(local(2026, 12, 13, 4, 59)), 'lateNight');
  assert.equal(getDayPhase(local(2026, 12, 13, 5, 0)), 'earlyMorning');
  assert.equal(getDayPhase(local(2026, 12, 13, 8, 59)), 'earlyMorning');
  assert.equal(getDayPhase(local(2026, 12, 13, 9, 0)), 'midday');
  assert.equal(getDayPhase(local(2026, 12, 13, 16, 59)), 'midday');
  assert.equal(getDayPhase(local(2026, 12, 13, 17, 0)), 'evening');
  assert.equal(getDayPhase(local(2026, 12, 13, 21, 59)), 'evening');
  assert.equal(getDayPhase(local(2026, 12, 13, 22, 0)), 'night');
  assert.equal(getDayPhase(local(2026, 12, 13, 23, 59)), 'night');
});

test('getOverlayCopy is deterministic for the same day and rule, and varies across days', () => {
  const a = getOverlayCopy({ now: local(2026, 12, 13, 2, 15), rule: 'loss', loss: 75 });
  const b = getOverlayCopy({ now: local(2026, 12, 13, 2, 15), rule: 'loss', loss: 75 });
  assert.deepEqual(a, b);

  const seen = new Set<string>();
  for (let day = 1; day <= 15; day++) {
    seen.add(getOverlayCopy({ now: local(2026, 12, day, 12, 0), rule: 'loss', loss: 50 }).headline);
  }
  assert.ok(seen.size >= 3, `expected variety across days, got ${seen.size}`);
});

test('getOverlayCopy never repeats previousHeadline', () => {
  const now = local(2026, 12, 13, 19, 30);
  const first = getOverlayCopy({ now, rule: 'loss', loss: 60 });
  const second = getOverlayCopy({ now, rule: 'loss', loss: 60, previousHeadline: first.headline });
  assert.notEqual(second.headline, first.headline);
});

test('every phase and rule fills all placeholders with no leftover braces', () => {
  const hours = [1, 6, 12, 19, 23];
  const rules: OverlayRule[] = ['loss', 'streak', 'swaps', 'lockout'];
  const unlockAt = local(2026, 12, 14, 8, 0).getTime();

  for (const h of hours) {
    for (const rule of rules) {
      for (let day = 1; day <= 10; day++) {
        const res = getOverlayCopy({
          now: local(2026, 12, day, h, 42),
          rule,
          loss: 120,
          streak: 4,
          swaps: 12,
          unlockAt,
        });
        assert.ok(res.headline.length > 0);
        assert.ok(res.subline.length > 0);
        assert.doesNotMatch(res.headline, /\{[^}]*\}/);
        assert.doesNotMatch(res.subline, /\{[^}]*\}/);
      }
    }
  }
});

test('getGreeting and formatCountdown return readable local strings', () => {
  assert.equal(getGreeting(local(2026, 12, 13, 7, 0)), 'Good morning');
  assert.equal(getGreeting(local(2026, 12, 13, 14, 0)), 'Good afternoon');
  assert.equal(getGreeting(local(2026, 12, 13, 19, 0)), 'Good evening');
  assert.equal(getGreeting(local(2026, 12, 13, 2, 0)), 'Up late');

  const now = local(2026, 12, 13, 1, 48).getTime();
  const unlock = local(2026, 12, 13, 8, 0).getTime();
  assert.equal(formatCountdown(now, unlock), 'Back at 8:00 · 6h 12m');
});
