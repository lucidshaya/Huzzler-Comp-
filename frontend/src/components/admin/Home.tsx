import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ExternalLink, IdCard, Kanban, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { roleName } from "@/lib/journey";
import { Card, CardTitle, ErrorNote, fmtDateTime } from "@/components/app/ui";
import { TableSkeleton } from "@/components/app/Skeleton";
import { hzToast } from "@/components/app/Toast";
import { hzPrompt } from "@/components/app/Dialogs";
import { DailyColumns, HBars, Kpi } from "./charts";

type Home = {
  full_name: string | null;
  staff_title: string | null;
  role: string;
  cards: Array<{ key: string; label: string; value: number; tab: string }>;
};

const ROLE_INTRO: Record<string, string> = {
  admin: "Everything that needs a decision today, across the platform.",
  moderator: "Reports to answer, onboarding answers to grade and appeals to settle.",
  content_reviewer:
    "Tests and listings waiting for approval, and questions the help bot couldn't answer.",
  partnerships: "Opportunity listings and the offers learners are deciding on.",
};

/** Each staff member's own dashboard: the queues their role is responsible for. */
export function HomeTab({ go }: { go: (tab: string) => void }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "home"],
    queryFn: () => api<Home>("/admin/home"),
    refetchInterval: 60_000,
  });
  if (isLoading) return <TableSkeleton rows={3} cols={3} />;
  if (!data) return <ErrorNote error={error} onRetry={() => refetch()} />;
  const first = data.full_name?.split(" ")[0] ?? "there";
  // "aipm:<tab>" opens the AI PM portal; "home#<id>" scrolls to a section on this page.
  const open = (tab: string) => {
    if (tab.startsWith("aipm:")) window.location.href = `/aipm?tab=${tab.slice(5)}`;
    else if (tab.startsWith("home#"))
      document.getElementById(tab.slice(5))?.scrollIntoView({ behavior: "smooth" });
    else go(tab);
  };
  const seesIds = data.role === "admin" || data.role === "moderator";
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="card-duo relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative">
          <div className="text-xs font-bold uppercase tracking-widest text-primary">
            {data.staff_title ?? data.role.replace("_", " ")}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
            Welcome back, {first}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {ROLE_INTRO[data.role] ?? ROLE_INTRO.admin}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.cards.map((c) => (
          <button
            key={c.key}
            onClick={() => open(c.tab)}
            className="card-duo group flex flex-col gap-2 p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40"
          >
            <span className="font-display text-3xl font-bold tracking-tight">
              {c.value.toLocaleString()}
            </span>
            <span className="text-sm font-semibold text-muted-foreground">{c.label}</span>
            <span className="mt-auto inline-flex items-center gap-1 text-xs font-bold text-primary">
              Open{" "}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        ))}
      </div>
      {data.role === "admin" && <SiteVisits />}
      {seesIds && <IdChecks />}
      {data.role === "admin" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href="/aipm?tab=ai"
            className="card-duo flex items-center gap-3 p-4 hover:border-primary/40"
          >
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="text-sm">
              <b>See how the AI thinks</b>
              <span className="block text-xs text-muted-foreground">
                Squad matching, grading and briefs, step by step.
              </span>
            </span>
          </a>
          <a
            href="/aipm?tab=grading"
            className="card-duo flex items-center gap-3 p-4 hover:border-primary/40"
          >
            <Kanban className="h-5 w-5 text-primary" />
            <span className="text-sm">
              <b>Project grading</b>
              <span className="block text-xs text-muted-foreground">
                Deliverables and demo day, in the AI PM portal.
              </span>
            </span>
          </a>
        </div>
      )}
    </div>
  );
}

type Visits =
  | { ready: false }
  | {
      ready: true;
      today: { visits: number; page_views: number };
      last7: number;
      last30: number;
      page_views_30: number;
      signed_in_share: number;
      by_day: Record<string, number>;
      top_pages: Array<{ label: string; value: number }>;
      sources: Array<{ label: string; value: number }>;
      countries: Array<{ label: string; value: number }>;
      devices: Array<{ label: string; value: number }>;
    };

