-- The Nunio inbox. Paste all of this into the Supabase SQL editor and press
-- Run. It is safe to run again: it only adds what is missing.
--
-- Only the server (with the secret key) reads and writes these: row level
-- security is on with no policies, so the public keys see nothing.

create extension if not exists pgcrypto;

create table if not exists public.mail_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  mailbox text not null,
  direction text not null check (direction in ('in', 'out')),
  folder text not null default 'inbox' check (folder in ('inbox', 'sent', 'drafts', 'archive', 'spam', 'trash')),
  thread_id uuid not null,
  message_id text,
  in_reply_to text,
  refs text,
  subject_key text not null default '',
  from_addr text not null,
  from_name text,
  to_addrs jsonb not null default '[]',
  cc_addrs jsonb not null default '[]',
  reply_to text,
  subject text not null default '',
  text_body text,
  html_body text,
  snippet text not null default '',
  sent_at timestamptz not null default now(),
  is_read boolean not null default false,
  is_starred boolean not null default false,
  attachments jsonb not null default '[]',
  raw_path text,
  resend_id text,
  author text check (author in ('you', 'claude')),
  note text,
  draft_of text
);

-- Full-text search over subject, people and body.
alter table public.mail_messages add column if not exists search tsvector
  generated always as (
    to_tsvector('simple',
      coalesce(subject, '') || ' ' || coalesce(from_name, '') || ' ' || from_addr || ' ' ||
      coalesce(to_addrs::text, '') || ' ' || left(coalesce(text_body, ''), 100000))
  ) stored;

create index if not exists mail_messages_list on public.mail_messages (mailbox, folder, sent_at desc);
create index if not exists mail_messages_folder on public.mail_messages (folder, sent_at desc);
create index if not exists mail_messages_thread on public.mail_messages (thread_id, sent_at);
create index if not exists mail_messages_message_id on public.mail_messages (message_id);
create index if not exists mail_messages_subject on public.mail_messages (mailbox, subject_key, sent_at desc);
create index if not exists mail_messages_search on public.mail_messages using gin (search);

alter table public.mail_messages enable row level security;

-- Unread and total per address and folder, for the sidebar.
create or replace function public.mail_counts()
returns table (mailbox text, folder text, unread bigint, total bigint)
language sql stable security invoker set search_path = public
as $$
  select mailbox, folder, count(*) filter (where not is_read), count(*)
  from public.mail_messages group by mailbox, folder
$$;
revoke all on function public.mail_counts() from public, anon, authenticated;
grant execute on function public.mail_counts() to service_role;

-- A private bucket for attachments and the original .eml files.
insert into storage.buckets (id, name, public)
values ('mail', 'mail', false)
on conflict (id) do nothing;

select 'mail_messages' as table_name,
       (select relrowsecurity from pg_class where oid = 'public.mail_messages'::regclass) as rls_on,
       (select count(*) from storage.buckets where id = 'mail') as bucket_ready;
