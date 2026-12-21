import { z } from "zod";
import { env } from "../config/env.js";
import { HttpError } from "../lib/errors.js";
import { emailLayout, escapeHtml, notifyStaff, sendEmail } from "../lib/notify.js";

// "Create your own Huzzler": a company, school or programme asks for its own branded version. Each
// request goes to the support inbox (reply goes straight to them) and to every admin's
// notifications, which keep the full details, so one of the two failing never loses it.

const line = (max: number) => z.string().trim().max(max);
export const CompanyRequestInput = z.object({
  organisation: line(120).min(2),
  org_type: z.enum(["company", "school", "bootcamp", "ngo_or_government", "other"]),
  name: line(100).min(2),
  email: line(200).email(),
  phone: line(40).optional(),
  people: z.enum(["under_50", "50_200", "200_1000", "over_1000", "not_sure"]),
  features: z.array(line(60)).max(10).default([]),
  timeline: z.enum(["asap", "1_3_months", "3_6_months", "exploring"]),
  budget: line(80).optional(),
  details: line(4000).min(20),
  /** Hidden from people; bots fill it in. */
  website: z.string().max(200).optional(),
});
export type CompanyRequest = z.infer<typeof CompanyRequestInput>;

const words = (s: string) => s.replace(/_/g, " ");

export async function submitCompanyRequest(input: CompanyRequest) {
  const { website, ...r } = input;
  if (website) return { ok: true }; // a bot: look successful, do nothing
  const rows: Array<[string, string]> = [
    ["Organisation", `${r.organisation} (${words(r.org_type)})`],
    ["Contact", `${r.name}, ${r.email}${r.phone ? `, ${r.phone}` : ""}`],
    ["People", words(r.people)],
    ["Wants", r.features.join(", ") || "Not specified"],
    ["Timeline", words(r.timeline)],
    ["Budget", r.budget || "Not specified"],
  ];
  const [mail, saved] = await Promise.all([
    sendEmail(
      env.SUPPORT_EMAIL,
      `[Own Huzzler request] ${r.organisation}`.replace(/[\r\n]+/g, " "),
      emailLayout(
        `${r.organisation} wants their own Huzzler`,
        `<p>${rows.map(([k, v]) => `<b>${k}:</b> ${escapeHtml(v)}`).join("<br/>")}</p><p style="white-space:pre-wrap">${escapeHtml(r.details)}</p><p>Reply to this email to answer ${escapeHtml(r.name)}.</p>`,
      ),
      { replyTo: r.email },
    ),
    notifyStaff("company.request", `Own Huzzler request: ${r.organisation}`, `${rows.slice(1).map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${r.details}`, { request: r }),
  ]);
  if (!mail.ok && !saved) throw new HttpError(503, `We couldn't send your request. Please email ${env.SUPPORT_EMAIL} instead.`, "REQUEST_NOT_SENT");
  return { ok: true };
}
