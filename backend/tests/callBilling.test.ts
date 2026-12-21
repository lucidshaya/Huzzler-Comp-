import { beforeEach, describe, expect, it, vi } from "vitest";

// The real call service against a tiny in-memory database, to check what people are charged.
const h = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, ai: null as any, spent: [] as number[], clock: 0 }));

vi.mock("../src/lib/supabase.js", () => {
  const from = (name: string) => {
    let rows = () => h.tables[name] ?? [];
    const tests: Array<(r: any) => boolean> = [];
    let patch: any = null;
    let added: any = null;
    const run = () => {
      if (added) return [added];
      const hit = rows().filter((r) => tests.every((t) => t(r)));
      if (patch) for (const r of hit) Object.assign(r, structuredClone(patch), { updated_at: `v${++h.clock}` });
      return structuredClone(hit);
    };
    const q: any = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: any) => (tests.push((r) => r[k] === v), q),
      gte: (k: string, v: any) => (tests.push((r) => r[k] >= v), q),
      update: (p: any) => ((patch = p), q),
      insert: (r: any) => ((added = { id: "call-1", created_at: new Date().toISOString(), updated_at: `v${++h.clock}`, ...structuredClone(r) }), (h.tables[name] ??= []).push(added), q),
      upsert: (r: any) => ((added = r), (h.tables[name] ??= []).push(r), q),
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      single: async () => ({ data: run()[0] ?? null, error: null }),
      then: (ok: any) => Promise.resolve({ data: run(), error: null }).then(ok),
    };
    return q;
  };
  return {
    db: {
      from,
      rpc: async (fn: string, a: any) => {
        const w = h.tables.token_wallets[0];
        if (fn !== "token_spend") throw new Error(fn);
        if (w.balance < a.p_amount) return { data: null, error: { message: "INSUFFICIENT_TOKENS" } };
        w.balance -= a.p_amount;
        h.spent.push(a.p_amount);
        return { data: w.balance, error: null };
      },
    },
    must: (r: any) => r.data,
    ok: (r: any) => r,
  };
});
vi.mock("../src/ai/aiClient.js", () => ({ aiConfigured: () => true, callStructured: async () => h.ai() }));
vi.mock("../src/services/projects.js", () => ({ currentProject: async () => null }));
vi.mock("../src/services/teams.js", () => ({ roleNames: async () => new Map([["uiux_designer", "UI/UX Designer"]]) }));
vi.mock("../src/services/standins.js", () => ({ meetingDecisions: async () => "" }));
vi.mock("../src/services/meetings.js", () => ({ addMeeting: vi.fn(async () => ({ id: "m" })) }));
vi.mock("../src/services/payments.js", () => ({ payerEmail: async () => "" }));
vi.mock("../src/services/journey.js", () => ({ getJourney: async () => ({ status: "PROJECT_1" }) }));

const { startCall, callTurn, endCall } = await import("../src/services/calls.js");
const { addMeeting } = await import("../src/services/meetings.js");

const START = Date.UTC(2026, 11, 22, 10);
const minute = (n: number) => vi.setSystemTime(START + n * 60_000);
const balance = () => h.tables.token_wallets[0].balance;

beforeEach(() => {
  vi.useFakeTimers();
  minute(0);
  h.spent = [];
  h.ai = () => ({ data: { say: "Sure.", end: false }, model: "m" });
  vi.mocked(addMeeting).mockClear();
  h.tables = {
    token_prices: [{ action: "voice_call", cost: 2 }],
    token_wallets: [{ user_id: "u", balance: 10 }],
    team_members: [
      { id: "s1", team_id: "t", user_id: "u", role_id: "software_engineer", is_standin: false, status: "active" },
      { id: "s2", team_id: "t", user_id: null, role_id: "uiux_designer", is_standin: true, status: "active" },
    ],
    profiles: [{ id: "u", full_name: "Ada Obi" }],
    workstation_runs: [],
  };
});

describe("voice call charging", () => {
  it("is free for 5 minutes, then 2 tokens a minute, counting each minute once", async () => {
    const { id } = await startCall("u", "uiux_designer");
    await callTurn("u", id, "Hi");
    await callTurn("u", id, "Again");
    minute(4);
    await callTurn("u", id, "Fifth minute");
    expect(balance()).toBe(10);
    minute(6);
    await callTurn("u", id, "Seventh minute");
    expect(balance()).toBe(6);
    await callTurn("u", id, "Same minute");
    expect(h.spent).toEqual([4]);
    expect(await endCall("u", id, true)).toMatchObject({ minutes: 7, tokens: 4, notes: true });
  });
  it("doesn't give the free minutes twice in a week", async () => {
    h.tables.workstation_runs.push({ id: "old", user_id: "u", action: "voice_call", created_at: new Date(START - 3_600_000).toISOString(), output: { free: 5 } });
    const { id } = await startCall("u", "uiux_designer");
    await callTurn("u", id, "Hi");
    expect(balance()).toBe(8);
  });
  it("charges nothing when the AI fails", async () => {
    h.tables.workstation_runs.push({ id: "old", user_id: "u", action: "voice_call", created_at: new Date(START).toISOString(), output: { free: 5 } });
    h.ai = () => { throw new Error("down"); };
    const { id } = await startCall("u", "uiux_designer");
    expect(await callTurn("u", id, "Hi")).toMatchObject({ failed: true, tokens: 0 });
    expect(balance()).toBe(10);
  });
  it("stops at an empty wallet without going negative", async () => {
    h.tables.workstation_runs.push({ id: "old", user_id: "u", action: "voice_call", created_at: new Date(START).toISOString(), output: { free: 5 } });
    h.tables.token_wallets[0].balance = 3;
    const { id } = await startCall("u", "uiux_designer");
    await callTurn("u", id, "Hi");
    minute(1);
    await expect(callTurn("u", id, "More")).rejects.toMatchObject({ code: "INSUFFICIENT_TOKENS" });
    expect(balance()).toBe(1);
    h.tables.token_wallets[0].balance = 0;
    await expect(startCall("u", "uiux_designer")).rejects.toMatchObject({ code: "INSUFFICIENT_TOKENS" });
  });
  it("ends at 15 minutes and keeps other people out", async () => {
    const { id } = await startCall("u", "uiux_designer");
    minute(15);
    expect(await callTurn("u", id, "Still there?")).toMatchObject({ end: true, tokens: 0 });
    await expect(callTurn("someone-else", id, "Hi")).rejects.toThrow();
    expect(await endCall("u", id, false)).toMatchObject({ notes: false });
    await expect(callTurn("u", id, "Hello?")).rejects.toMatchObject({ code: "CALL_ENDED" });
    expect(addMeeting).not.toHaveBeenCalled();
  });
});
