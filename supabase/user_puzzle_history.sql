-- Per-user puzzle history. Run in the Supabase SQL editor.
-- The app picks puzzles that are NOT in this table for the signed-in user; when every puzzle
-- of a lesson has been seen it falls back to mirrored / colour-flipped variants (ids like "3.2~mc"),
-- and only then to the least recently seen puzzle.
create table if not exists public.user_puzzle_history (
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  puzzle_id text not null,                     -- "<lesson>.<question>" plus optional "~m", "~c" or "~mc"
  lesson_id int  not null check (lesson_id between 1 and 20),
  outcome   text not null default 'seen' check (outcome in ('seen','passed','missed')),
  seen_at   timestamptz not null default now(),
  primary key (user_id, puzzle_id)
);
alter table public.user_puzzle_history enable row level security;
create policy "own history: read"   on public.user_puzzle_history for select using (user_id = auth.uid());
create policy "own history: insert" on public.user_puzzle_history for insert with check (user_id = auth.uid());
create policy "own history: update" on public.user_puzzle_history for update using (user_id = auth.uid()) with check (user_id = auth.uid());
