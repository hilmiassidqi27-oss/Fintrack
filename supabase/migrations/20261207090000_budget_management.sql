-- Budget Management: monthly category budgets with owner-scoped access.
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount numeric(16,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_user_category_month_key unique (user_id, category_id, month)
);
create index if not exists budgets_user_month_idx on public.budgets(user_id, month);
alter table public.budgets enable row level security;
create policy "Users can view their own budgets" on public.budgets for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own budgets" on public.budgets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own budgets" on public.budgets for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own budgets" on public.budgets for delete to authenticated using ((select auth.uid()) = user_id);
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.budgets to authenticated;
