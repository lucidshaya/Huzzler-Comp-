import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, Building2, CheckCircle2, Palette, Send, Users } from "lucide-react";
import { api } from "@/lib/api";
import { absolute, SUPPORT_EMAIL } from "@/lib/site";
import { ErrorNote, Field, inputCls } from "@/components/app/ui";
import { ButtonSpinner } from "@/components/app/Loader";
import { HzSelect } from "@/components/app/HzSelect";

const TITLE = "Create your own Huzzler";
const DESCRIPTION =
  "Get a Huzzler built for your company, school or programme: your brand, your roles, your projects. Tell us what you need and we'll send a quote.";

export const Route = createFileRoute("/for-companies")({
  head: () => ({
    meta: [
      { title: `${TITLE} · Huzzler` },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: absolute("/for-companies") },
    ],
    links: [{ rel: "canonical", href: absolute("/for-companies") }],
  }),
  component: ForCompanies,
});

const ORG = [
  { value: "company", label: "Company" },
  { value: "school", label: "School or university" },
  { value: "bootcamp", label: "Bootcamp or training provider" },
  { value: "ngo_or_government", label: "NGO or government" },
  { value: "other", label: "Something else" },
];
const PEOPLE = [
  { value: "under_50", label: "Fewer than 50" },
  { value: "50_200", label: "50 to 200" },
  { value: "200_1000", label: "200 to 1,000" },
  { value: "over_1000", label: "More than 1,000" },
  { value: "not_sure", label: "Not sure yet" },
];
const TIMELINE = [
  { value: "asap", label: "As soon as possible" },
  { value: "1_3_months", label: "In 1 to 3 months" },
  { value: "3_6_months", label: "In 3 to 6 months" },
  { value: "exploring", label: "Just exploring" },
];
const FEATURES = [
  "Our logo and colours",
  "Our own web address",
  "Our own roles and tests",
  "Our own projects",
  "Our own certificates",
  "Reports on how people are doing",
  "Hiring the best performers",
];

function ForCompanies() {
  const [f, setF] = useState({
    organisation: "",
    org_type: "company",
    name: "",
    email: "",
    phone: "",
    people: "not_sure",
    timeline: "1_3_months",
    budget: "",
    details: "",
    website: "",
  });
  const [features, setFeatures] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const send = useMutation({
    mutationFn: () =>
      api("/company-requests", {
        auth: false,
        body: { ...f, features, phone: f.phone || undefined, budget: f.budget || undefined },
      }),
    onSuccess: () => window.scrollTo({ top: 0 }),
  });

  return (
    <div className="readable min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link to="/" aria-label="Huzzler home">
          <img src="/huzzler-logo.svg" alt="Huzzler" className="h-8 w-auto" />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back to site
        </Link>
      </header>

      {send.isSuccess ? (
        <main className="mx-auto max-w-xl px-5 py-20 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-[color:var(--brand-green-deep)] dark:text-[color:var(--brand-green)]" />
          <h1 className="mt-4 text-3xl">We've got your request</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Thanks, {f.name.split(" ")[0]}. We'll read it and reply to <b>{f.email}</b> with
            questions or a quote.
          </p>
          <Link to="/" className="btn-duo mt-8">
            Back to Huzzler
          </Link>
        </main>
      ) : (
        <main className="mx-auto grid max-w-5xl gap-10 px-5 pb-20 pt-6 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <span className="chip">For companies and schools</span>
            <h1 className="mt-4 text-4xl leading-[1.05] md:text-5xl">
              Create your <span className="text-primary">own Huzzler</span>
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              We'll build a version of Huzzler just for your people. Tell us what you need and we'll
              send you a quote.
            </p>
            <ul className="mt-8 flex flex-col gap-5">
              {(
                [
                  [Palette, "Your brand", "Your logo, colours and web address."],
                  [
                    Building2,
                    "Your work",
                    "Roles, tests and projects based on what you really do.",
                  ],
                  [Users, "Your people", "Train interns, students or new hires in real teams."],
                ] as const
              ).map(([Icon, title, body]) => (
                <li key={title} className="flex gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="font-display font-bold">{title}</div>
                    <p className="text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <form
            className="card-duo flex flex-col gap-5 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate();
            }}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Organisation name">
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="organization"
                  className={inputCls}
                  value={f.organisation}
                  onChange={(e) => set("organisation")(e.target.value)}
                />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">What are you?</span>
                <HzSelect
                  size="lg"
                  label="Type of organisation"
                  value={f.org_type}
                  onChange={set("org_type")}
                  options={ORG}
                />
              </div>
              <Field label="Your name">
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  className={inputCls}
                  value={f.name}
                  onChange={(e) => set("name")(e.target.value)}
                />
              </Field>
              <Field label="Work email">
                <input
                  required
                  type="email"
                  maxLength={200}
                  autoComplete="email"
                  className={inputCls}
                  value={f.email}
                  onChange={(e) => set("email")(e.target.value)}
                />
              </Field>
              <Field label="Phone or WhatsApp (optional)">
                <input
                  type="tel"
                  maxLength={40}
                  autoComplete="tel"
                  className={inputCls}
                  value={f.phone}
                  onChange={(e) => set("phone")(e.target.value)}
                />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">How many people will use it?</span>
                <HzSelect
                  size="lg"
                  label="How many people will use it"
                  value={f.people}
                  onChange={set("people")}
                  options={PEOPLE}
                />
              </div>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">What do you want in it?</legend>
              <div className="flex flex-wrap gap-2">
                {FEATURES.map((x) => {
                  const on = features.includes(x);
                  return (
                    <label
                      key={x}
                      className={`cursor-pointer rounded-full border-2 px-3.5 py-2 text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() =>
                          setFeatures((s) => (on ? s.filter((y) => y !== x) : [...s, x]))
                        }
                      />
                      {x}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Field
              label="Tell us what you have in mind"
              hint="Who is it for, and what should they be able to do at the end?"
            >
              <textarea
                required
                minLength={20}
                maxLength={4000}
                rows={5}
                className={inputCls}
                value={f.details}
                onChange={(e) => set("details")(e.target.value)}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">When do you need it?</span>
                <HzSelect
                  size="lg"
                  label="When do you need it"
                  value={f.timeline}
                  onChange={set("timeline")}
                  options={TIMELINE}
                />
              </div>
              <Field label="Budget (optional)">
                <input
                  maxLength={80}
                  placeholder="e.g. ₦2m to ₦5m"
                  className={inputCls}
                  value={f.budget}
                  onChange={(e) => set("budget")(e.target.value)}
                />
              </Field>
            </div>

            {/* Bots fill every field; people never see this one. */}
            <input
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              name="website"
              className="hidden"
              value={f.website}
              onChange={(e) => set("website")(e.target.value)}
            />

            <ErrorNote error={send.error} />
            <button disabled={send.isPending} className="btn-duo disabled:opacity-60">
              {send.isPending ? <ButtonSpinner /> : <Send className="h-4 w-4" />} Get my quote
            </button>
            <p className="text-sm text-muted-foreground">
              We only use these details to answer you. See our{" "}
              <Link to="/privacy" className="font-semibold text-primary underline">
                Privacy Policy
              </Link>
              , or email{" "}
              <a className="font-semibold text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </form>
        </main>
      )}
    </div>
  );
}
