-- DAYSPACE schema
-- Run in the Supabase SQL editor (or `supabase db push`). Every user-owned table is protected by
-- Row Level Security so a signed-in user can only ever read and write their own rows.
-- Column names are the snake_case versions of the fields used by the app, so the client can map them 1:1.

create extension if not exists "pgcrypto";

-- keep updated_at fresh when the client forgets to send it
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = coalesce(new.updated_at, now());
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_emoji text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- create a profile row automatically for every new user
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'name', '')) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- user preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- dashboards & widgets
create table if not exists public.dashboards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  kind text not null default 'custom' check (kind in ('personal', 'work', 'entertainment', 'custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.widgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  dashboard_id uuid not null references public.dashboards (id) on delete cascade,
  type text not null,
  position int not null default 0,
  w int not null default 4 check (w between 1 and 12),
  h int not null default 3 check (h between 1 and 12),
  minimized boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists widgets_dashboard_idx on public.widgets (dashboard_id, position);

-- ---------------------------------------------------------------- calendar
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  start timestamptz not null,
  "end" timestamptz not null,
  all_day boolean not null default false,
  category_id text,
  color text,
  description text not null default '',
  location text not null default '',
  recurrence jsonb,
  exdates text[] not null default '{}',
  reminder_minutes int,
  task_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists calendar_events_user_start_idx on public.calendar_events (user_id, start);

-- ---------------------------------------------------------------- tasks
create table if not exists public.task_lists (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#9585F5',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  priority text not null default 'none' check (priority in ('none', 'low', 'medium', 'high')),
  due_date date,
  due_time time,
  list_id text,
  category text not null default '',
  tags text[] not null default '{}',
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  subtasks jsonb not null default '[]'::jsonb,
  recurrence text not null default 'none',
  reminder_minutes int,
  "order" double precision not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_user_list_idx on public.tasks (user_id, list_id);

-- ---------------------------------------------------------------- notes
create table if not exists public.note_folders (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table if not exists public.note_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#9585F5',
  unique (user_id, name)
);
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  content text not null default '',
  preview text not null default '',
  folder_id text,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  pinned boolean not null default false,
  archived boolean not null default false,
  deleted_at timestamptz,
  attachments jsonb not null default '[]'::jsonb, -- metadata only; files stay on the device
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_user_updated_idx on public.notes (user_id, updated_at desc);

-- ---------------------------------------------------------------- utilities
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  url text not null,
  category text not null default '',
  favorite boolean not null default false,
  icon text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#9585F5',
  icon text not null default '',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.habit_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  date date not null,
  unique (habit_id, date)
);
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'expense' check (type in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount >= 0),
  category text not null default 'Other',
  note text not null default '',
  date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists expenses_user_date_idx on public.expenses (user_id, date desc);

-- Spotify: connection status only. Access/refresh tokens are NEVER stored here; they stay in the
-- browser that authorised them (PKCE public client, no client secret).
create table if not exists public.spotify_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  spotify_user_id text not null,
  display_name text not null default '',
  product text not null default '',
  scopes text[] not null default '{}',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
do $$
declare t text;
begin
  foreach t in array array['user_preferences','dashboards','widgets','calendar_events','task_lists','tasks','note_folders','note_tags','notes','bookmarks','habits','habit_entries','expenses','spotify_connections'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user_idx', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- widgets must belong to a dashboard the user owns
drop policy if exists "widget dashboard owner" on public.widgets;
create policy "widget dashboard owner" on public.widgets as restrictive for all to authenticated
  using (exists (select 1 from public.dashboards d where d.id = dashboard_id and d.user_id = (select auth.uid())))
  with check (exists (select 1 from public.dashboards d where d.id = dashboard_id and d.user_id = (select auth.uid())));
