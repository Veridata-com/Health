-- Nunio website tables. Run once in the Supabase SQL editor.
-- Row level security is on with no policies: only the site's server
-- functions (service role key) can read or write. The browser never can.

create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null unique check (char_length(email) <= 254),
  source text,
  country text,
  region text
);

create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- A hash that changes every day; never an IP address or a cookie.
  visitor text not null,
  name text not null,
  page text,
  button text,
  device text,
  referrer text,
  country text,
  region text,
  props jsonb not null default '{}'::jsonb
);

create table if not exists public.purchases (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  stripe_session text not null unique,
  amount integer not null,
  currency text not null default 'usd',
  country text,
  region text,
  visitor text
);

create index if not exists events_created_at_idx on public.events (created_at);
create index if not exists events_name_idx on public.events (name, created_at);
create index if not exists waitlist_created_at_idx on public.waitlist (created_at);
create index if not exists purchases_created_at_idx on public.purchases (created_at);

alter table public.waitlist enable row level security;
alter table public.events enable row level security;
alter table public.purchases enable row level security;
