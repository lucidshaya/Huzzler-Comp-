export const CALL_FREE_MINUTES = 5; // per learner per week, from Monday 00:00 UTC
export const CALL_MAX_MINUTES = 15;
export const CALL_DEFAULT_COST = 50; // tokens a minute; admins change it in Tokens (token_prices.voice_call)

/** Minutes started so far, counting the current one, up to the limit. */
export function minutesStarted(startedAt: string | Date, now = Date.now()): number {
  const elapsed = Math.max(0, now - new Date(startedAt).getTime());
  return Math.min(CALL_MAX_MINUTES, Math.floor(elapsed / 60_000) + 1);
}
export const callOver = (startedAt: string | Date, now = Date.now()) => now - new Date(startedAt).getTime() >= CALL_MAX_MINUTES * 60_000;

/** Splits the minutes not yet charged into free ones and paid ones. */
export function chargeFor(started: number, alreadyCounted: number, freeLeft: number) {
  const due = Math.max(0, started - alreadyCounted);
  const free = Math.min(due, Math.max(0, freeLeft));
  return { free, paid: due - free };
}

/** Monday 00:00 UTC of the week `now` is in. */
export function weekStart(now = new Date()): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}
