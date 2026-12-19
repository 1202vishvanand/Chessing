-- Chessing database. Paste into the Supabase SQL editor and run once. Safe to re-run.
-- Every table has Row Level Security: a signed-in user can only touch rows where the user is themselves.

-- 1. profiles: one row per auth user. `state` holds that user's progress (level, lessons passed, stats, review schedule, games).
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player' check (char_length(display_name) <= 40),
  state        jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: read own"   on public.profiles for select using (id = auth.uid());
create policy "profiles: insert own" on public.profiles for insert with check (id = auth.uid());
create policy "profiles: update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- the app may only change these two columns
revoke update on public.profiles from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (display_name, state) on public.profiles to authenticated;

create or replace function public.touch_profile() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_profile();

-- create the profile automatically when someone signs up
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email,'@',1), 'Player'), 40))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 2. user_puzzle_history: every puzzle a user has been shown. The app never serves an id that is already here
--    (ids look like "3.2", or "3.2~m" / "3.2~c" / "3.2~mc" for a mirrored or colour-flipped copy).
create table if not exists public.user_puzzle_history (
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  puzzle_id text not null check (puzzle_id ~ '^[0-9]{1,2}\.[0-9]{1,3}(~(m|c|mc))?$'),
  lesson_id int  not null check (lesson_id between 1 and 20),
  outcome   text not null default 'seen' check (outcome in ('seen','passed','missed')),
  seen_at   timestamptz not null default now(),
  primary key (user_id, puzzle_id)
);
alter table public.user_puzzle_history enable row level security;
drop policy if exists "history: read own"   on public.user_puzzle_history;
drop policy if exists "history: insert own" on public.user_puzzle_history;
drop policy if exists "history: update own" on public.user_puzzle_history;
create policy "history: read own"   on public.user_puzzle_history for select using (user_id = auth.uid());
create policy "history: insert own" on public.user_puzzle_history for insert with check (user_id = auth.uid());
create policy "history: update own" on public.user_puzzle_history for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.user_puzzle_history from anon;
grant select, insert, update on public.user_puzzle_history to authenticated;

create or replace function public.history_guard() returns trigger language plpgsql as $$
begin
  if split_part(new.puzzle_id, '.', 1)::int <> new.lesson_id then raise exception 'puzzle does not belong to that lesson'; end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id; new.puzzle_id := old.puzzle_id; new.seen_at := old.seen_at;
    if old.outcome = 'passed' then new.outcome := 'passed'; end if;   -- never downgrade a pass
  end if;
  return new;
end $$;
drop trigger if exists history_guard on public.user_puzzle_history;
create trigger history_guard before insert or update on public.user_puzzle_history for each row execute function public.history_guard();
