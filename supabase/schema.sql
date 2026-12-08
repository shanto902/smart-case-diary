-- Smart Case Diary: Supabase PostgreSQL Schema & Row-Level Security
-- Run this in your Supabase SQL Editor when enabling optional Cloud Sync.
-- Note: Local SQLite remains the primary offline-first storage.

create table if not exists public.cases (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  case_number text not null,
  case_year text not null default '',
  gr_number text not null default '',
  case_type text not null,
  police_station text not null default '',
  court_name text not null default '',
  party_name text not null,
  opposite_party_name text not null default '',
  represented_side text not null default 'বাদী পক্ষ',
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

alter table public.cases
  drop column if exists next_hearing_time;

alter table public.cases
  add column if not exists case_year text not null default '';

alter table public.cases
  add column if not exists gr_number text not null default '';

alter table public.cases
  add column if not exists represented_side text not null default 'বাদী পক্ষ';

-- User profiles table (stores Display Name + Phone alongside Email)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  phone text not null default '',
  diary_visibility text not null default 'private'
    check (diary_visibility in ('private', 'public')),
  diary_permission text not null default 'read'
    check (diary_permission in ('read', 'edit')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists diary_visibility text not null default 'private';

alter table public.profiles
  add column if not exists diary_permission text not null default 'read';

alter table public.profiles enable row level security;

drop policy if exists "Users can view and update own profile" on public.profiles;
create policy "Users can view and update own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Any logged-in user can discover public diaries
drop policy if exists "Authenticated users can view public profiles" on public.profiles;
create policy "Authenticated users can view public profiles"
  on public.profiles for select
  using (
    auth.uid() is not null
    and diary_visibility = 'public'
  );

-- Public diary: any authenticated user can read owner cases
drop policy if exists "Authenticated users can view public diary cases" on public.cases;
create policy "Authenticated users can view public diary cases"
  on public.cases for select
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = cases.user_id
        and p.diary_visibility = 'public'
    )
  );

-- Public diary with edit permission: update cases
drop policy if exists "Authenticated users can update public editable cases" on public.cases;
create policy "Authenticated users can update public editable cases"
  on public.cases for update
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = cases.user_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
    )
  )
  with check (
    auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = cases.user_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
    )
  );

-- Public diary with edit permission: delete cases
drop policy if exists "Authenticated users can delete public editable cases" on public.cases;
create policy "Authenticated users can delete public editable cases"
  on public.cases for delete
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = cases.user_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
    )
  );

-- Public diary activities readable
drop policy if exists "Authenticated users can view public diary activities" on public.case_activities;
create policy "Authenticated users can view public diary activities"
  on public.case_activities for select
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.cases c
      join public.profiles p on p.id = c.user_id
      where c.id = case_activities.case_id
        and p.diary_visibility = 'public'
    )
  );

-- Public editable diary: insert/update/delete activities
drop policy if exists "Authenticated users can insert public editable activities" on public.case_activities;
create policy "Authenticated users can insert public editable activities"
  on public.case_activities for insert
  with check (
    auth.uid() is not null
    and exists (
      select 1 from public.cases c
      join public.profiles p on p.id = c.user_id
      where c.id = case_activities.case_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
        and case_activities.user_id = c.user_id
    )
  );

drop policy if exists "Authenticated users can update public editable activities" on public.case_activities;
create policy "Authenticated users can update public editable activities"
  on public.case_activities for update
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.cases c
      join public.profiles p on p.id = c.user_id
      where c.id = case_activities.case_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
    )
  )
  with check (
    auth.uid() is not null
    and exists (
      select 1 from public.cases c
      join public.profiles p on p.id = c.user_id
      where c.id = case_activities.case_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
        and case_activities.user_id = c.user_id
    )
  );

drop policy if exists "Authenticated users can delete public editable activities" on public.case_activities;
create policy "Authenticated users can delete public editable activities"
  on public.case_activities for delete
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.cases c
      join public.profiles p on p.id = c.user_id
      where c.id = case_activities.case_id
        and p.diary_visibility = 'public'
        and p.diary_permission = 'edit'
    )
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', new.phone, '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    phone = excluded.phone,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Allow an authenticated user to permanently delete their own account and cascaded data
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_own_account() to authenticated;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
