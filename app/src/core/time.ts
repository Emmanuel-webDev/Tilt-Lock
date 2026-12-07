/** Next 8:00 local time (today if it is before 8:00, otherwise tomorrow). */
export function nextMorning(now: Date = new Date()): number {
  const t = new Date(now);
  t.setHours(8, 0, 0, 0);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return t.getTime();
}
