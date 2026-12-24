import { describe, expect, it } from "vitest";
import { exactLike, isOwnPath } from "../src/lib/safety.js";

describe("exactLike", () => {
  it("stops % and _ acting as wildcards in username lookups", () => {
    expect(exactLike("%")).toBe("\\%");
    expect(exactLike("ada_obi")).toBe("ada\\_obi");
    expect(exactLike("a\\b")).toBe("a\\\\b");
    expect(exactLike("Ada.Obi-1")).toBe("Ada.Obi-1");
  });
});

describe("isOwnPath", () => {
  const me = "11111111-1111-1111-1111-111111111111";
  const other = "22222222-2222-2222-2222-222222222222";
  it("accepts files in the user's own folder", () => {
    expect(isOwnPath(me, `${me}/abc-cv.pdf`)).toBe(true);
    expect(isOwnPath(me, `${me}/identity/x.png`, "identity")).toBe(true);
    expect(isOwnPath(me, `${me}/support/s.png`, "support")).toBe(true);
  });
  it("refuses other people's files and path tricks", () => {
    expect(isOwnPath(me, `${other}/abc.pdf`)).toBe(false);
    expect(isOwnPath(me, `${me}/../${other}/identity/x.png`)).toBe(false);
    expect(isOwnPath(me, `${me}//x.png`)).toBe(false);
    expect(isOwnPath(me, `${me}\\..\\x.png`)).toBe(false);
    expect(isOwnPath(me, `${me}/x.png`, "identity")).toBe(false);
    expect(isOwnPath(me, `${me}identity/x.png`, "identity")).toBe(false);
    expect(isOwnPath(me, undefined)).toBe(false);
    expect(isOwnPath(me, 42)).toBe(false);
  });
});
