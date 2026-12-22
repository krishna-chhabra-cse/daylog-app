-- Daylog sync table. Run once in Supabase: SQL Editor → New query → paste → Run.
-- One row per day ("day:2026-11-13") plus one "meta" row (settings, diet plan, dates) per user.

create table if not exists public.daylog_docs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key        text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.daylog_docs enable row level security;

-- Each signed-in user can read and write only their own rows.
drop policy if exists "daylog own rows" on public.daylog_docs;
create policy "daylog own rows" on public.daylog_docs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Only signed-in users may touch the table at all (needed if the Data API does not auto-expose new tables).
revoke all on public.daylog_docs from anon;
grant select, insert, update, delete on public.daylog_docs to authenticated;

-- ---------- Family viewers (added 2026-11-14) ----------
-- People (e.g. Mom) who may read one owner's days. The owner creates an invite code; the viewer signs in and claims it.
-- Safe to run again.
create table if not exists public.daylog_viewers (
  code         text        primary key default replace(gen_random_uuid()::text, '-', ''),
  owner_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  viewer_id    uuid        references auth.users (id) on delete cascade,
  viewer_email text,
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz
);
create index if not exists daylog_viewers_owner_idx  on public.daylog_viewers (owner_id);
create index if not exists daylog_viewers_viewer_idx on public.daylog_viewers (viewer_id, owner_id);
create unique index if not exists daylog_viewers_once on public.daylog_viewers (owner_id, viewer_id) where viewer_id is not null;

alter table public.daylog_viewers enable row level security;

drop policy if exists "owner reads invites" on public.daylog_viewers;
create policy "owner reads invites" on public.daylog_viewers for select to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = viewer_id);
drop policy if exists "owner creates invites" on public.daylog_viewers;
create policy "owner creates invites" on public.daylog_viewers for insert to authenticated
  with check ((select auth.uid()) = owner_id and viewer_id is null and viewer_email is null and accepted_at is null);
drop policy if exists "owner removes viewers" on public.daylog_viewers;
create policy "owner removes viewers" on public.daylog_viewers for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.daylog_viewers from anon;
grant select, insert, delete on public.daylog_viewers to authenticated;

-- A viewer may read the owner's rows, except private notes ("private:DATE"). Viewers can never write.
drop policy if exists "daylog viewers read" on public.daylog_docs;
create policy "daylog viewers read" on public.daylog_docs for select to authenticated
  using (key not like 'private:%' and exists (
    select 1 from public.daylog_viewers v where v.owner_id = daylog_docs.user_id and v.viewer_id = (select auth.uid())));

-- Claim an invite (valid 7 days, single use). Returns the owner's id, or null if the code is wrong, used or expired.
create or replace function public.daylog_accept_invite(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_me uuid := auth.uid();
begin
  if v_me is null then return null; end if;
  select v.owner_id into v_owner from public.daylog_viewers v where v.code = p_code;
  if v_owner is null or v_owner = v_me then return null; end if;
  if exists (select 1 from public.daylog_viewers v where v.owner_id = v_owner and v.viewer_id = v_me) then
    delete from public.daylog_viewers v where v.code = p_code and v.viewer_id is null;   -- already following: drop the spare invite
    return v_owner;
  end if;
  update public.daylog_viewers v
     set viewer_id = v_me, accepted_at = now(),
         viewer_email = (select u.email from auth.users u where u.id = v_me)
   where v.code = p_code and v.viewer_id is null and v.created_at > now() - interval '7 days';
  if not found then return null; end if;
  return v_owner;
end $$;
revoke execute on function public.daylog_accept_invite(text) from public, anon;
grant execute on function public.daylog_accept_invite(text) to authenticated;

-- The invite page shows who sent it before the viewer signs in: only the owner's display name, only for a live code.
create or replace function public.daylog_invite_name(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(d.data -> 'settings' ->> 'name'), ''), 'Someone')
    from public.daylog_viewers v
    left join public.daylog_docs d on d.user_id = v.owner_id and d.key = 'meta'
   where v.code = p_code and v.viewer_id is null and v.created_at > now() - interval '7 days';
$$;
revoke execute on function public.daylog_invite_name(text) from public;
grant execute on function public.daylog_invite_name(text) to anon, authenticated;