const PAGE_NAMES: Record<string, string> = {
  "/": "Home page",
  "/auth": "Sign in / sign up",
  "/begin": "Begin",
  "/dashboard": "Dashboard",
  "/for-companies": "For companies",
  "/certificate": "Certificate",
  "/opportunities": "Opportunities",
  "/billing": "Billing",
  "/u/:username": "Public profiles",
  "/verify/:id": "Certificate checks",
};
const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};
const SOURCES: Array<[RegExp, string]> = [
  [/(^|\.)google\./, "Google"],
  [/^(t\.co|x\.com|twitter\.com)$/, "X (Twitter)"],
  [/instagram\.com$/, "Instagram"],
  [/(facebook\.com|fb\.com)$/, "Facebook"],
  [/linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/tiktok\.com$/, "TikTok"],
  [/bing\.com$/, "Bing"],
];
const sourceName = (host: string) => SOURCES.find(([re]) => re.test(host))?.[1] ?? host;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Site visits over the last 30 days. A visit is one person on one day; page views count every page. */
function SiteVisits() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "visits"],
    queryFn: () => api<Visits>("/admin/visits"),
    refetchInterval: 5 * 60_000,
  });
  if (isLoading) return <TableSkeleton rows={2} cols={4} />;
  if (!data) return <ErrorNote error={error} onRetry={() => refetch()} />;
  if (!data.ready)
    return (
      <Card>
        <CardTitle>Site visits</CardTitle>
        <p className="text-sm text-muted-foreground">
          Visit counting is installed but its database table isn&apos;t set up yet. Run{" "}
          <code className="break-all">
            backend/supabase/migrations/20261223000001_site_visits.sql
          </code>{" "}
          in the Supabase SQL editor and visits start showing here.
        </p>
      </Card>
    );
  return (
    <section className="flex flex-col gap-3" aria-labelledby="site-visits">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="site-visits" className="font-display text-lg font-bold tracking-tight">
          Site visits
        </h2>
        <span className="text-xs text-muted-foreground">
          One person on one day is one visit · bots and staff pages left out
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Today"
          value={data.today.visits.toLocaleString()}
          sub={`${data.today.page_views.toLocaleString()} page views`}
        />
        <Kpi label="Last 7 days" value={data.last7.toLocaleString()} sub="visits" />
        <Kpi
          label="Last 30 days"
          value={data.last30.toLocaleString()}
          sub={`${data.page_views_30.toLocaleString()} page views`}
        />
        <Kpi label="Signed in" value={`${data.signed_in_share}%`} sub="of visits in 30 days" />
      </div>
      <Card>
        <CardTitle>Visits per day</CardTitle>
        <DailyColumns data={data.by_day} label="Visits per day" />
      </Card>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardTitle>Most-viewed pages (30 days)</CardTitle>
          {data.top_pages.length ? (
            <HBars
              rows={data.top_pages.map((r) => ({ ...r, label: PAGE_NAMES[r.label] ?? r.label }))}
            />
          ) : (
            <Empty />
          )}
        </Card>
        <Card>
          <CardTitle>Where visitors come from</CardTitle>
          {data.sources.length ? (
            <HBars rows={data.sources.map((r) => ({ ...r, label: sourceName(r.label) }))} />
          ) : (
            <Empty />
          )}
        </Card>
        <Card>
          <CardTitle>Countries</CardTitle>
          {data.countries.length ? (
            <HBars rows={data.countries.map((r) => ({ ...r, label: countryName(r.label) }))} />
          ) : (
            <Empty />
          )}
        </Card>
        <Card>
          <CardTitle>Devices</CardTitle>
          {data.devices.length ? (
            <HBars rows={data.devices.map((r) => ({ ...r, label: cap(r.label) }))} />
          ) : (
            <Empty />
          )}
        </Card>
      </div>
    </section>
  );
}

const Empty = () => <p className="text-sm text-muted-foreground">No visits yet.</p>;

type IdCheck = {
  id: string;
  user_id: string;
  name: string;
  username: string | null;
  role_id: string | null;
  submitted_at: string;
  file_url: string | null;
};

/** Uploaded IDs waiting for a decision. Approving issues the certificate if everything else is done. */
function IdChecks() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "identity-checks"],
    queryFn: () => api<IdCheck[]>("/admin/identity-checks"),
  });
  const decide = useMutation({
    mutationFn: (v: { userId: string; verified: boolean; note?: string }) =>
      api(`/admin/users/${v.userId}/verify-identity`, {
        body: { verified: v.verified, note: v.note },
      }),
    onSuccess: (_r, v) => {
      hzToast.success(v.verified ? "ID approved" : "ID rejected", "The learner has been told.");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: hzToast.fromError,
  });
  const reject = async (userId: string) => {
    const note = await hzPrompt({
      title: "Reject this ID",
      label: "What's wrong with it? (sent to the learner)",
      type: "textarea",
      minLength: 3,
      maxLength: 300,
      confirmLabel: "Reject ID",
    });
    if (note) decide.mutate({ userId, verified: false, note });
  };
  return (
    <Card>
      <div id="id-checks" className="scroll-mt-24" />
      <CardTitle icon={IdCard}>Pending ID checks</CardTitle>
      <p className="-mt-1 text-sm text-muted-foreground">
        Learners need a verified ID for their certificate. Check that the name matches their profile
        and the document is a valid government ID.
      </p>
      {isLoading ? (
        <TableSkeleton rows={2} cols={3} />
      ) : !data?.length ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
          No IDs waiting. New uploads appear here and in your notifications.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{c.name}</div>
                <div className="text-xs text-muted-foreground">
                  {[c.username && `@${c.username}`, c.role_id && roleName(c.role_id)]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  · uploaded {fmtDateTime(c.submitted_at)}
                </div>
              </div>
              {c.file_url ? (
                <a
                  href={c.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
                >
                  View ID <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="text-xs text-muted-foreground">File missing</span>
              )}
              <button
                disabled={decide.isPending}
                onClick={() => void reject(c.user_id)}
                className="btn-duo-outline !px-3 !py-1.5 text-sm"
              >
                Reject
              </button>
              <button
                disabled={decide.isPending}
                onClick={() => decide.mutate({ userId: c.user_id, verified: true })}
                className="btn-duo !px-3 !py-1.5 text-sm"
              >
                Approve
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
