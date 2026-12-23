-- Site visits: one row per page view, for the admin dashboard.
-- No cookies and nothing stored on the visitor's device. `visitor` is a hash of IP, browser and
-- date that changes every day, so a person can be counted once a day but never followed across days.
create table if not exists site_visits (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  path text not null,
  visitor text not null,
  referrer_host text,
  country text,
  device text not null default 'desktop',
  signed_in boolean not null default false
);

create index if not exists site_visits_created_at_idx on site_visits (created_at desc);

-- Only the API (service role) reads and writes it.
alter table site_visits enable row level security;
