import { describe, expect, it } from "vitest";
import { standinReadyAt } from "../src/domain/standins.js";

const at = (h: number) => new Date(Date.UTC(2026, 0, 1, h));

describe("standinReadyAt", () => {
  it("takes a day when there's plenty of time", () => {
    expect(standinReadyAt(at(0), at(24 * 7), 24)).toEqual(at(24));
    expect(standinReadyAt(at(0), null, 24)).toEqual(at(24));
  });
  it("uses at most half the time left before the deadline", () => {
    expect(standinReadyAt(at(24), at(48), 24)).toEqual(at(36));
  });
  it("still takes 2 hours when the deadline is close or past", () => {
    expect(standinReadyAt(at(10), at(11), 24)).toEqual(at(12));
    expect(standinReadyAt(at(10), at(5), 24)).toEqual(at(12));
  });
  it("finishes straight away when the working time is 0", () => {
    expect(standinReadyAt(at(10), at(48), 0)).toEqual(at(10));
  });
});