-- Instant sync: devices listen for changes to their own rows (Realtime respects the RLS policies above), then
-- download the changed rows with a normal select. Safe to run again: skips if the table is already added.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daylog_docs') then
    alter publication supabase_realtime add table public.daylog_docs;
  end if;
end $$;

-- AI capture: a per-user, per-day counter so the AI function can cap how many reads a day it makes.
create table if not exists public.daylog_ai_usage (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day     date not null default current_date,
  n       integer not null default 0 check (n >= 0),
  primary key (user_id, day)
);
alter table public.daylog_ai_usage enable row level security;
-- People may read their own count, never change it: otherwise anyone could reset their own daily limit.
-- Only daylog_ai_take below writes it.
revoke all on public.daylog_ai_usage from authenticated, anon;
drop policy if exists "ai usage own rows" on public.daylog_ai_usage;
drop policy if exists "ai usage read own" on public.daylog_ai_usage;
create policy "ai usage read own" on public.daylog_ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);
grant select on public.daylog_ai_usage to authenticated;

-- Counts one AI read for the signed-in user today and returns the new total. Runs as its owner (security definer),
-- since callers can no longer write the table, and only ever for auth.uid(), so nobody can touch another count.
create or replace function public.daylog_ai_take()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v int;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  insert into public.daylog_ai_usage (user_id, day, n) values (uid, current_date, 1)
  on conflict (user_id, day) do update set n = public.daylog_ai_usage.n + 1
  returning n into v;
  return v;
end $$;
revoke execute on function public.daylog_ai_take() from public, anon;
grant execute on function public.daylog_ai_take() to authenticated;

-- Meal reminders: each phone's push address (one row per device), and a log so each reminder goes out once a day.
create table if not exists public.daylog_push (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  tz         text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);
create index if not exists daylog_push_user on public.daylog_push (user_id);
alter table public.daylog_push enable row level security;
drop policy if exists "push own rows" on public.daylog_push;
create policy "push own rows" on public.daylog_push for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.daylog_push to authenticated;

-- Only the reminder function (server key) touches this one.
create table if not exists public.daylog_push_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  slot    text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, day, slot)
);
alter table public.daylog_push_sent enable row level security;
revoke all on public.daylog_push_sent from anon, authenticated;

-- Every 5 minutes, ask the reminder function (supabase/functions/daylog-push) to send whatever is due.
-- Only the cron jobs may ask: each call carries the x-cron-secret header, read from the vault secret
-- daylog_cron_secret, and the function refuses tick and timers without it (it reads the same value from its
-- CRON_SECRET secret). The vault secret is made once here with a random value. Copy it into the function's secrets:
--   select decrypted_secret from vault.decrypted_secrets where name = 'daylog_cron_secret';
--   then Supabase -> Edge Functions -> Secrets -> CRON_SECRET = that value.
-- Do that and deploy the function at the same time as running this, or reminders stop until both match.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'daylog_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'daylog_cron_secret');
  end if;
end $$;
select cron.schedule(
  'daylog-meal-reminders',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://kurjdqvchzvlhqwmalme.supabase.co/functions/v1/daylog-push',
       body := '{"action":"tick"}'::jsonb,
       headers := jsonb_build_object('Content-Type', 'application/json',
         'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'daylog_cron_secret'))
     ) $$
);

