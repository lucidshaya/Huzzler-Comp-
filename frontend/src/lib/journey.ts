import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Code2,
  Compass,
  Palette,
  Server,
  FileText,
  BarChart3,
  Bug,
  Megaphone,
  type LucideIcon,
} from "lucide-react";
import { api } from "./api";

export type JourneyStatus =
  | "REGISTERED"
  | "FIELD_CHOSEN"
  | "PREVIEW"
  | "ONBOARDING_STARTED"
  | "GUARDIAN_PENDING"
  | "PAYMENT_PENDING"
  | "PAID"
  | "TESTING"
  | "TESTS_PASSED"
  | "TESTS_FAILED"
  | "OFFER_PENDING"
  | "PLACED"
  | "PROJECT_1"
  | "PROJECT_2"
  | "PROJECT_3"
  | "PROJECT_4"
  | "PROJECT_5"
  | "CERTIFIED"
  | "LAPSED"
  | "SUSPENDED"
  | "WITHDRAWN";

export type Me = {
  user: { id: string; email: string | null; app_role: string };
  profile: {
    id: string;
    full_name: string | null;
    username: string | null;
    dob: string | null;
    phone: string | null;
    phone_verified: boolean;
    timezone: string | null;
    hours_per_week: number | null;
    role_id: string | null;
    is_minor: boolean;
    field_switches_used: number;
    open_to_opportunities: boolean;
    identity_verified: boolean;
    bio: string | null;
    app_role: string;
  };
  journey: {
    status: JourneyStatus;
    resume_status: JourneyStatus | null;
    plan_id: string | null;
    access_expires_at: string | null;
    grace_until: string | null;
    attempts_used: number;
    next_attempt_at: string | null;
    failed_projects: number;
  };
  consents: Record<string, { granted: boolean; version: string; at: string }>;
  guardian: { status: string; guardian_email: string; created_at: string } | null;
  unread_notifications: number;
  flags: {
    profile_ready: boolean;
    /** Has a plan (tests are free; a plan unlocks what comes after). Older servers leave it out. */
    paid?: boolean;
    require_phone_otp: boolean;
    ai_enabled: boolean;
  };
  consent_versions: Record<string, string>;
  required_consents: string[];
};

export const useMe = (enabled = true) =>
  useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/me"), enabled, staleTime: 30_000 });
export const useRefreshMe = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["me"] });
};

export const ROLES: Array<{ id: string; name: string; icon: LucideIcon; blurb: string }> = [
  {
    id: "software_engineer",
    name: "Software Engineer",
    icon: Code2,
    blurb: "Build and fix product features.",
  },
  {
    id: "product_manager",
    name: "Product Manager",
    icon: Compass,
    blurb: "Set scope, write PRDs, run the team rhythm.",
  },
  {
    id: "uiux_designer",
    name: "UI/UX Designer",
    icon: Palette,
    blurb: "Design screens, flows and system pieces.",
  },
  {
    id: "devops_engineer",
    name: "DevOps Engineer",
    icon: Server,
    blurb: "CI/CD, containers, deployment, monitoring.",
  },
  {
    id: "technical_writer",
    name: "Technical Writer",
    icon: FileText,
    blurb: "READMEs, API docs, guides, release notes.",
  },
  {
    id: "data_analyst",
    name: "Data Analyst",
    icon: BarChart3,
    blurb: "Metrics, SQL, dashboards, insight memos.",
  },
  {
    id: "qa_engineer",
    name: "QA / Test Engineer",
    icon: Bug,
    blurb: "Test plans, bug reports, automated tests.",
  },
  {
    id: "growth_marketer",
    name: "Digital / Growth Marketer",
    icon: Megaphone,
    blurb: "Positioning, launch copy, go-to-market.",
  },
];
export const roleName = (id: string | null | undefined) =>
  ROLES.find((r) => r.id === id)?.name ?? "—";

const PAID: JourneyStatus[] = [
  "PAID",
  "TESTING",
  "TESTS_PASSED",
  "TESTS_FAILED",
  "OFFER_PENDING",
  "PLACED",
  "PROJECT_1",
  "PROJECT_2",
  "PROJECT_3",
  "PROJECT_4",
  "PROJECT_5",
  "CERTIFIED",
];
/** At or past the onboarding tests. Tests are free now, so use isPaid to check for a plan. */
export const hasPaid = (s: JourneyStatus) => PAID.includes(s);
/** Has a plan: opportunities, team workspace, tokens and the certificate. */
export const isPaid = (me: Me) => me.flags.paid ?? hasPaid(me.journey.status);
/** May open the free onboarding tests (after consents, and guardian approval for minors). */
export const testsOpen = (s: JourneyStatus) => s === "PAYMENT_PENDING" || hasPaid(s);
export const projectLevel = (s: JourneyStatus) =>
  s.startsWith("PROJECT_") ? Number(s.slice(-1)) : null;
