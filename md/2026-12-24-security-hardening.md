# Security review and hardening (24 Dec 2026)

## What was checked, and held up
- **Database rules (live test with the public key):** the public key in the website can read only the
  course catalogue (tracks, plans, project themes). Every table with user data returns nothing.
  Token, email and job functions refuse the public key ("permission denied").
- **Stored files:** ID documents, submissions and certificates can't be listed or opened without a
  short-lived link made by the server.
- **API sign-in:** every request's token is checked with Supabase; deleted accounts are refused;
  staff routes check the role.
- **Other people's records:** about 25 routes take an ID (tasks, offers, tickets, meetings, calls,
  peer reviews, demos, code tests, mentor chat). Each one checks the record belongs to the person
  asking, or that they're on that team.
- **Payments and jobs:** the Paystack webhook, the scheduled-job trigger and the code-test results all
  check a secret signature with a timing-safe compare.
- **Logs:** passwords, sign-in tokens and cookies are hidden from logs.
- **No server-side fetching of user-supplied links**, so the server can't be tricked into calling
  internal systems. Submitted code runs on the separate Judge0 server, not on Huzzler's.
- **Secrets:** no keys or `.env` files are in git.

## What was fixed
1. **Staff login lockout.** After 5 wrong passwords in 15 minutes an account is locked for 15
   minutes; after 20 failures from one IP address, that address is locked. Counted in the database,
   so it holds across all of Vercel's servers (the old memory-based limit didn't).
2. **Exact username matching.** `%` and `_` in a username no longer act as wildcards (staff login,
   public profiles, username checks, staff invites).
3. **File path checks.** A shared check refuses paths outside the user's own folder, including
   `../` tricks (work submissions, ID uploads, support attachments, test uploads).
4. **No caching of API answers.** Every API response says `Cache-Control: no-store`, so personal data
   isn't kept by browsers or shared caches.
5. **Website security headers** on every page:
   - Can't be shown inside another site's frame (stops click-tricking attacks on the admin panel).
   - Browser won't guess file types; referrer trimmed for outside links; camera, location and payment
     APIs switched off (microphone kept for voice calls); HTTPS enforced for two years.
   - Content policy, two parts:
     - **Enforced now:** no framing, no plugins, no changing where links or forms point.
     - **Watched (report-only):** the full list of allowed sites (API, Supabase, the voice model's
       download sites). Anything it would block is logged as `security.csp_report` in `audit_logs`.
       If a few days of reports show nothing legitimate is blocked, it can be enforced. That stops an
       injected script from sending sign-in tokens to an outside server.
6. **Package security holes.**
   - Backend: 1 critical fixed, now 0.
   - Website: 6 fixed (1 critical, 3 high, 2 moderate). One high is left: the website's validation
     library (zod 3). It only runs in the visitor's own browser, where the flaw can at most slow that
     browser. The backend already uses the fixed version.

## Still open, for the owner
- **Staff two-factor sign-in is OFF in production** (`ADMIN_REQUIRE_MFA=false` on huzzler-api).
  This is the biggest remaining risk: a stolen admin password gives full access. The login already
  supports authenticator apps (QR code on first sign-in). It needs the owner's go-ahead, because every
  staff member will need an authenticator app on their phone.
- **Supabase Auth settings** (dashboard → Authentication), worth checking:
  - Leaked-password protection
  - Minimum password length of at least 8
  - Email confirmation required
- **Rotate keys if they were ever shared** in chats, screenshots or old repos: Supabase service role
  key, Paystack secret key, DeepSeek and Resend keys.

## Checks
- Backend: 111/111 tests pass (3 new safety tests); type check and build OK.
- Website: type check, eslint and production build OK.
- Chrome, locally with test data: home page, sign-in, For companies, privacy page, learner dashboard,
  and the admin My dashboard, Users, Overview and Emails tabs. All load with no errors and no policy
  violations.
