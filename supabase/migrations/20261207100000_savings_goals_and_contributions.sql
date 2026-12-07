create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  target_amount numeric(16,2) not null check (target_amount > 0),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists savings_goals_user_created_idx on public.savings_goals(user_id, created_at desc);
alter table public.savings_goals enable row level security;
create policy "Users can view own savings goals" on public.savings_goals for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own savings goals" on public.savings_goals for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own savings goals" on public.savings_goals for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own savings goals" on public.savings_goals for delete to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.savings_goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(16,2) not null check (amount > 0),
  contribution_date date not null default current_date,
  note text check (note is null or char_length(note) <= 240),
  created_at timestamptz not null default now()
);
create index if not exists savings_goal_contributions_goal_date_idx on public.savings_goal_contributions(goal_id, contribution_date desc);
create index if not exists savings_goal_contributions_user_idx on public.savings_goal_contributions(user_id);
alter table public.savings_goal_contributions enable row level security;
create policy "Users can view own goal contributions" on public.savings_goal_contributions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own goal contributions" on public.savings_goal_contributions for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.savings_goals g where g.id = goal_id and g.user_id = (select auth.uid()))
);
create policy "Users can delete own goal contributions" on public.savings_goal_contributions for delete to authenticated using ((select auth.uid()) = user_id);
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.savings_goals to authenticated;
grant select, insert, delete on public.savings_goal_contributions to authenticated;