export const onTeam = (s: JourneyStatus) => s === "PLACED" || s.startsWith("PROJECT_");

/** The single most useful next action for the user, shown on the dashboard. */
export function nextStep(me: Me): { label: string; to: string; hint: string } {
  const s = me.journey.status;
  if (!me.flags.profile_ready)
    return {
      label: "Finish your profile",
      to: "/setup",
      hint: "A few details so we can match you with the right team.",
    };
  switch (s) {
    case "REGISTERED":
      return {
        label: "Choose your field",
        to: "/setup",
        hint: "Pick one of 8 roles. You can change it until your tests start.",
      };
    case "FIELD_CHOSEN":
    case "PREVIEW":
    case "ONBOARDING_STARTED":
      return {
        label: "Begin onboarding",
        to: "/begin",
        hint: "See the rules, accept the consents, then take your onboarding tests free.",
      };
    case "GUARDIAN_PENDING":
      return {
        label: "Get guardian consent",
        to: "/begin",
        hint: "Because you're 17, a parent or guardian must approve before you start.",
      };
    case "PAYMENT_PENDING":
    case "PAID":
    case "TESTING":
      return {
        label: "Take your onboarding tests",
        to: "/tests",
        hint: isPaid(me)
          ? "5 tests, taken in order. Drafts save as you go."
          : "Free: 5 tests, taken in order. Drafts save as you go.",
      };
    case "TESTS_FAILED":
      return {
        label: "See your results",
        to: "/results",
        hint: "Feedback for every test and your retake date.",
      };
    case "TESTS_PASSED":
    case "OFFER_PENDING":
      if (!isPaid(me))
        return {
          label: "Choose a plan",
          to: "/begin",
          hint: "You passed! A plan unlocks your opportunities, a squad and your certificate.",
        };
      return {
        label: "Review your opportunities",
        to: "/opportunities",
        hint: "Accept one within 72 hours to join a squad.",
      };
    case "PLACED":
    case "PROJECT_1":
    case "PROJECT_2":
    case "PROJECT_3":
    case "PROJECT_4":
    case "PROJECT_5":
      return {
        label: "Open your workspace",
        to: "/workspace",
        hint: "Your tasks, team chat and check-ins.",
      };
    case "CERTIFIED":
      return {
        label: "View your certificate",
        to: "/certificate",
        hint: "Share it and switch on opportunities.",
      };
    case "LAPSED":
      return {
        label: "Renew your plan",
        to: "/billing",
        hint: "Your work is saved. Renew to pick up where you left off.",
      };
    default:
      return { label: "Contact support", to: "/support", hint: "Your account needs attention." };
  }
}

export const STATUS_LABEL: Record<JourneyStatus, string> = {
  REGISTERED: "Registered",
  FIELD_CHOSEN: "Field chosen",
  PREVIEW: "Preview",
  ONBOARDING_STARTED: "Onboarding",
  GUARDIAN_PENDING: "Awaiting guardian",
  PAYMENT_PENDING: "Awaiting payment",
  PAID: "Paid",
  TESTING: "Taking tests",
  TESTS_PASSED: "Verified",
  TESTS_FAILED: "Retake pending",
  OFFER_PENDING: "Opportunities",
  PLACED: "Placed",
  PROJECT_1: "Project 1",
  PROJECT_2: "Project 2",
  PROJECT_3: "Project 3",
  PROJECT_4: "Project 4",
  PROJECT_5: "Capstone",
  CERTIFIED: "Certified",
  LAPSED: "Lapsed",
  SUSPENDED: "Suspended",
  WITHDRAWN: "Withdrawn",
};

/** Journey milestones for the progress rail. */
export const MILESTONES: Array<{
  key: string;
  label: string;
  reached: (s: JourneyStatus, me: Me) => boolean;
}> = [
  { key: "field", label: "Field", reached: (s) => s !== "REGISTERED" },
  {
    key: "verified",
    label: "Verified",
    reached: (s) =>
      [
        "TESTS_PASSED",
        "OFFER_PENDING",
        "PLACED",
        "PROJECT_1",
        "PROJECT_2",
        "PROJECT_3",
        "PROJECT_4",
        "PROJECT_5",
        "CERTIFIED",
      ].includes(s),
  },
  { key: "paid", label: "Plan", reached: (_s, me) => isPaid(me) },
  { key: "team", label: "Team", reached: (s) => onTeam(s) || s === "CERTIFIED" },
  { key: "p5", label: "Capstone", reached: (s) => s === "PROJECT_5" || s === "CERTIFIED" },
  { key: "cert", label: "Certified", reached: (s) => s === "CERTIFIED" },
];

/** Mirrors backend MAX_ATTEMPTS: attempt 2 is an instant retry, attempt 3 opens after a wait. */
export const MAX_TEST_ATTEMPTS = 3;
