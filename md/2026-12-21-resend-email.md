# Email moved to Resend — 21 Dec 2026

Committed on `deploy-merge` (`4d3f424`), pushed to `live/main` and deployed. Type checks pass, 77 backend tests pass and the frontend builds.
One test email sent through the new code was accepted by Resend.

## What changed
- Resend is the only email provider. Gmail SMTP and `nodemailer` are removed.
- Announcements go in batches of 50. If Resend's quota runs out, the send waits for the reset.
- Retrying a batch within 24 hours doesn't send it twice.
- Short rate limits are waited out.
- The sender is now `hello@huzzler.tech`. Replies and support still go to the Gmail inbox.
- `EMAIL_FROM` in the local `backend/.env` was changed to match.

## Status
- Done: domain verified, Vercel variables set, both projects deployed, help-bot answer updated directly.
- Left: switch Supabase SMTP (`smtp.resend.com`, port 465, user `resend`, password = API key, sender `hello@huzzler.tech`).
- Left: send a test from the live Admin → Emails page, then remove the `SMTP_*` variables on Vercel.
- `npm run seed` is not needed. It overwrites test content, resets the admin password and doesn't update existing help-bot answers.

## Limit to know about
The free plan allows 100 emails a day and 3,000 a month, including sign-up and password emails.
Gmail allowed about 500 a day.
