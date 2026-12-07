drop policy if exists "Users can create own recurring runs" on public.recurring_transaction_runs;
create policy "Users can create own recurring runs"
on public.recurring_transaction_runs for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.recurring_transactions s where s.id = recurring_id and s.user_id = (select auth.uid()))
  and exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = (select auth.uid()))
);
grant insert on public.recurring_transaction_runs to authenticated;
