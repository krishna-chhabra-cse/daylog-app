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
