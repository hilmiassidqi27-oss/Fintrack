-- Debt & Installment Tracker with strict per-user row ownership.
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  creditor text not null check (char_length(trim(creditor)) between 1 and 100),
  debt_type text not null default 'other' check (debt_type in ('credit_card','personal_loan','mortgage','vehicle','paylater','other')),
  principal_amount numeric(16,2) not null check (principal_amount > 0),
  outstanding_amount numeric(16,2) not null check (outstanding_amount >= 0 and outstanding_amount <= principal_amount),
  monthly_payment numeric(16,2) not null default 0 check (monthly_payment >= 0),
  interest_rate numeric(7,3) not null default 0 check (interest_rate >= 0 and interest_rate <= 100),
  due_date date,
  status text not null default 'active' check (status in ('active','paid')),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists debts_user_status_idx on public.debts(user_id, status);
alter table public.debts enable row level security;
create policy "Users can view their own debts" on public.debts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own debts" on public.debts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own debts" on public.debts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own debts" on public.debts for delete to authenticated using ((select auth.uid()) = user_id);
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.debts to authenticated;
