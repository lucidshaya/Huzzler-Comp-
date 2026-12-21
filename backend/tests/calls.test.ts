import { describe, expect, it } from "vitest";
import { callOver, chargeFor, minutesStarted, weekStart } from "../src/domain/calls.js";

const t0 = Date.UTC(2026, 11, 21, 10);

describe("call minutes", () => {
  it("counts a minute as soon as it starts, up to 15", () => {
    expect(minutesStarted(new Date(t0), t0)).toBe(1);
    expect(minutesStarted(new Date(t0), t0 + 59_000)).toBe(1);
    expect(minutesStarted(new Date(t0), t0 + 60_000)).toBe(2);
    expect(minutesStarted(new Date(t0), t0 + 3 * 3_600_000)).toBe(15);
    expect(callOver(new Date(t0), t0 + 14 * 60_000)).toBe(false);
    expect(callOver(new Date(t0), t0 + 15 * 60_000)).toBe(true);
  });
  it("uses free minutes first and never charges a minute twice", () => {
    expect(chargeFor(3, 0, 5)).toEqual({ free: 3, paid: 0 });
    expect(chargeFor(7, 3, 2)).toEqual({ free: 2, paid: 2 });
    expect(chargeFor(4, 4, 0)).toEqual({ free: 0, paid: 0 });
  });
  it("starts the week on Monday", () => {
    expect(weekStart(new Date("2026-12-27T23:00:00Z")).toISOString()).toBe("2026-12-21T00:00:00.000Z");
    expect(weekStart(new Date("2026-12-21T00:00:00Z")).toISOString()).toBe("2026-12-21T00:00:00.000Z");
  });
});
