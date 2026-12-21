// The hours people pick when they check in. Mirrors backend/src/domain/availability.ts (Mon = 0).

export type Slot = { day: number; start: number; end: number };
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const LONG_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h % 24 < 12 ? "am" : "pm"}`;
export const totalHours = (slots: Slot[]) => slots.reduce((n, s) => n + s.end - s.start, 0);
export const todayIndex = () => (new Date().getDay() + 6) % 7;
const covers = (slots: Slot[], day: number, hour: number) =>
  slots.some((s) => s.day === day && s.start <= hour && s.end > hour);
export const isFree = covers;

/** "Mon 8am-12pm, Tue 4pm-6pm" */
export const slotsText = (slots: Slot[]) =>
  slots.map((s) => `${DAYS[s.day]} ${hourLabel(s.start)}-${hourLabel(s.end)}`).join(", ");

/** Picked this week (since Monday)? Otherwise the first check-in of the week asks again. */
export function setThisWeek(setOn: string) {
  const monday = new Date();
  monday.setDate(monday.getDate() - todayIndex());
  const pad = (n: number) => String(n).padStart(2, "0");
  return setOn >= `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/** The next stretch, from today on, when the most people are free at once (at least two). */
export function bestTime(people: Slot[][]): (Slot & { free: number }) | null {
  let best: (Slot & { free: number }) | null = null;
  for (let i = 0; i < 7; i++) {
    const day = (todayIndex() + i) % 7;
    const from = i === 0 ? new Date().getHours() + 1 : 0;
    for (let h = from; h < 24; h++) {
      const free = people.filter((p) => covers(p, day, h)).length;
      if (free < 2 || (best && free <= best.free)) continue;
      let end = h + 1;
      while (end < 24 && people.filter((p) => covers(p, day, end)).length === free) end++;
      best = { day, start: h, end, free };
    }
  }
  return best;
}
