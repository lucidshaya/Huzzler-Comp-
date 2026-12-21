import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Circle,
  Hourglass,
  Lock,
  MessageSquare,
  PartyPopper,
  Play,
  Video,
} from "lucide-react";
import { roleName } from "@/lib/journey";
import { memberName, type TeamData, type WorkspaceData, type WorkspaceTask } from "@/lib/team";
import { Card, fmtDate } from "@/components/app/ui";
import { CallButton } from "@/components/app/VoiceCall";

type Team = NonNullable<TeamData>;
type Workspace = NonNullable<WorkspaceData>;

/** "today, around 18:00" / "tomorrow, around 10:00" / "on 4 Jan" */
export function readyWhen(iso: string) {
  const at = new Date(iso);
  if (at.getTime() <= Date.now()) return "any moment now";
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(at) - day(new Date())) / 86_400_000);
  const time = at.toLocaleTimeString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (days === 0) return `today, around ${time}`;
  if (days === 1) return `tomorrow, around ${time}`;
  return `on ${fmtDate(iso)}`;
}

function helpers(team: Team, ws: Workspace, myId: string) {
  const byId = new Map(ws.tasks.map((t) => [t.id, t]));
  const owner = (t: WorkspaceTask) => {
    if (t.assignee_id === myId) return "You";
    const m = team.members.find(
      (x) => x.id === t.assignee_member_id || (t.assignee_id && x.user_id === t.assignee_id),
    );
    return m?.is_standin ? "AI teammate" : memberName(m).split(" ")[0];
  };
  const waitsOn = (t: WorkspaceTask) =>
    (t.depends_on ?? [])
      .map((id) => byId.get(id))
      .filter((x): x is WorkspaceTask => Boolean(x && x.status !== "done"));
  /** Everything unfinished that has to happen first, in the order it will happen. */
  const chain = (t: WorkspaceTask, seen = new Set<string>()): WorkspaceTask[] =>
    waitsOn(t).flatMap((d) => {
      if (seen.has(d.id)) return [];
      seen.add(d.id);
      return [...chain(d, seen), d];
    });
  return { owner, waitsOn, chain };
}

function stateOf(t: WorkspaceTask, waiting: boolean) {
  if (t.status === "done") return { label: "Done", kind: "done" as const };
  if (t.status === "review") return { label: "Handed in, being checked", kind: "active" as const };
  if (waiting) return { label: "Waiting", kind: "waiting" as const };
  if (t.ready_at) return { label: `Ready ${readyWhen(t.ready_at)}`, kind: "active" as const };
  if (t.status === "in_progress") return { label: "Working on it", kind: "active" as const };
  return { label: "Not started", kind: "todo" as const };
}

