// The hours someone picks when they check in. Saved as one readable line on the check-in
// ("Available: Mon 8am-12pm; Tue 4pm-6pm"), so the 5pm summary, the AI PM and people can all read it.

export type Slot = { day: number; start: number; end: number };
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const NONE = "Not available this week";

const hour = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h % 24 < 12 ? "am" : "pm"}`;
const toHour = (n: string, half: string, isEnd: boolean) => {
  const h = (Number(n) % 12) + (half === "pm" ? 12 : 0);
  return isEnd && h === 0 ? 24 : h;
};

/** Sorted, with touching or overlapping hours on the same day joined up. */
export function mergeSlots(slots: Slot[]): Slot[] {
  const out: Slot[] = [];
  for (const s of [...slots].sort((a, b) => a.day - b.day || a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && last.day === s.day && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else out.push({ ...s });
  }
  return out;
}

export function formatAvailability(slots: Slot[]): string {
  const merged = mergeSlots(slots);
  if (!merged.length) return NONE;
  const days = DAYS.map((name, day) => {
    const mine = merged.filter((s) => s.day === day);
    return mine.length ? `${name} ${mine.map((s) => `${hour(s.start)}-${hour(s.end)}`).join(", ")}` : "";
  });
  return `Available: ${days.filter(Boolean).join("; ")}`;
}

/** The hours in a check-in line, or null for older check-ins that were typed by hand. */
export function parseAvailability(text: string | null | undefined): Slot[] | null {
  if (text === NONE) return [];
  if (!text?.startsWith("Available: ")) return null;
  const out: Slot[] = [];
  for (const part of text.slice("Available: ".length).split("; ")) {
    const day = DAYS.indexOf(part.slice(0, 3));
    if (day < 0) return null;
    for (const m of part.matchAll(/(\d{1,2})(am|pm)-(\d{1,2})(am|pm)/g)) out.push({ day, start: toHour(m[1], m[2], false), end: toHour(m[3], m[4], true) });
  }
  return out;
}
