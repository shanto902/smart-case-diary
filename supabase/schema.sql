-- Smart Case Diary: Supabase PostgreSQL Schema & Row-Level Security
-- Run this in your Supabase SQL Editor when enabling optional Cloud Sync.
-- Note: Local SQLite remains the primary offline-first storage.

create table if not exists public.cases (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  case_number text not null,
  case_type text not null,
  police_station text not null default '',
  court_name text not null default '',
  party_name text not null,
  opposite_party_name text not null default '',
  sections_and_act text not null default '',
  filing_date text not null default '',
  next_hearing_date text not null default '',
  status text not null default 'চলমান',
  notes text not null default '',
  client_phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.case_activities (
  id text primary key,
  case_id text not null references public.cases(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date text not null,
  activity_type text not null,
  title text not null,
  description text not null default '',
  next_date text not null default '',
  created_at timestamptz not null default now()
);

-- Individual case sharing
create table if not exists public.case_shares (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  shared_with_email text not null,
  permission text not null default 'read' check (permission in ('read', 'edit')),
  created_at timestamptz not null default now()
);

-- Entire diary sharing
create table if not exists public.diary_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  shared_with_email text not null,
  permission text not null default 'read' check (permission in ('read', 'edit')),
  created_at timestamptz not null default now()
);

alter table public.cases enable row level security;
alter table public.case_activities enable row level security;
alter table public.case_shares enable row level security;
alter table public.diary_shares enable row level security;

-- Owner full access + shared read access for cases
drop policy if exists "Owner can manage own cases" on public.cases;
create policy "Owner can manage own cases"
  on public.cases for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Shared users can view shared cases or diaries" on public.cases;
create policy "Shared users can view shared cases or diaries"
  on public.cases for select
  using (
    exists (
      select 1 from public.case_shares cs
      where cs.case_id = cases.id
        and lower(cs.shared_with_email) = lower(auth.jwt() ->> 'email')
    )
    or exists (
      select 1 from public.diary_shares ds
      where ds.owner_id = cases.user_id
        and lower(ds.shared_with_email) = lower(auth.jwt() ->> 'email')
    )
  );

-- Owner full access for activities
drop policy if exists "Owner can manage own case activities" on public.case_activities;
create policy "Owner can manage own case activities"
  on public.case_activities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Owner can manage case shares" on public.case_shares;
create policy "Owner can manage case shares"
  on public.case_shares for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owner can manage diary shares" on public.diary_shares;
create policy "Owner can manage diary shares"
  on public.diary_shares for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Helper RPC so users registered with Email + Phone metadata can log in using their Phone number
create or replace function public.get_email_by_phone(p_phone text)
returns text
language sql
security definer
set search_path = public
as $$
  select email
  from auth.users
  where raw_user_meta_data->>'phone' = p_phone
     or phone = p_phone
  limit 1;
$$;

grant execute on function public.get_email_by_phone(text) to anon, authenticated;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