-- Steps from your phone: one row per day, written by the private steps inbox (supabase/functions/daylog-steps)
-- or by the app. One private inbox link per person; only a SHA-256 hash of its secret is stored.
create table if not exists public.daylog_steps (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,
  steps      integer not null check (steps >= 0 and steps <= 200000),
  source     text not null default 'phone',
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daylog_steps enable row level security;
drop policy if exists "steps own rows" on public.daylog_steps;
create policy "steps own rows" on public.daylog_steps for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.daylog_steps to authenticated;

create table if not exists public.daylog_inbox (
  token_hash text primary key,
  user_id    uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.daylog_inbox enable row level security;
drop policy if exists "inbox own rows" on public.daylog_inbox;
create policy "inbox own rows" on public.daylog_inbox for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, delete on public.daylog_inbox to authenticated;

-- Focus timer alerts: while a timer runs, the app saves when it ends (one row per person). The reminder function
-- sends "Time's up" to the phone at that moment, even when Daylog is in the background. Pausing or stopping deletes it.
create table if not exists public.daylog_timers (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  end_at     timestamptz not null,
  title      text not null default 'Time''s up' check (length(title) <= 120),
  body       text not null default '' check (length(body) <= 300),
  updated_at timestamptz not null default now()
);
alter table public.daylog_timers enable row level security;
drop policy if exists "timers own rows" on public.daylog_timers;
create policy "timers own rows" on public.daylog_timers for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.daylog_timers to authenticated;

-- Every 30 seconds, if a timer has ended, ask the reminder function to send it. Nothing is called otherwise.
select cron.schedule(
  'daylog-timers',
  '30 seconds',
  $$ select net.http_post(
       url := 'https://kurjdqvchzvlhqwmalme.supabase.co/functions/v1/daylog-push',
       body := '{"action":"timers"}'::jsonb,
       headers := jsonb_build_object('Content-Type', 'application/json',
         'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'daylog_cron_secret'))
     ) where exists (select 1 from public.daylog_timers where end_at <= now() + interval '5 seconds') $$
);

-- ---------- Love from family (added 2026-11-23) ----------
-- A viewer can send a heart for one of the owner's days. Safe to run again.
alter table public.daylog_viewers add column if not exists label text check (label is null or char_length(label) <= 30);
-- The owner may rename a viewer ("Mom"), and change nothing else on that row.
drop policy if exists "owner names viewers" on public.daylog_viewers;
create policy "owner names viewers" on public.daylog_viewers for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
revoke update on public.daylog_viewers from authenticated;
grant update (label) on public.daylog_viewers to authenticated;

create table if not exists public.daylog_hearts (
  owner_id   uuid        not null references auth.users (id) on delete cascade,
  day        date        not null,
  viewer_id  uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, day, viewer_id)
);
create index if not exists daylog_hearts_viewer_idx on public.daylog_hearts (viewer_id, owner_id);
alter table public.daylog_hearts enable row level security;

drop policy if exists "hearts visible to both sides" on public.daylog_hearts;
create policy "hearts visible to both sides" on public.daylog_hearts for select to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = viewer_id);
drop policy if exists "viewers send hearts" on public.daylog_hearts;
create policy "viewers send hearts" on public.daylog_hearts for insert to authenticated
  with check ((select auth.uid()) = viewer_id and exists (
    select 1 from public.daylog_viewers v where v.owner_id = daylog_hearts.owner_id and v.viewer_id = (select auth.uid())));
drop policy if exists "viewers take back hearts" on public.daylog_hearts;
create policy "viewers take back hearts" on public.daylog_hearts for delete to authenticated
  using ((select auth.uid()) = viewer_id);

revoke all on public.daylog_hearts from anon;
grant select, insert, delete on public.daylog_hearts to authenticated;

-- ---------- Hardening (added 2026-12-02) ----------
-- Two sections above changed; on an existing project run them again (or the whole file, which is safe to run again):
-- 1. "AI capture": the daily AI counter can only be read by its owner now, and daylog_ai_take counts as its owner
--    (security definer). The app keeps working before and after this runs.
-- 2. "Every 5 minutes" and "Every 30 seconds": the cron jobs send x-cron-secret. Copy the vault secret into the
--    function's CRON_SECRET and deploy supabase/functions/daylog-push at the same time, or reminders stop until both match.
-- Optional: set PUSH_ACT_SECRET (any long random value) in the function's secrets to sign notification buttons with
-- their own key. Buttons on reminders sent before that stop saving and open Daylog instead, for at most an hour.

-- ---------- Public sign-ups (added 2026-12-23) ----------
-- Delete account: a signed-in person removes their own account. Every Daylog table points at auth.users with
-- "on delete cascade", so their rows, invites, hearts, reminders and AI count go with it. It takes no argument and
-- only ever uses auth.uid(), so nobody can delete anyone else. Safe to run again.
create or replace function public.daylog_delete_account()
returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = v_me;
end $$;
revoke execute on function public.daylog_delete_account() from public, anon;
grant execute on function public.daylog_delete_account() to authenticated;

-- pg_cron keeps a row for every run and never clears them; with a job every 30 seconds that fills the database.
-- Once a day, drop the ones older than 3 days.
select cron.schedule('daylog-cron-cleanup', '17 3 * * *',
  $$ delete from cron.job_run_details where start_time < now() - interval '3 days' $$);

-- Signed-out visitors never use these tables. Row Level Security already returns them nothing; this removes the access too.
revoke all on public.daylog_push, public.daylog_steps, public.daylog_inbox, public.daylog_timers from anon;
