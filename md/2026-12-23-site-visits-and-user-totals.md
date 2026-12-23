# Site visits and user totals (23 Dec 2026)

## Setup
1. **Done (23 Dec 2026):** `backend/supabase/migrations/20261223000001_site_visits.sql` was run on
   project `wszohrtiiwugtsehumrt` through the Supabase API. The table exists, row-level security is
   on, and the API reads it (the summary reports ready).
2. **Still for the owner:** Vercel → huzzler-app → Analytics → Enable. Vercel has no API to switch
   it on. The tracking code is already in the site.

## What changed
- **Visit counting (our own):** every page change sends a small request to `POST /api/visits`.
  - Stored in the `site_visits` table: page, a daily visitor code, where they came from, country and device.
  - No cookies and nothing stored on the visitor's device. The visitor code is a hash of IP,
    browser and date that changes daily; the IP itself is never stored.
  - Left out: bots and link previews (Googlebot, WhatsApp…), staff portals (/admin, /aipm),
    sign-in callbacks, and local development.
  - Profile pages (/u/…) and certificate checks (/verify/…) are grouped into one page each.
- **My dashboard (admins only): "Site visits"** for the last 30 days.
  - Visits today, last 7 days and last 30 days. A visit is one person on one day.
  - Page views, and the share of visits from signed-in members.
  - A visits-per-day chart, most-viewed pages, where visitors come from (Google, X, Instagram…),
    countries and devices.
  - API: `GET /api/admin/visits`, admins only.
- **Users tab:** total users, real users (test accounts left out) and real users who joined in the
  last 7 days. API: `GET /api/admin/users/summary`.
- **Vercel Web Analytics:** the `@vercel/analytics` component is added to the site. It only
  collects once Analytics is enabled in Vercel.

## Notes
- Visits count from the day the SQL is run; earlier visits weren't recorded.
- Days are counted in UTC (1 hour behind Lagos), the same as the other admin charts.

## Checks
- Backend: 108/108 tests pass (4 new visit-counting tests); type check and build OK.
- Frontend: type check, eslint and production build OK.
- Chrome with test data: My dashboard on laptop and phone, the Users tab, and the "not set up"
  message all show with no errors and no sideways scrolling.
