-- Nunio website database. Paste all of this into the Supabase SQL editor
-- and press Run. It is safe to run more than once.
--
-- Who can see what: row level security is on with no policies, and the
-- browser roles get no rights at all. Only the website's own server
-- functions, using the secret key, can read or write. Nothing in here
-- stores quiz answers, IP addresses or cookies.

-- 1. Waitlist: one row per email.
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null unique check (char_length(email) between 3 and 254 and email = lower(email)),
  source text check (char_length(source) <= 40),
  country text check (char_length(country) <= 4),
  region text check (char_length(region) <= 12)
);
-- The page language at signup, so the launch email can go out in it.
alter table public.waitlist add column if not exists lang text check (lang in ('en', 'es'));

-- 2. Events: anonymous page and button activity for the dashboard.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- A code that changes every day; never an IP address or a cookie.
  visitor text not null check (char_length(visitor) <= 40),
  name text not null check (char_length(name) <= 40),
  page text,
  button text,
  device text,
  referrer text,
  country text,
  region text,
  props jsonb not null default '{}'::jsonb
);

-- 3. Purchases: one row per paid report, written by the Stripe webhook.
create table if not exists public.purchases (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  stripe_session text not null unique,
  amount integer not null check (amount >= 0),
  currency text not null default 'usd',
  country text,
  region text,
  visitor text
);

-- When the owner was emailed about the sale; empty if not (yet).
alter table public.purchases add column if not exists notified_at timestamptz;

create index if not exists events_created_at_idx on public.events (created_at);
create index if not exists events_name_idx on public.events (name, created_at);
create index if not exists waitlist_created_at_idx on public.waitlist (created_at);
create index if not exists purchases_created_at_idx on public.purchases (created_at);

-- Lock the tables to the server.
alter table public.waitlist enable row level security;
alter table public.events enable row level security;
alter table public.purchases enable row level security;
revoke all on public.waitlist, public.events, public.purchases from anon, authenticated;

-- Check: this should list the three tables, each with rls_on = true.
select tablename, rowsecurity as rls_on
from pg_tables
where schemaname = 'public' and tablename in ('waitlist', 'events', 'purchases')
order by tablename;
