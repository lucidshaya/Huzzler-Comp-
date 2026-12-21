const HOUR = 3_600_000;

/**
 * When a stand-in's task will be ready. It takes about a day, like a real teammate, so a project
 * isn't over in an afternoon. When the deadline is close it uses at most half the time left (and at
 * least 2 hours), so the people waiting on it still have time to do their part.
 */
export function standinReadyAt(startedAt: string | Date, dueAt: string | Date | null, workHours: number): Date {
  const start = new Date(startedAt).getTime();
  let ms = workHours * HOUR;
  if (dueAt) ms = Math.min(ms, Math.max(2 * HOUR, (new Date(dueAt).getTime() - start) / 2));
  return new Date(start + ms);
}

/** Words that name each role in chat, "@designer" style. The first is the one the @ menu inserts. */
export const ROLE_HANDLES: Record<string, string[]> = {
  product_manager: ["pm", "product"],
  uiux_designer: ["designer", "ux", "ui"],
  software_engineer: ["engineer", "developer", "dev", "swe"],
  qa_engineer: ["qa", "tester"],
  devops_engineer: ["devops", "ops"],
  technical_writer: ["writer", "docs"],
  data_analyst: ["analyst", "data"],
  growth_marketer: ["marketer", "marketing", "growth"],
};

/** The role a message is clearly for: an @ tag first, else its name in plain words ("can the designer…"). */
export function roleMentioned(body: string, roles: string[]): { role: string; tagged: boolean } | null {
  const text = body.toLowerCase();
  const tags = [...text.matchAll(/@([a-z0-9_/-]{2,})/g)].map((m) => m[1]);
  for (const role of roles) if (tags.some((t) => t === role || ROLE_HANDLES[role]?.includes(t))) return { role, tagged: true };
  const spoken = roles.filter((role) => (ROLE_HANDLES[role] ?? []).filter((w) => !["data", "docs", "ops", "growth", "product", "ui"].includes(w)).some((w) => new RegExp(`\\b${w}\\b`).test(text)));
  return spoken.length === 1 ? { role: spoken[0], tagged: false } : null;
}
