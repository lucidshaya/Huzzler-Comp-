import { waitUntil } from "@vercel/functions";
import { db } from "./supabase.js";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

// Milestones that also go out by email, so people who aren't signed in don't miss them (offers expire,
// squads start without them). The button opens the page the notification is about.
const MILESTONE_EMAILS: Record<string, { label: string; path: string }> = {
  "onboarding.passed": { label: "See your results", path: "/results" },
  "onboarding.failed": { label: "See your feedback", path: "/results" },
  "offers.new": { label: "See your offers", path: "/opportunities" },
  "offers.expiring": { label: "Choose an offer", path: "/opportunities" },
  "team.placed": { label: "Meet your squad", path: "/workspace?tab=squad" },
  "task.ready": { label: "Start your task", path: "/workspace" },
  "project.result": { label: "See your grades", path: "/workspace" },
  "project.remediation": { label: "Open your workspace", path: "/workspace" },
  "appeal.resolved": { label: "See the answer", path: "/results" },
  "cert.identity": { label: "Verify your identity", path: "/profile" },
  "identity.reviewed": { label: "Open your profile", path: "/profile" },
  "cert.issued": { label: "View your certificate", path: "/certificate" },
  "billing.lapsed": { label: "Renew your plan", path: "/billing" },
};

export async function notify(userId: string, type: string, title: string, body: string, data: Record<string, unknown> = {}) {
  const { error } = await db.from("notifications").insert({ user_id: userId, type, title, body, data });
  if (error) logger.error({ err: error, type }, "notification insert failed");
  const mail = MILESTONE_EMAILS[type];
  if (mail) later(emailUser(userId, title, emailLayout(title, `<p>${escapeHtml(body)}</p>`, { label: mail.label, url: `${env.APP_URL}${mail.path}` })));
}

/** Escapes user-provided text before it goes into an email's HTML. */
export const escapeHtml = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Branded wrapper used by every platform email. `inner` must already be escaped. */
export function emailLayout(title: string, inner: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f7fb;font-family:Inter,Segoe UI,Roboto,Arial,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb">
<tr><td style="background:#00BFFF;padding:20px 28px;color:#fff;font-size:22px;font-weight:800;letter-spacing:-0.5px">Huzzler</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${escapeHtml(title)}</h1>
<div style="font-size:15px;line-height:1.6">${inner}</div>
${cta ? `<p style="margin:24px 0 0"><a href="${escapeHtml(cta.url)}" style="display:inline-block;background:#00BFFF;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px">${escapeHtml(cta.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280">Huzzler · Experience-as-a-service for African tech talent · Questions? Reply to this email or write to ${escapeHtml(env.SUPPORT_EMAIL)}</td></tr>
</table></td></tr></table></body></html>`;
}

const NOT_SET_UP = "Email isn't configured";
export const emailReady = () => Boolean(env.RESEND_API_KEY);

export type MailOpts = { replyTo?: string; text?: string; headers?: Record<string, string> };
export type Outgoing = MailOpts & { to: string; subject: string; html: string };
export type SendResult = { ok: true } | { ok: false; error: string; retryable: boolean; quota?: boolean };

const toResend = (m: Outgoing) => ({ from: env.EMAIL_FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: m.headers, reply_to: m.replyTo ?? env.SUPPORT_EMAIL });

/**
 * One call to Resend. A short rate limit is waited out here; a used-up daily or monthly quota comes
 * back with `quota: true` so the caller can try again much later.
 */
async function resend(path: "/emails" | "/emails/batch", body: unknown, idempotencyKey?: string): Promise<SendResult> {
  const headers: Record<string, string> = { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  try {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(`https://api.resend.com${path}`, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
      if (res.ok) return { ok: true };
      const text = await res.text().catch(() => "");
      const quota = res.status === 429 && /(daily|monthly)_quota_exceeded/.test(text);
      if (res.status === 429 && !quota && attempt < 3) {
        await new Promise((r) => setTimeout(r, Math.min(Number(res.headers.get("retry-after")) || 1, 5) * 1000));
        continue;
      }
      return { ok: false, error: `${res.status}: ${text.slice(0, 300)}`, retryable: res.status === 429 || res.status >= 500, quota };
    }
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message ?? err).slice(0, 300), retryable: true };
  }
}

/**
 * Sends one email through Resend. Returns the outcome instead of throwing, so callers that care
 * (bulk email) can record failures.
 */
export async function deliverEmail(to: string, subject: string, html: string, opts: MailOpts = {}): Promise<SendResult> {
  if (!emailReady()) {
    logger.info({ to, subject }, "email (not sent: RESEND_API_KEY not set)");
    return { ok: false, error: NOT_SET_UP, retryable: false };
  }
  return resend("/emails", toResend({ ...opts, to, subject, html }));
}

/** Sends up to 100 emails in one request. Resend accepts or rejects the batch as a whole. */
export const deliverBatch = (emails: Outgoing[], idempotencyKey: string) => resend("/emails/batch", emails.map(toResend), idempotencyKey);

/** Fire-and-forget email for user-facing actions. Never throws. */
export async function sendEmail(to: string, subject: string, html: string, opts: MailOpts = {}) {
  const r = await deliverEmail(to, subject, html, opts);
  if (!r.ok && r.error !== NOT_SET_UP) logger.error({ error: r.error, subject }, "email send failed");
  return r;
}

export async function emailUser(userId: string, subject: string, html: string) {
  try {
    const { data } = await db.auth.admin.getUserById(userId);
    const to = data.user?.email;
    if (to && !to.endsWith(".invalid")) await sendEmail(to, subject, html); // deleted accounts
  } catch (err) {
    logger.error({ err: String(err), subject }, "emailUser failed");
  }
}

/** Runs slow side effects (emails, staff pings) after the response; on Vercel waitUntil keeps them alive. */
export function later(work: Promise<unknown>) {
  waitUntil(work.catch((err) => logger.error({ err: String(err) }, "background task failed")));
}

/** In-app notification to every active staff member who handles support. */
export async function notifyStaff(type: string, title: string, body: string, data: Record<string, unknown> = {}) {
  const { data: staff } = await db.from("profiles").select("id").in("app_role", ["admin", "moderator"]).is("deleted_at", null);
  if (!staff?.length) return false;
  const { error } = await db.from("notifications").insert(staff.map((s) => ({ user_id: s.id, type, title, body, data })));
  if (error) logger.error({ err: error, type }, "staff notification insert failed");
  return !error;
}
