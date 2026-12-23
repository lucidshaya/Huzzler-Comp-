import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import {
  Award,
  Briefcase,
  CreditCard,
  Landmark,
  Lock,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { api, naira } from "@/lib/api";
import { Card, CardTitle, ErrorNote, PageHeader } from "@/components/app/ui";
import { isPaid, testsOpen, useMe } from "@/lib/journey";

// The onboarding tests are free. These pieces ask for a plan only for what comes after them.

const UNLOCKS = [
  { icon: Briefcase, label: "Opportunities" },
  { icon: Users, label: "Team workspace" },
  { icon: Award, label: "Certificate" },
];

/** Shown to learners who haven't paid: what a plan unlocks, with one button to choose one. */
export function UnlockBanner({ passed, compact }: { passed?: boolean; compact?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-primary/40 bg-primary/5 p-5 md:p-6">
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[color:var(--text-color-primary)]">
            <Sparkles className="h-4 w-4" />{" "}
            {passed ? "You passed. One step left" : "Tests are free"}
          </div>
          <h2 className="mt-1 font-display text-xl font-bold md:text-2xl">
            {passed ? "Choose a plan to move on" : "Pay to unlock the next steps"}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            {passed
              ? "Your scores are saved. A plan unlocks your opportunities, a real squad and your certificate."
              : "Take your onboarding tests free. When you're ready to move on, a plan unlocks the rest."}
          </p>
          {!compact && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {UNLOCKS.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold"
                >
                  <Lock className="h-3 w-3 text-muted-foreground" />
                  <Icon className="h-3.5 w-3.5 text-[color:var(--text-color-primary)]" /> {label}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link to="/begin" hash="plan" className="btn-duo shrink-0">
          <CreditCard className="h-4 w-4" /> Choose a plan
        </Link>
      </div>
    </div>
  );
}

const PLANS = [
  {
    id: "one_time" as const,
    name: "One-time",
    kobo: 500000,
    per: "once",
    note: "Full journey to certification. 6 months of access. Includes 1,500 tokens.",
    badge: "Best value",
  },
  {
    id: "monthly" as const,
    name: "Monthly",
    kobo: 250000,
    per: "/ month",
    note: "Same features while active. 1,500 tokens every month you pay.",
  },
];

/** Plan choice and Paystack checkout. */
export function PlanPicker({ title, intro }: { title?: string; intro?: string }) {
  const [plan, setPlan] = useState<"one_time" | "monthly">("one_time");
  const [method, setMethod] = useState<"transfer" | "card">("transfer");
  const m = useMutation({
    mutationFn: () =>
      api<{ authorization_url: string }>("/billing/initialize", {
        body: plan === "monthly" ? { plan, method } : { plan },
      }),
    // Paystack's hosted checkout supports card, bank transfer and USSD; the server verifies on return.
    onSuccess: (r) => (window.location.href = r.authorization_url),
  });
  return (
    <Card>
      <div id="plan" className="scroll-mt-24" />
      <CardTitle icon={CreditCard}>{title ?? "Choose your plan"}</CardTitle>
      {intro && <p className="-mt-1 mb-4 text-sm text-muted-foreground">{intro}</p>}
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Plan">
        {PLANS.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={plan === p.id}
            onClick={() => setPlan(p.id)}
            className={`relative rounded-2xl border-2 p-5 text-left transition-all ${plan === p.id ? "border-primary ring-4 ring-primary/15" : "border-border hover:border-primary/60"}`}
          >
            {p.badge && <span className="chip absolute right-4 top-4">{p.badge}</span>}
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {p.name}
            </div>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold">{naira(p.kobo)}</span>
              <span className="text-sm text-muted-foreground">{p.per}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{p.note}</p>
          </button>
        ))}
      </div>
      {plan === "monthly" && <MonthlyMethod value={method} onChange={setMethod} />}
      <p className="mt-4 text-xs text-muted-foreground">
        Pay securely with Paystack by card, bank transfer or USSD. Full refund within 48 hours if
        you haven't started a test since paying or accepted an opportunity.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        <ErrorNote error={m.error} />
        <button disabled={m.isPending} onClick={() => m.mutate()} className="btn-duo self-end">
          {m.isPending
            ? "Opening Paystack…"
            : `Pay ${naira(PLANS.find((p) => p.id === plan)!.kobo)}`}
        </button>
      </div>
    </Card>
  );
}

/** Pages a plan unlocks: anyone without one sees what's locked and how to unlock it. */
export function PaidOnly({
  title,
  children,
  preview,
}: {
  title: string;
  children: ReactNode;
  /** Shown under the banner while locked, e.g. a sample of what the page unlocks. */
  preview?: ReactNode;
}) {
  const { data: me } = useMe();
  if (!me) return null;
  if (isPaid(me) || me.journey.status === "LAPSED") return <>{children}</>;
  const passed = me.journey.status === "TESTS_PASSED";
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        chip="Locked"
        title={title}
        body={
          testsOpen(me.journey.status)
            ? "This opens with a plan. Your onboarding tests stay free."
            : "Begin onboarding to take your free tests. This opens with a plan."
        }
      />
      <UnlockBanner passed={passed} />
      {preview}
    </div>
  );
}

/** Monthly: Paystack only offers card and bank for auto-renewing plans, so paying by hand is the other way. */
export function MonthlyMethod({
  value,
  onChange,
}: {
  value: "transfer" | "card";
  onChange: (v: "transfer" | "card") => void;
}) {
  const options = [
    {
      id: "transfer" as const,
      icon: Landmark,
      title: "Pay each month yourself",
      body: "Bank transfer, USSD or card. We remind you before each month ends.",
    },
    {
      id: "card" as const,
      icon: RefreshCw,
      title: "Renew automatically",
      body: "Card or bank account, charged every month until you cancel.",
    },
  ];
  return (
    <div className="mt-4">
      <div className="mb-2 text-sm font-semibold">How do you want to pay each month?</div>
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Monthly payment">
        {options.map(({ id, icon: Icon, title, body }) => (
          <button
            key={id}
            role="radio"
            aria-checked={value === id}
            onClick={() => onChange(id)}
            className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${value === id ? "border-primary bg-primary/5" : "border-border hover:border-primary/60"}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--text-color-primary)]" />
            <span>
              <span className="block text-sm font-bold">{title}</span>
              <span className="block text-xs text-muted-foreground">{body}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
