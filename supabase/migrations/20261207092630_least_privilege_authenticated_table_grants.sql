-- Remove broad DML grants and re-grant only operations used by the application.
revoke all privileges on all tables in schema public from anon, authenticated, public;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.savings_goals to authenticated;
grant select, insert, delete on public.savings_goal_contributions to authenticated;
grant select, insert, update, delete on public.recurring_transactions to authenticated;
grant select, insert on public.recurring_transaction_runs to authenticated;
grant select, insert, update, delete on public.debts to authenticated;
