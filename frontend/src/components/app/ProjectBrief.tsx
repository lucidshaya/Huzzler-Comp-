import { useCallback, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  Compass,
  Flag,
  GraduationCap,
  Lightbulb,
  Map as MapIcon,
  Scale,
  Upload,
  Users,
} from "lucide-react";
import { roleName } from "@/lib/journey";
import { memberName, type TeamData, type WorkspaceData } from "@/lib/team";
import { Card, fmtDate, Pill } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";

type Team = NonNullable<TeamData>;
type Workspace = NonNullable<WorkspaceData>;

/** The first couple of sentences, whole. */
function opening(text: string, max = 260) {
  const parts = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [text];
  let out = "";
  for (const s of parts.slice(0, 2)) if (!out || out.length + s.length <= max) out += s;
  return out.trim();
}

/** The short brief: what, your job, by when. The full one opens in a pop-up. */
export function ProjectBrief({ team, ws, myId }: { team: Team; ws: Workspace; myId: string }) {
  const [open, setOpen] = useState(false);
  const project = ws.project!;
  const mine = ws.tasks.filter((t) => t.assignee_id === myId);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Card>
      <h2 className="font-display text-xl font-bold">The short brief</h2>
      <p className="mt-2 text-[17px] leading-relaxed">{opening(project.template.brief)}</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-primary/10 p-4">
          <dt className="text-sm font-semibold text-muted-foreground">
            Your job as {roleName(team.myRole)}
          </dt>
          <dd className="mt-1 text-base font-bold leading-snug">
            {mine.length
              ? mine.map((t) => t.title).join(", then ")
              : "Ask your PM how you can help"}
          </dd>
        </div>
        <div className="rounded-xl bg-muted/60 p-4">
          <dt className="text-sm font-semibold text-muted-foreground">Finish by</dt>
          <dd className="mt-1 text-base font-bold leading-snug">{fmtDate(project.due_at)}</dd>
        </div>
      </dl>
      <button type="button" onClick={() => setOpen(true)} className="btn-duo-outline mt-4 !py-2.5">
        <BookOpen className="h-5 w-5" /> Read the full brief
      </button>
      {open && (
        <Modal
          wide
          title={project.template.title}
          subtitle={`Project ${project.level} of 5 · due ${fmtDate(project.due_at)}`}
          onClose={close}
        >
          <FullBrief team={team} ws={ws} myId={myId} />
        </Modal>
      )}
    </Card>
  );
}

/**
 * The full project brief. Three plain answers stay open: what you're building, what your job
 * is, and when you're finished. Everything else is one click away.
 */