/** Whose turn it is: your next task, or who you're waiting for and when to come back. */
export function WhatsNext({
  team,
  ws,
  myId,
  taskId,
}: {
  team: Team;
  ws: Workspace;
  myId: string;
  /** On a task page: only talk about this task, and stay quiet when it's ready to start. */
  taskId?: string;
}) {
  const { owner, waitsOn, chain } = helpers(team, ws, myId);
  const open = ws.tasks.filter(
    (t) =>
      t.assignee_id === myId &&
      t.status !== "done" &&
      t.status !== "review" &&
      (!taskId || t.id === taskId),
  );
  const ready = open.find((t) => waitsOn(t).length === 0);
  if (taskId && (ready || !open.length)) return null;

  if (ready)
    return (
      <section className="card-duo flex flex-wrap items-center gap-4 border-2 border-primary bg-primary/10 p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Play className="h-6 w-6" />
        </span>
        <div className="min-w-[60%] flex-1 sm:min-w-0">
          <h2 className="font-display text-lg font-bold">It's your turn</h2>
          <p className="text-base">
            {ready.status === "in_progress" ? "Keep going with" : "Start"} <b>{ready.title}</b>.
            {ready.due_at && ` Due ${fmtDate(ready.due_at)}.`}
          </p>
        </div>
        <Link
          to="/workspace/task/$taskId"
          params={{ taskId: ready.id }}
          className="btn-duo w-full sm:w-auto"
        >
          Open task <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    );

  // Nothing of mine is ready: show what's being worked on (mine if I'm waiting, else the squad's).
  const target = open[0];
  const others = target
    ? chain(target)
    : ws.tasks.filter((t) => t.status !== "done" && t.assignee_id !== myId);
  const active = others.filter((t) => waitsOn(t).length === 0);
  const first = active[0];
  if (!first)
    return ws.tasks.length > 0 && ws.tasks.every((t) => t.status === "done") ? (
      <section className="card-duo flex items-center gap-4 border-2 border-[color:var(--brand-green)] p-5">
        <PartyPopper className="h-8 w-8 shrink-0 text-[color:var(--brand-green-deep)] dark:text-[color:var(--brand-green)]" />
        <div>
          <h2 className="font-display text-lg font-bold">Every task is done</h2>
          <p className="text-base">Review your teammates below to get your results.</p>
        </div>
      </section>
    ) : null;

  const role = roleName(first.role_id);
  const headline =
    first.status === "review"
      ? `The ${role}'s work is being checked`
      : first.status === "in_progress"
        ? `The ${role} is working on it`
        : `It's the ${role}'s turn`;
  const comeBack = first.ready_at
    ? `Ready ${readyWhen(first.ready_at)}. Come back then.`
    : first.status === "review"
      ? "This is usually quick."
      : first.due_at
        ? `Due ${fmtDate(first.due_at)}. Come back tomorrow to check.`
        : "Come back tomorrow to check.";
  return (
    <section className="card-duo border-2 border-[color:var(--gold)] bg-[color:var(--gold)]/10 p-5">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[color:var(--gold)] text-[#2b2100]">
          <Hourglass className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold">{headline}</h2>
          <p className="text-base">
            <b>{first.title}</b> ({owner(first)}). {comeBack}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {target
              ? `You can start "${target.title}" once ${others.length === 1 ? "this is" : "these are"} done. We'll notify you.`
              : "You've handed in all your work. The rest of the squad is finishing theirs."}
          </p>
          {target && others.length > 1 && (
            <ol className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              {others.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <span className="rounded-lg border border-border bg-card px-2.5 py-1 font-semibold">
                    {roleName(t.role_id)}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </li>
              ))}
              <li className="rounded-lg bg-primary px-2.5 py-1 font-bold text-primary-foreground">
                You
              </li>
            </ol>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              to="/workspace"
              search={{ tab: "squad" }}
              className="btn-duo-outline !px-4 !py-2 text-sm"
            >
              <MessageSquare className="h-4 w-4" /> Message the squad
            </Link>
            {!first.assignee_id && (
              <CallButton roleId={first.role_id} label={`Call the ${roleName(first.role_id)}`} />
            )}
            {first.assignee_id && (
              <a
                href="https://meet.google.com/new"
                target="_blank"
                rel="noreferrer"
                className="btn-duo-outline !px-4 !py-2 text-sm"
              >
                <Video className="h-4 w-4" /> Start a call
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Every task in the project, stage by stage. Ticks itself as work comes in. */
export function ProjectProgress({ team, ws, myId }: { team: Team; ws: Workspace; myId: string }) {
  const { owner, waitsOn } = helpers(team, ws, myId);
  const known = new Set(ws.milestones.map((m) => m.id));
  const loose = ws.tasks.filter((t) => !t.milestone_id || !known.has(t.milestone_id));
  const stages = [
    ...ws.milestones.map((m) => ({
      id: m.id,
      title: m.title,
      due: m.due_at as string | null,
      tasks: ws.tasks.filter((t) => t.milestone_id === m.id),
    })),
    { id: "other", title: "Other tasks", due: null, tasks: loose },
  ].filter((s) => s.tasks.length);
  const done = ws.tasks.filter((t) => t.status === "done").length;
  const total = ws.tasks.length;
  if (!total) return null;
  const pct = Math.round((done / total) * 100);
  const current = stages.find((s) => s.tasks.some((t) => t.status !== "done"))?.id;
  return (
    <Card>
      <div className="flex items-center gap-5">
        <div
          className="grid h-20 w-20 shrink-0 place-items-center rounded-full"
          style={{
            background: `conic-gradient(#22a34a ${pct * 3.6}deg, var(--muted) 0deg)`,
          }}
          role="progressbar"
          aria-label="Project progress"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="grid h-[3.75rem] w-[3.75rem] place-items-center rounded-full bg-card font-display text-lg font-bold">
            {pct}%
          </span>
        </div>
        <div>
          <h2 className="font-display text-xl font-bold">Project progress</h2>
          <p className="text-base text-muted-foreground">
            {total === done
              ? "Everything is finished."
              : `${done} of ${total} tasks done. ${total - done} to go.`}
          </p>
        </div>
      </div>
      <ol className="mt-6 flex flex-col">
        {stages.map((s, i) => {
          const n = s.tasks.filter((t) => t.status === "done").length;
          const complete = n === s.tasks.length;
          const now = s.id === current;
          return (
            <li key={s.id} className="relative pb-5 pl-12 last:pb-0">
              {i < stages.length - 1 && (
                <span
                  aria-hidden
                  className={`absolute bottom-0 left-[17px] top-9 w-0.5 ${complete ? "bg-[#15803d]" : "bg-border"}`}
                />
              )}
              <span
                aria-hidden
                className={`absolute left-0 top-0 grid h-9 w-9 place-items-center rounded-full text-base font-bold ${complete ? "bg-[#15803d] text-white" : now ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
              >
                {complete ? <Check className="h-5 w-5" strokeWidth={3} /> : i + 1}
              </span>
              <details open={now || (!current && i === stages.length - 1)} className="group">
                <summary className="flex min-h-9 cursor-pointer list-none flex-wrap items-center gap-x-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-lg font-bold">{s.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {complete
                      ? "Done"
                      : `${n} of ${s.tasks.length} done${s.due ? ` · by ${fmtDate(s.due)}` : ""}`}
                  </span>
                  <ChevronDown className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <ul className="mt-3 flex flex-col gap-2">
                  {s.tasks.map((t) => {
                    const mine = t.assignee_id === myId;
                    const st = stateOf(t, waitsOn(t).length > 0);
                    return (
                      <li key={t.id}>
                        <Link
                          to="/workspace/task/$taskId"
                          params={{ taskId: t.id }}
                          className={`flex items-center gap-3 rounded-xl border-2 p-3 transition-colors hover:border-primary ${mine ? "border-primary bg-primary/5" : "border-border"}`}
                        >
                          <StateIcon kind={st.kind} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-base font-semibold leading-snug">
                              {t.title}
                            </span>
                            <span className="block text-sm text-muted-foreground">
                              {roleName(t.role_id)} · {owner(t)}
                            </span>
                            <span className="block text-sm font-semibold sm:hidden">
                              {st.label}
                            </span>
                          </span>
                          <span className="hidden max-w-[12rem] shrink-0 text-right text-sm font-semibold sm:block">
                            {st.label}
                          </span>
                          {mine && (
                            <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
                              You
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function StateIcon({ kind }: { kind: "done" | "active" | "waiting" | "todo" }) {
  const box = "grid h-8 w-8 shrink-0 place-items-center rounded-lg";
  if (kind === "done")
    return (
      <span className={`${box} bg-[#15803d] text-white`}>
        <Check className="h-5 w-5" strokeWidth={3} />
      </span>
    );
  if (kind === "active")
    return (
      <span className={`${box} bg-[color:var(--gold)] text-[#2b2100]`}>
        <Hourglass className="h-4 w-4" />
      </span>
    );
  if (kind === "waiting")
    return (
      <span className={`${box} bg-muted text-muted-foreground ring-1 ring-border`}>
        <Lock className="h-4 w-4" />
      </span>
    );
  return (
    <span className={`${box} text-muted-foreground ring-2 ring-border`}>
      <Circle className="h-4 w-4" />
    </span>
  );
}
