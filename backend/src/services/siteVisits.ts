import crypto from "node:crypto";
import { z } from "zod";
import { db } from "../lib/supabase.js";
import { logger } from "../lib/logger.js";
import { env } from "../config/env.js";

export const VisitInput = z.object({
  path: z.string().min(1).max(300),
  referrer: z.string().max(1000).optional().default(""),
  signed_in: z.boolean().optional().default(false),
});

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i;
// Staff portals and auth callbacks aren't visits to the platform.
const SKIP = /^\/(admin|aipm|callback|billing\/callback)(\/|$)/;

/** Records one page view. Never throws: a failed count must not break the page. */
export async function recordVisit(input: z.infer<typeof VisitInput>, ip: string, ua: string, country: string | undefined) {
  if (!ua || BOT.test(ua)) return;
  const path = input.path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (SKIP.test(path)) return;
  const day = new Date().toISOString().slice(0, 10);
  // Changes daily, can't be reversed, and nothing is stored on the visitor's device.
  const visitor = crypto.createHash("sha256").update(`${env.SUPABASE_SERVICE_ROLE_KEY}|${day}|${ip}|${ua}`).digest("hex").slice(0, 20);
  let referrer_host: string | null = null;
  try {
    const host = input.referrer ? new URL(input.referrer).hostname.replace(/^www\./, "") : "";
    if (host && !/(^|\.)huzzler\.tech$|localhost|vercel\.app$/.test(host)) referrer_host = host.slice(0, 100);
  } catch {
    /* not a URL */
  }
  const device = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "mobile" : "desktop";
  const { error } = await db.from("site_visits").insert({
    path: normalisePath(path),
    visitor,
    referrer_host,
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    device,
    signed_in: input.signed_in,
  });
  if (error) logger.warn({ err: error.message }, "site visit not recorded");
}

/** Groups pages that differ only by an id, so "/u/ada" and "/u/tobi" count as one page. */
function normalisePath(path: string) {
  return path
    .replace(/^\/u\/[^/]+/, "/u/:username")
    .replace(/^\/verify\/[^/]+/, "/verify/:id")
    .replace(/^\/(invite|guardian)\/[^/]+/, "/$1/:token")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
    .slice(0, 200);
}

const top = (counts: Map<string, number>, n: number) =>
  [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, value]) => ({ label, value }));

/** Last 30 days of visits for the admin dashboard. A "visit" is one person on one day. */
export async function visitsSummary() {
  const now = Date.now();
  const since = new Date(now - 29 * 86_400_000).toISOString().slice(0, 10);
  const rows: Array<{ created_at: string; path: string; visitor: string; referrer_host: string | null; country: string | null; device: string; signed_in: boolean }> = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await db
      .from("site_visits")
      .select("created_at, path, visitor, referrer_host, country, device, signed_in")
      .gte("created_at", since)
      .order("id")
      .range(from, from + 999);
    if (error) {
      // The table doesn't exist until the SQL is run in Supabase.
      if (/site_visits|relation|schema cache/i.test(error.message)) return { ready: false as const };
      throw new Error(error.message);
    }
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }

  const today = new Date(now).toISOString().slice(0, 10);
  const weekStart = new Date(now - 6 * 86_400_000).toISOString().slice(0, 10);
  const visitorsByDay = new Map<string, Set<string>>();
  const pages = new Map<string, number>();
  const sources = new Map<string, number>();
  const countries = new Map<string, number>();
  const devices = new Map<string, Set<string>>();
  const firstSeen = new Set<string>();
  let viewsToday = 0;
  let signedInVisits = 0;
  for (const r of rows) {
    const d = r.created_at.slice(0, 10);
    if (!visitorsByDay.has(d)) visitorsByDay.set(d, new Set());
    visitorsByDay.get(d)!.add(r.visitor);
    if (d === today) viewsToday++;
    pages.set(r.path, (pages.get(r.path) ?? 0) + 1);
    // Sources, countries and devices count visits, not page views.
    if (firstSeen.has(r.visitor)) continue;
    firstSeen.add(r.visitor);
    if (r.signed_in) signedInVisits++;
    sources.set(r.referrer_host ?? "Direct or unknown", (sources.get(r.referrer_host ?? "Direct or unknown") ?? 0) + 1);
    if (r.country) countries.set(r.country, (countries.get(r.country) ?? 0) + 1);
    if (!devices.has(r.device)) devices.set(r.device, new Set());
    devices.get(r.device)!.add(r.visitor);
  }
  const visits = (fromDay: string) => [...visitorsByDay.entries()].filter(([d]) => d >= fromDay).reduce((s, [, v]) => s + v.size, 0);
  const total30 = visits(since);
  return {
    ready: true as const,
    today: { visits: visitorsByDay.get(today)?.size ?? 0, page_views: viewsToday },
    last7: visits(weekStart),
    last30: total30,
    page_views_30: rows.length,
    signed_in_share: total30 ? Math.round((signedInVisits / total30) * 100) : 0,
    by_day: Object.fromEntries([...visitorsByDay.entries()].map(([d, v]) => [d, v.size])),
    top_pages: top(pages, 8),
    sources: top(sources, 6),
    countries: top(countries, 6),
    devices: [...devices.entries()].map(([label, v]) => ({ label, value: v.size })).sort((a, b) => b.value - a.value),
  };
}
