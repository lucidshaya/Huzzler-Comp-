# Readability, IDE and Logic Canvas — 21 Dec 2026

Not committed or deployed. Type checks, frontend build and 77 backend tests pass.
The IDE, canvas and quiz options were checked in headless Chrome with sample data.
The signed-in pages and phone screen sizes were not checked.

## Changed
- **Colour:** a deeper blue in light mode (site-wide, including the landing page), readable gold and orange text, dark text on dark-mode buttons.
- **Text:** larger small print on the workspace, task and test pages.
- **Quizzes:** lettered options, larger text, answered count, briefs in normal type.
- **IDE:** file explorer, tabs, run JavaScript/TypeScript with imports, console, download, AI complete. Files are saved in the browser only.
- **Logic Canvas:** drag, connect, rename, delete, zoom, minimap, flowchart shapes, tidy up, PNG export. Adding steps by hand is free; AI add still costs tokens.
- New libraries: `@xyflow/react`, `sucrase`.

## Still to do on the platform
1. Run `backend/supabase/migrations/20261029000004_task_checklists.sql` (the column is still missing, so task checklists are off).
2. Run `backend/supabase/migrations/20261029000003_launch_fixes.sql` if not yet run (could not be checked).
3. Confirm the Supabase SMTP switch to Resend (could not be checked).
4. Remove the four `SMTP_*` variables on Vercel (still there).
5. Upgrade the Resend plan before launch (free: 100 emails a day).
6. Paystack live keys and monthly plan (local key is a test key; the Vercel one is hidden).
7. Lawyer review of Terms and Privacy; add the company's legal name and address.
8. Two-factor sign-in for staff accounts.
9. Uptime monitor on `/health/deep`.
10. Staging database, so the end-to-end test can run.
11. The `mobile app/` folder has no app in it.

## Suggestions
- Save IDE files to the database, and attach them to a task submission.
- Connect the repository (GitHub) so work can be committed from the IDE.
- Data Forge: run queries on a sample dataset and chart the real result.
- Design Review: accept a screenshot upload, not only a description.
- QA: a test-case and bug-report tool. DevOps: a pipeline and log simulator. Writers: a Markdown editor with preview.
- Shared live canvas for the whole squad.
