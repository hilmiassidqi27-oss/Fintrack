-- Least-privilege hardening for public tables.
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated, public;
alter default privileges in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated, public;

-- A row may only reference a global category or a category owned by the same user.
drop policy if exists transactions_insert_own on public.transactions;
create policy transactions_insert_own
on public.transactions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.categories c
      where c.id = transactions.category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  )
);

drop policy if exists transactions_update_own on public.transactions;
create policy transactions_update_own
on public.transactions for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.categories c
      where c.id = transactions.category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  )
);

drop policy if exists "Users can create their own budgets" on public.budgets;
create policy "Users can create their own budgets"
on public.budgets for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.categories c
    where c.id = budgets.category_id
      and (c.user_id is null or c.user_id = (select auth.uid()))
  )
);

drop policy if exists "Users can update their own budgets" on public.budgets;
create policy "Users can update their own budgets"
on public.budgets for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.categories c
    where c.id = budgets.category_id
      and (c.user_id is null or c.user_id = (select auth.uid()))
  )
);

drop policy if exists "Users can create own recurring transactions" on public.recurring_transactions;
create policy "Users can create own recurring transactions"
on public.recurring_transactions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.categories c
      where c.id = recurring_transactions.category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  )
);

drop policy if exists "Users can update own recurring transactions" on public.recurring_transactions;
create policy "Users can update own recurring transactions"
on public.recurring_transactions for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.categories c
      where c.id = recurring_transactions.category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  )
);
