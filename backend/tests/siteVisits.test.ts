import { beforeEach, describe, expect, it, vi } from "vitest";

// Visit counting against a tiny in-memory table.
const h = vi.hoisted(() => ({ rows: [] as any[], missing: false, id: 0 }));

vi.mock("../src/lib/supabase.js", () => {
  const from = () => {
    let since = "";
    let range: [number, number] = [0, 999];
    const q: any = {
      select: () => q,
      order: () => q,
      gte: (_k: string, v: string) => ((since = v), q),
      range: (a: number, b: number) => ((range = [a, b]), q),
      insert: async (r: any) => (h.missing ? { error: { message: 'relation "site_visits" does not exist' } } : (h.rows.push({ id: ++h.id, created_at: new Date().toISOString(), ...r }), { error: null })),
      then: (ok: any) =>
        Promise.resolve(
          h.missing
            ? { data: null, error: { message: "Could not find the table 'public.site_visits' in the schema cache" } }
            : { data: h.rows.filter((r) => r.created_at >= since).slice(range[0], range[1] + 1), error: null },
        ).then(ok),
    };
    return q;
  };
  return { db: { from } };
});

const { recordVisit, visitsSummary } = await import("../src/services/siteVisits.js");

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1";
const LAPTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Safari/605.1.15";
const visit = (path: string, ip: string, ua: string, referrer = "", country = "NG") =>
  recordVisit({ path, referrer, signed_in: false }, ip, ua, country);

beforeEach(() => {
  h.rows = [];
  h.missing = false;
});

describe("site visits", () => {
  it("counts a person once a day however many pages they open", async () => {
    await visit("/", "1.1.1.1", PHONE, "https://www.google.com/search?q=huzzler");
    await visit("/begin", "1.1.1.1", PHONE, "https://huzzler.tech/");
    await visit("/auth", "2.2.2.2", LAPTOP, "", "GH");
    const s = await visitsSummary();
    if (!s.ready) throw new Error("not ready");
    expect(s.today).toEqual({ visits: 2, page_views: 3 });
    expect(s.last7).toBe(2);
    expect(s.page_views_30).toBe(3);
    expect(s.sources).toEqual([
      { label: "google.com", value: 1 },
      { label: "Direct or unknown", value: 1 },
    ]);
    expect(s.devices).toEqual([
      { label: "mobile", value: 1 },
      { label: "desktop", value: 1 },
    ]);
    expect(s.countries.map((c) => c.label).sort()).toEqual(["GH", "NG"]);
  });

  it("leaves out bots and staff pages, and groups profile pages", async () => {
    await visit("/", "3.3.3.3", "Googlebot/2.1 (+http://www.google.com/bot.html)");
    await visit("/", "3.3.3.3", "WhatsApp/2.23.20.0");
    await visit("/admin", "4.4.4.4", LAPTOP);
    await visit("/aipm/", "4.4.4.4", LAPTOP);
    await visit("/u/ada", "5.5.5.5", LAPTOP);
    await visit("/u/tobi?tab=cv", "6.6.6.6", LAPTOP);
    expect(h.rows.map((r) => r.path)).toEqual(["/u/:username", "/u/:username"]);
    expect(new Set(h.rows.map((r) => r.visitor)).size).toBe(2);
  });

  it("stores a daily code, never the IP", async () => {
    await visit("/", "7.7.7.7", LAPTOP);
    expect(JSON.stringify(h.rows)).not.toContain("7.7.7.7");
    expect(h.rows[0].visitor).toMatch(/^[0-9a-f]{20}$/);
  });

  it("reports not ready before the table exists, and recording doesn't throw", async () => {
    h.missing = true;
    await expect(visit("/", "8.8.8.8", LAPTOP)).resolves.toBeUndefined();
    expect(await visitsSummary()).toEqual({ ready: false });
  });
});