function FullBrief({ team, ws, myId }: { team: Team; ws: Workspace; myId: string }) {
  const project = ws.project!;
  const g = ws.guide;
  const persona = team.team.persona;
  const level = project.level;

  const taskById = new Map(ws.tasks.map((t) => [t.id, t]));
  const owner = (t: (typeof ws.tasks)[number]) => {
    const m = team.members.find(
      (x) => x.id === t.assignee_member_id || (t.assignee_id && x.user_id === t.assignee_id),
    );
    return t.assignee_id === myId ? "you" : memberName(m);
  };
  const mine = ws.tasks.filter((t) => t.assignee_id === myId);

  return (
    <div className="[&>details:first-child]:mt-0 [&>details:first-child]:border-0 [&>details:first-child]:pt-0">
      <Section icon={Compass} title="What you're building" open>
        <p className="whitespace-pre-line text-base leading-7">{project.template.brief}</p>
      </Section>

      <Section icon={Users} title={`Your job: ${roleName(team.myRole)}`} open>
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No tasks are assigned to you in this project yet. Ask your PM in Squad chat how you can
            help.
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {mine.map((t) => {
              const waitsOn = (t.depends_on ?? [])
                .map((id) => taskById.get(id))
                .filter((x): x is NonNullable<typeof x> => Boolean(x));
              const feeds = ws.tasks.filter((x) => (x.depends_on ?? []).includes(t.id));
              return (
                <li key={t.id} className="rounded-xl border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to="/workspace/task/$taskId"
                      params={{ taskId: t.id }}
                      className="font-display text-sm font-bold hover:text-primary"
                    >
                      {t.title}
                    </Link>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      {t.checklist && (
                        <Pill tone={t.checklist.done === t.checklist.total ? "green" : "muted"}>
                          {t.checklist.done}/{t.checklist.total} steps
                        </Pill>
                      )}
                      Due {fmtDate(t.due_at)}
                    </span>
                  </div>
                  {t.description && (
                    <p className="mt-1.5 text-[15px] leading-relaxed">{t.description}</p>
                  )}
                  {waitsOn.length > 0 && (
                    <p className="mt-2 text-sm">
                      <b>You need first:</b>{" "}
                      {waitsOn
                        .map(
                          (x) => `${x.title} (${owner(x)}${x.status === "done" ? ", ready" : ""})`,
                        )
                        .join(", ")}
                    </p>
                  )}
                  {feeds.length > 0 && (
                    <p className="mt-1 text-sm">
                      <b>Then it goes to:</b>{" "}
                      {feeds.map((x) => `${owner(x)} for ${x.title}`).join(", ")}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Section>

      {g && (
        <Section icon={Flag} title="You're finished when" open>
          <ul className="flex flex-col gap-2.5">
            {g.done.map((d) => (
              <li key={d} className="flex gap-2.5 text-base">
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-primary" />
                {d}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {g && (
        <Section icon={GraduationCap} title="What you'll learn">
          <p className="text-[15px] leading-relaxed">{g.purpose}</p>
          <div className="mt-3">
            <Bullets items={g.goals} />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {g.skills.map((x) => (
              <Pill key={x}>{x}</Pill>
            ))}
          </div>
        </Section>
      )}

      <Section icon={Building2} title={`About ${persona.name}`}>
        <p className="text-[15px] leading-relaxed">{persona.mission}</p>
        {persona.product_brief && (
          <p className="mt-1 text-[15px] leading-relaxed">{persona.product_brief}</p>
        )}
        {persona.culture && (
          <p className="mt-1 text-sm text-muted-foreground">How they work: {persona.culture}</p>
        )}
      </Section>

      {g && (
        <Section icon={MapIcon} title="The plan, step by step">
          <ol className="flex flex-col gap-2">
            {ws.milestones.map((m, i) => {
              const phase = g.phases.find((p) => p.milestone === m.key) ?? g.phases[i];
              return (
                <li key={m.id} className="rounded-lg border border-border px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      {i + 1}. {m.title}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      by {fmtDate(m.due_at)}
                      <Pill tone={m.status === "open" ? "muted" : "green"}>
                        {m.status === "open" ? "open" : "done"}
                      </Pill>
                    </span>
                  </div>
                  {phase && <p className="mt-1 text-sm text-muted-foreground">{phase.what}</p>}
                </li>
              );
            })}
          </ol>
          <div className="mt-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Every day
          </div>
          <Bullets items={g.teamwork} />
        </Section>
      )}

      {g && (
        <Section icon={Upload} title="How to submit your work">
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-relaxed">
            {g.how_to_submit.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Section>
      )}

      {g && (
        <Section icon={Scale} title="How it's graded">
          <Bullets items={g.grading} />
          <p className="mt-2 text-sm">
            You need <b>{g.pass_mark}%</b> overall to pass the project.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{g.after}</p>
        </Section>
      )}

      {g && (
        <Section icon={Lightbulb} title="Tips for this project">
          <Bullets items={g.tips} />
        </Section>
      )}

      {(ws.roadmap?.length ?? 0) > 0 && (
        <Section icon={ClipboardCheck} title="Your five projects">
          <ol className="flex flex-col gap-2">
            {ws.roadmap!.map((r) => {
              const now = r.level === level;
              return (
                <li
                  key={r.level}
                  className={`flex gap-3 rounded-lg border px-3 py-2 ${now ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  {r.level < level ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand-green)]" />
                  ) : now ? (
                    <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {r.level}. {r.title}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {r.length_days} days
                        {now && <Pill tone="primary">Now</Pill>}
                      </span>
                    </div>
                    {r.level >= level && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{r.brief}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-xs text-muted-foreground">
            Each project builds on the last, with the same squad. Pass all five at{" "}
            {g?.pass_mark ?? 70}% or more to earn your certificate.
          </p>
        </Section>
      )}
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  open,
  children,
}: {
  icon: typeof Flag;
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group mt-4 border-t border-border pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-display text-base font-bold [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" /> {title}
        </span>
        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}
