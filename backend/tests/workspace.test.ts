import { describe, expect, it } from "vitest";
import { formatAvailability, parseAvailability } from "../src/domain/availability.js";
import { roleMentioned } from "../src/domain/standins.js";

describe("availability", () => {
  it("joins touching hours and reads back the same", () => {
    const text = formatAvailability([{ day: 0, start: 10, end: 12 }, { day: 0, start: 8, end: 10 }, { day: 6, start: 22, end: 24 }, { day: 2, start: 12, end: 14 }]);
    expect(text).toBe("Available: Mon 8am-12pm; Wed 12pm-2pm; Sun 10pm-12am");
    expect(parseAvailability(text)).toEqual([{ day: 0, start: 8, end: 12 }, { day: 2, start: 12, end: 14 }, { day: 6, start: 22, end: 24 }]);
  });
  it("round-trips every hour", () => {
    for (let h = 0; h < 24; h++) expect(parseAvailability(formatAvailability([{ day: 3, start: h, end: h + 1 }]))).toEqual([{ day: 3, start: h, end: h + 1 }]);
  });
  it("handles no hours and older typed check-ins", () => {
    expect(parseAvailability(formatAvailability([]))).toEqual([]);
    expect(parseAvailability("Finish the spec")).toBeNull();
  });
});

describe("roleMentioned", () => {
  const roles = ["product_manager", "uiux_designer", "software_engineer", "qa_engineer"];
  it("prefers an @ tag", () => {
    expect(roleMentioned("@qa can the designer see this?", roles)).toEqual({ role: "qa_engineer", tagged: true });
  });
  it("understands a role named in plain words", () => {
    expect(roleMentioned("Hey designer, are the screens ready?", roles)).toEqual({ role: "uiux_designer", tagged: false });
  });
  it("leaves it open when nobody or several people are named", () => {
    expect(roleMentioned("Good morning", roles)).toBeNull();
    expect(roleMentioned("designer and engineer, can we talk?", roles)).toBeNull();
    expect(roleMentioned("I will update this", roles)).toBeNull();
  });
});
