import { useEffect, useState, useCallback } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "dark" | "light";

// Light is the default everywhere. Signup, account setup and onboarding are always light;
// after the onboarding tests the user can switch to dark themselves (saved per browser).
const KEY = "huzzler-theme";
/** Set once the learner has finished onboarding, so the next visit doesn't flash light → dark. */
const UNLOCK_KEY = "huzzler-theme-unlocked";
const LIGHT_PATHS = ["/auth", "/setup", "/guardian", "/invite"];

const read = (k: string) => {
  try {
    return typeof window !== "undefined" ? localStorage.getItem(k) : null;
  } catch {
    return null;
  }
};
let saved: Theme = read(KEY) === "dark" ? "dark" : "light";
let lightOnly = 0; // number of mounted pages that require light
const listeners = new Set<() => void>();

const effective = (): Theme => (lightOnly > 0 ? "light" : saved);

function apply() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", effective() === "dark");
  listeners.forEach((l) => l());
}

// Before React mounts: only a learner who has finished onboarding (or staff) starts in dark.
if (typeof window !== "undefined") {
  const path = window.location.pathname;
  const staff = path.startsWith("/admin") || path.startsWith("/aipm");
  const unlocked = staff || read(UNLOCK_KEY) === "1";
  const light = path === "/" || LIGHT_PATHS.some((p) => path.startsWith(p));
  document.documentElement.classList.toggle("dark", saved === "dark" && unlocked && !light);
}

/** Keeps the page light while `active` (signup, setup, onboarding). The saved choice is kept. */
export function useLightOnly(active = true) {
  useEffect(() => {
    if (!active) return;
    lightOnly++;
    apply();
    return () => {
      lightOnly--;
      apply();
    };
  }, [active]);
}

/** Remembers whether this browser's learner may use dark mode, for the first paint next time. */
export function rememberThemeUnlocked(unlocked: boolean) {
  try {
    if (unlocked) localStorage.setItem(UNLOCK_KEY, "1");
    else localStorage.removeItem(UNLOCK_KEY);
  } catch {
    // storage blocked: only the first paint is affected
  }
  apply(); // the first paint may have held back a saved dark choice
}

export function useTheme() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  const setTheme = useCallback((t: Theme | ((prev: Theme) => Theme)) => {
    saved = typeof t === "function" ? t(saved) : t;
    try {
      localStorage.setItem(KEY, saved);
    } catch {
      // storage blocked (private mode): theme still applies for this page
    }
    apply();
  }, []);

  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), [setTheme]);
  /** `theme` is what's on screen; `locked` means this page must stay light. */
  return { theme: effective(), locked: lightOnly > 0, toggle, setTheme };
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggle, locked } = useTheme();
  if (locked) return null;
  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-border bg-card text-foreground hover:text-primary hover:ring-primary transition-colors ${className}`}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
