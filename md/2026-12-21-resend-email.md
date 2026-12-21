# Email moved to Resend — 21 Dec 2026

Branch `deploy-merge`, not committed. Type checks pass, 77 backend tests pass and the frontend builds.
One test email sent through the new code was accepted by Resend.

## What changed
- Resend is the only email provider. Gmail SMTP and `nodemailer` are removed.
- Announcements go in batches of 50. If Resend's quota runs out, the send waits for the reset.
- Retrying a batch within 24 hours doesn't send it twice.
- Short rate limits are waited out.
- The sender is now `hello@huzzler.tech`. Replies and support still go to the Gmail inbox.
- `EMAIL_FROM` in the local `backend/.env` was changed to match.

## Before deploying
1. Verify `huzzler.tech` in Resend and create an API key.
2. On the huzzler-api Vercel project, set `RESEND_API_KEY` and `EMAIL_FROM=Huzzler <hello@huzzler.tech>`.
3. In Supabase SMTP settings: `smtp.resend.com`, port 465, user `resend`, password = the API key.
4. Deploy, then run `npm run seed` in `backend/` to update the help-bot answer.

## Status later the same day
- Done: domain verified; `RESEND_API_KEY` saved locally and on huzzler-api (Production), with `EMAIL_FROM`.
- Left: switch Supabase SMTP, commit and deploy, run `npm run seed`.
- Keep the `SMTP_*` variables on Vercel until the new code is live and sending.

## Limit to know about
The free plan allows 100 emails a day and 3,000 a month, including sign-up and password emails.
Gmail allowed about 500 a day.
