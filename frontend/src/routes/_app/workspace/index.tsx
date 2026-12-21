import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  GitBranch,
  IdCard,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  Presentation,
  Star,
  Upload,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { api, API_URL } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { roleName, useMe } from "@/lib/journey";
import { useTeam, useWorkspace, type TeamMember, type WorkspaceTask } from "@/lib/team";
import {
  Card,
  CardTitle,
  EmptyState,
  ErrorNote,
  fmtDate,
  inputCls,
  Notice,
  Pill,
  ScoreBadge,
} from "@/components/app/ui";
import { WorkspaceSkeleton } from "@/components/app/Skeleton";
import { Workstation } from "@/components/app/Workstation";
import { Meetings } from "@/components/app/Meetings";
import { ProjectProgress, WhatsNext } from "@/components/app/ProjectProgress";
import { ProjectBrief } from "@/components/app/ProjectBrief";
import { CheckIn } from "@/components/app/CheckIn";
import { TeamChat } from "@/components/app/TeamChat";
import { SquadPanel } from "@/components/app/SquadPanel";
import { RoleToolkit } from "@/components/app/RoleToolkit";

type Tab = "board" | "squad" | "workstation" | "deliverables";
type Member = TeamMember;

/** Roles that write code: only they see the repository and CI setup. */
const CODE_ROLES = ["software_engineer", "devops_engineer", "qa_engineer"];

export const Route = createFileRoute("/_app/workspace/")({
  validateSearch: z.object({
    tab: z.enum(["board", "squad", "workstation", "deliverables"]).optional(),
  }),
  head: () => ({ meta: [{ title: "Team workspace · Huzzler" }] }),
  component: Workspace,
});

const TABS: Array<{ key: Tab; label: string; icon: LucideIcon }> = [
  { key: "board", label: "Overview", icon: LayoutDashboard },
  { key: "deliverables", label: "My tasks", icon: ListChecks },
  { key: "squad", label: "Chat & squad", icon: MessageSquare },
  { key: "workstation", label: "Tools", icon: Wrench },
];

