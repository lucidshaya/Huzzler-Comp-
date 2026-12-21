# New team workspace, own Huzzler form, logo blue, day-by-day AI teammates — 21 Dec 2026

Type checks, 87 backend tests and the frontend build pass. The workspace was checked in Chrome with
a faked sign-in and sample data. Which AI teammate answers in chat could not be tested without the live AI key.

## New team workspace
- **Tabs:** Overview, My tasks, Chat & squad, Tools.
- **Overview:** whose turn it is, a short brief with a "Read the full brief" button, and progress by stage. The old board is gone.
- **Check-in:** one tap. The first check-in of the week also asks which hours you're free (tap boxes, no typing). Hours are saved on the check-in, so no database change was needed.
- **Squad:** shows each person's free hours and the best time for a call.
- **Chat:** AI teammates read every message and the right one answers, without an @. They stay out of talk between real people. An @ button tags one. Up to 60 AI replies a day per squad (was 20).
- **By role:** each role sees only its own tools and links. The repository shows only for coding roles.

## Changed
- **Create your own Huzzler:** button after See pricing, plus a card under Pricing, the mobile menu and the footer. The form is at `/for-companies`. Requests go to the support inbox (replying answers the company) and to staff notifications. 5 requests an hour per visitor.
- **Colour:** fills and big headings use the logo's #00BFFF, with navy text on them. Small blue text uses a deeper shade of the same blue.
- **Briefs:** rewritten in plain words. What you're building, your job and when you're finished stay open; the rest is folded.
- **Role tag:** in the workspace header, squad chat and squad tree.
- **Progress:** every task by stage, ticking itself as work comes in. A task's checklist ticks itself when the work is submitted.
- **AI stand-ins take about a day per task.** If the deadline is close, they use at most half the time left, and never less than 2 hours. Set by `STANDIN_WORK_HOURS` (default 24).
- **Whose turn it is:** a card shows who is working and when to come back, for stand-ins and real people. Chat and calls stay open. People get a notification and an email when their task can start.
- **Coding tests:** the same editor style as the Workstation, for software engineers, QA and the data analyst's SQL test.
- Test briefs show code as code again (the last release showed it as normal text).

## Live data
- The brief wording in the live database is updated separately from the deploy: 21 project templates and 23 tasks. Don't use `npm run seed`.

## Still needed from you
- Run `backend/supabase/migrations/20261029000004_task_checklists.sql`, or task checklists stay off.
