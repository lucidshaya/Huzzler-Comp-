import { API_URL } from "./api";
import { supabase } from "./supabase";

let last = "";
let firstReferrer: string | null = null;

/**
 * Counts a page view for the admin dashboard. No cookies and nothing stored on the device; the API
 * turns IP and browser into a code that changes daily. Staff portals are skipped on both sides.
 */
export async function trackVisit(path: string) {
  if (typeof window === "undefined" || import.meta.env.DEV) return;
  if (path === last || /^\/(admin|aipm)(\/|$)/.test(path)) return;
  last = path;
  // Only the first page of a visit has a real outside referrer.
  const referrer = firstReferrer === null ? document.referrer : "";
  firstReferrer = referrer;
  let signedIn = false;
  try {
    signedIn = !!(await supabase().auth.getSession()).data.session;
  } catch {
    /* not signed in */
  }
  void fetch(`${API_URL}/api/visits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, referrer, signed_in: signedIn }),
    keepalive: true,
  }).catch(() => {});
}