function Workspace() {
  const { data: me } = useMe();
  const navigate = useNavigate({ from: "/workspace/" });
  const tab = Route.useSearch().tab ?? "board";
  const team = useTeam();
  const ws = useWorkspace();

  useEffect(() => {
    const id = team.data?.team?.id;
    if (!id) return;
    // Live board updates.
    const ch = supabase()
      .channel(`tasks-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "team_tasks" }, () =>
        ws.refetch(),
      )
      .subscribe();
    return () => void supabase().removeChannel(ch);
  }, [team.data?.team?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (team.isLoading || ws.isLoading || !me) return <WorkspaceSkeleton />;
  const placed = me.journey.status === "PLACED" || me.journey.status.startsWith("PROJECT_");
  if (!team.data?.team && placed)
    return (
      <EmptyState
        icon={Users}
        title="Setting up your squad"
        body="You're placed, and we're seating you with your teammates now. This usually takes a few seconds."
        action={
          <button
            onClick={() => {
              void team.refetch();
              void ws.refetch();
            }}
            className="btn-duo !py-2 !px-4 text-sm"
          >
            Try again
          </button>
        }
      />
    );
  if (!team.data?.team)
    return (
      <EmptyState
        icon={Users}
        title="You're not on a team yet"
        body="Accept an opportunity and we'll place you with real teammates straight away."
        action={
          <Link to="/opportunities" className="btn-duo !py-2 !px-4 text-sm">
            View opportunities
          </Link>
        }
      />
    );
  const t = team.data;
  const w = ws.data;
  const lapsed = me.journey.status === "LAPSED";
  const project = w?.project;
  const mine = (w?.tasks ?? []).filter((x) => x.assignee_id === me.user.id);
  const toSubmit = mine.filter((x) => x.status !== "done" && x.status !== "review");
  const allDone = Boolean(w?.tasks.length) && w!.tasks.every((x) => x.status === "done");
  const pastDue = project ? new Date(project.due_at) < new Date() : false;
  const daysLeft = project
    ? Math.ceil((new Date(project.due_at).getTime() - Date.now()) / 86_400_000)
    : 0;

  return (
    <div className="readable flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="text-base font-semibold text-muted-foreground">
          {t.team.persona.name} · Project {project?.level ?? t.team.current_level} of 5
        </div>
        <h1 className="font-display text-3xl font-bold md:text-4xl">
          {project?.template.title ?? t.team.name}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-base font-bold text-primary-foreground">
            <IdCard className="h-5 w-5" /> You're the {roleName(t.myRole)}
          </span>
          {project && (
            <span
              className={`rounded-full px-3.5 py-1.5 text-base font-semibold ${daysLeft <= 3 ? "bg-[color:var(--gold)] text-[#2b2100]" : "bg-muted"}`}
            >
              {daysLeft > 1
                ? `${daysLeft} days left`
                : daysLeft === 1
                  ? "Due tomorrow"
                  : daysLeft === 0
                    ? "Due today"
                    : `Was due ${fmtDate(project.due_at)}`}
            </span>
          )}
        </div>
      </header>
      {lapsed && <Notice tone="warn">Read-only: your plan has lapsed.</Notice>}

      <div
        className="grid grid-cols-4 gap-1 rounded-2xl bg-muted p-1.5"
        role="tablist"
        aria-label="Workspace"
      >
        {TABS.map((x) => {
          const Icon = x.icon;
          const on = tab === x.key;
          return (
            <button
              key={x.key}
              role="tab"
              aria-selected={on}
              onClick={() => navigate({ search: { tab: x.key }, replace: true })}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-[13px] font-bold transition-colors sm:flex-row sm:gap-2 sm:text-base ${on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${on ? "text-primary" : ""}`} />
              <span className="truncate">{x.label}</span>
              {x.key === "deliverables" && toSubmit.length > 0 && (
                <span className="absolute right-1.5 top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground sm:static">
                  {toSubmit.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === "board" && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-6">
            {!w || !project ? (
              <Card>
                <EmptyState icon={LayoutDashboard} title="Your next project is starting soon" />
              </Card>
            ) : (
              <>
                {!lapsed && <WhatsNext team={t} ws={w} myId={me.user.id} />}
                {(allDone || pastDue) && !lapsed && (
                  <PeerReviews
                    projectId={project.id}
                    members={t.members.filter((m) => m.user_id && m.user_id !== me.user.id)}
                  />
                )}
                {project.level === 5 && !lapsed && <DemoDay projectId={project.id} />}
                <ProjectBrief team={t} ws={w} myId={me.user.id} />
                <ProjectProgress team={t} ws={w} myId={me.user.id} />
                {w.results.length > 0 && (
                  <Card>
                    <CardTitle icon={Star}>Your results so far</CardTitle>
                    <div className="flex flex-wrap gap-3">
                      {w.results.map((r, i) => (
                        <span
                          key={r.project_instance_id}
                          className="flex items-center gap-2 text-base font-semibold"
                        >
                          Project {i + 1} <ScoreBadge score={r.total} />
                        </span>
                      ))}
                    </div>
                  </Card>
                )}
              </>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-6 max-lg:order-first">
            {project && !lapsed && (
              <CheckIn checkedIn={w!.checkedInToday} availability={w!.availability ?? null} />
            )}
            <div className="hidden flex-col gap-6 lg:flex">
              {!lapsed && <RoleToolkit role={t.myRole} />}
              {project && CODE_ROLES.includes(t.myRole) && (
                <CiInfo projectId={project.id} repoUrl={project.repo_url} />
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "deliverables" && <MyTasks tasks={mine} all={w?.tasks ?? []} readOnly={lapsed} />}

      {tab === "squad" && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-6">
            <TeamChat teamId={t.team.id} members={t.members} myId={me.user.id} readOnly={lapsed} />
            {project && (
              <details className="group">
                <summary className="card-duo flex cursor-pointer list-none items-center gap-3 p-5 text-base font-bold [&::-webkit-details-marker]:hidden">
                  <FileText className="h-5 w-5 text-primary" /> Meeting notes
                  <span className="ml-auto text-sm font-semibold text-primary group-open:hidden">
                    Open
                  </span>
                </summary>
                <div className="mt-4">
                  <Meetings readOnly={lapsed} />
                </div>
              </details>
            )}
          </div>
          <SquadPanel members={t.members} myId={me.user.id} readOnly={lapsed} />
        </div>
      )}

      {tab === "workstation" &&
        (lapsed ? (
          <Notice tone="warn">
            Your tools are paused while your plan is lapsed. Renew in Billing to keep building.
          </Notice>
        ) : (
          <div className="flex flex-col gap-6">
            <Workstation />
            <div className="grid gap-6 md:grid-cols-2 lg:hidden">
              <RoleToolkit role={t.myRole} />
              {project && CODE_ROLES.includes(t.myRole) && (
                <CiInfo projectId={project.id} repoUrl={project.repo_url} />
              )}
            </div>
          </div>
        ))}
    </div>
  );
}

/** Everything this person has to do, with one obvious button on each. */
function MyTasks({
  tasks,
  all,
  readOnly,
}: {
  tasks: WorkspaceTask[];
  all: WorkspaceTask[];
  readOnly: boolean;
}) {
  if (!tasks.length)
    return (
      <Card>
        <EmptyState icon={ListChecks} title="No tasks for you yet" />
      </Card>
    );
  const status = new Map(all.map((t) => [t.id, t.status]));
  return (
    <ul className="flex flex-col gap-4">
      {tasks.map((t) => {
        const done = t.status === "done";
        const sent = t.status === "review";
        const waiting = (t.depends_on ?? []).some((d) => status.has(d) && status.get(d) !== "done");
        return (
          <li
            key={t.id}
            className={`card-duo flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${done ? "border-[#15803d]/50" : ""}`}
          >
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${done ? "bg-[#15803d] text-white" : "bg-primary/15 text-primary"}`}
            >
              {done ? <CheckCircle2 className="h-6 w-6" /> : <ListChecks className="h-6 w-6" />}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold leading-snug">{t.title}</h2>
              {t.description && (
                <p className="mt-1 line-clamp-2 text-base text-muted-foreground">{t.description}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Pill tone={done ? "green" : sent || waiting ? "gold" : "primary"}>
                  {done
                    ? "Done"
                    : sent
                      ? "Being checked"
                      : waiting
                        ? "Waiting for a teammate"
                        : "Ready to work on"}
                </Pill>
                {!done && t.due_at && <span>Due {fmtDate(t.due_at)}</span>}
                {t.checklist && !done && (
                  <span className="text-muted-foreground">
                    {t.checklist.done} of {t.checklist.total} steps done
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <Link
                to="/workspace/task/$taskId"
                params={{ taskId: t.id }}
                className={done || sent || readOnly ? "btn-duo-outline !py-2.5" : "btn-duo !py-2.5"}
              >
                {done || sent ? "See it" : "Open task"} <ArrowRight className="h-4 w-4" />
              </Link>
              {!done && !sent && !waiting && !readOnly && (
                <Link
                  to="/workspace/task/$taskId"
                  params={{ taskId: t.id }}
                  hash="submit"
                  className="btn-duo-outline !py-2.5"
                >
                  <Upload className="h-4 w-4" /> Hand it in
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const DIMENSIONS = ["communication", "quality", "reliability", "collaboration"] as const;

function PeerReviews({ projectId, members }: { projectId: string; members: Member[] }) {
  const qc = useQueryClient();
  const done = useQuery({
    queryKey: ["peer", projectId],
    queryFn: () => api<string[]>(`/projects/${projectId}/peer-reviews`),
  });
  const todo = members.filter((m) => !(done.data ?? []).includes(m.user_id!));
  const [ratings, setRatings] = useState<Record<string, Record<string, number>>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: () =>
      api(`/projects/${projectId}/peer-reviews`, {
        body: {
          reviews: todo
            .filter((x) => DIMENSIONS.every((d) => ratings[x.user_id!]?.[d]))
            .map((x) => ({
              reviewee_id: x.user_id,
              ratings: ratings[x.user_id!],
              comment: comments[x.user_id!] || undefined,
            })),
        },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["peer", projectId] }),
  });
  if (!todo.length)
    return <Notice tone="success">Thanks — your peer reviews for this project are in.</Notice>;
  return (
    <Card>
      <CardTitle icon={Star}>Peer reviews</CardTitle>
      <p className="mb-3 text-sm text-muted-foreground">
        Rate each teammate 1–5. Reviews are private; the highest and lowest are trimmed when there
        are 4 or more.
      </p>
      <div className="flex flex-col gap-4">
        {todo.map((x) => (
          <div key={x.id} className="rounded-xl border border-border p-3">
            <div className="font-display text-sm font-bold">
              {x.profile?.full_name ?? "Teammate"}{" "}
              <span className="font-normal text-muted-foreground">· {roleName(x.role_id)}</span>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {DIMENSIONS.map((d) => (
                <div key={d} className="flex items-center justify-between gap-2 text-sm">
                  <span className="capitalize">{d}</span>
                  <span className="flex gap-1" role="radiogroup" aria-label={`${d} rating`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        role="radio"
                        aria-checked={ratings[x.user_id!]?.[d] === n}
                        aria-label={`${n}`}
                        type="button"
                        onClick={() =>
                          setRatings({
                            ...ratings,
                            [x.user_id!]: { ...ratings[x.user_id!], [d]: n },
                          })
                        }
                        className={`h-7 w-7 rounded-md text-xs font-bold ${(ratings[x.user_id!]?.[d] ?? 0) >= n ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                      >
                        {n}
                      </button>
                    ))}
                  </span>
                </div>
              ))}
            </div>
            <input
              className={`${inputCls} mt-2 !py-2 text-sm`}
              placeholder="Optional comment"
              value={comments[x.user_id!] ?? ""}
              onChange={(e) => setComments({ ...comments, [x.user_id!]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <ErrorNote error={m.error} />
      <button
        onClick={() => m.mutate()}
        disabled={
          m.isPending || !todo.some((x) => DIMENSIONS.every((d) => ratings[x.user_id!]?.[d]))
        }
        className="btn-duo mt-3 !py-2 text-sm disabled:opacity-50"
      >
        Submit reviews
      </button>
    </Card>
  );
}

function DemoDay({ projectId }: { projectId: string }) {
  const [summary, setSummary] = useState("");
  const [video, setVideo] = useState("");
  const m = useMutation({
    mutationFn: () =>
      api(`/projects/${projectId}/demo`, { body: { summary, video_url: video || undefined } }),
  });
  return (
    <Card>
      <CardTitle icon={Presentation}>Demo day</CardTitle>
      {m.isSuccess ? (
        <Notice tone="success">
          Demo summary submitted. It's graded against the demo rubric and reviewed by your peers and
          a Huzzler admin.
        </Notice>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
          className="flex flex-col gap-2"
        >
          <p className="text-sm text-muted-foreground">
            Write a summary of what <b>you</b> owned and delivered in the capstone, key decisions,
            and what you learned. Add a link to your demo recording.
          </p>
          <textarea
            rows={8}
            className={inputCls}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="100+ characters"
            required
            minLength={100}
          />
          <input
            type="url"
            className={`${inputCls} !py-2`}
            value={video}
            onChange={(e) => setVideo(e.target.value)}
            placeholder="Recording link (YouTube, Loom, Drive)"
          />
          <ErrorNote error={m.error} />
          <button
            disabled={m.isPending || summary.length < 100}
            className="btn-duo self-end !py-2 text-sm disabled:opacity-50"
          >
            Submit demo
          </button>
        </form>
      )}
    </Card>
  );
}

function CiInfo({ projectId, repoUrl }: { projectId: string; repoUrl: string | null }) {
  const [show, setShow] = useState(false);
  const ci = useQuery({
    queryKey: ["ci", projectId],
    queryFn: () => api<{ endpoint: string; token: string }>(`/projects/${projectId}/ci`),
    enabled: show,
  });
  return (
    <div className="card-duo p-5 text-sm">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <GitBranch className="h-5 w-5 text-primary" /> Team repository
      </h2>
      {repoUrl ? (
        <a
          href={repoUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 block break-all text-base font-semibold text-primary underline"
        >
          {repoUrl.replace(/^https?:\/\//, "")}
        </a>
      ) : (
        <p className="mt-1 text-base text-muted-foreground">Share your GitHub link in chat.</p>
      )}
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="mt-3 text-sm font-bold text-primary hover:underline"
      >
        {show ? "Hide test reporting" : "Set up test reporting"}
      </button>
      {show && ci.data && (
        <p className="mt-2 break-all text-muted-foreground">
          Post acceptance-test results from GitHub Actions to{" "}
          <code>{`${API_URL}${ci.data.endpoint}`}</code> with JSON{" "}
          <code>{`{"token":"${ci.data.token}","passed":N,"total":M}`}</code>. Keep the token in your
          repo's secrets.
        </p>
      )}
    </div>
  );
}
