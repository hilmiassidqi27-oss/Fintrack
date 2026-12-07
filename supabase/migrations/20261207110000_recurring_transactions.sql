create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  type text not null check (type in ('income','expense')),
  amount numeric(16,2) not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  description text check (description is null or char_length(description) <= 240),
  frequency text not null check (frequency in ('daily','weekly','monthly')),
  next_run_date date not null,
  schedule_day smallint not null check (schedule_day between 1 and 31),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists recurring_transactions_user_due_idx on public.recurring_transactions(user_id, is_active, next_run_date);
alter table public.recurring_transactions enable row level security;
create policy "Users can view own recurring transactions" on public.recurring_transactions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create own recurring transactions" on public.recurring_transactions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own recurring transactions" on public.recurring_transactions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own recurring transactions" on public.recurring_transactions for delete to authenticated using ((select auth.uid()) = user_id);
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.recurring_transactions to authenticated;

create table if not exists public.recurring_transaction_runs (
  id uuid primary key default gen_random_uuid(),
  recurring_id uuid not null references public.recurring_transactions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_date date not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint recurring_transaction_runs_once unique(recurring_id, occurrence_date)
);
create index if not exists recurring_transaction_runs_user_idx on public.recurring_transaction_runs(user_id, created_at desc);
alter table public.recurring_transaction_runs enable row level security;
create policy "Users can view own recurring runs" on public.recurring_transaction_runs for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.recurring_transaction_runs to authenticated;

create or replace function public.process_due_recurring_transaction(p_recurring_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_schedule public.recurring_transactions%rowtype;
  v_count integer := 0;
  v_transaction_id uuid;
  v_occurrence_date date;
  v_next_date date;
  v_month_start date;
  v_next_month date;
  v_day integer;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  select * into v_schedule from public.recurring_transactions
  where id = p_recurring_id and user_id = (select auth.uid()) and is_active = true for update;
  if not found then raise exception 'Schedule not found or inactive'; end if;
  while v_schedule.next_run_date <= current_date and v_count < 12 loop
    v_occurrence_date := v_schedule.next_run_date;
    insert into public.transactions(user_id, category_id, type, amount, description, transaction_date)
    values (v_schedule.user_id, v_schedule.category_id, v_schedule.type, v_schedule.amount,
      coalesce(nullif(v_schedule.description, ''), v_schedule.title), v_occurrence_date)
    returning id into v_transaction_id;
    insert into public.recurring_transaction_runs(recurring_id, user_id, occurrence_date, transaction_id)
    values (v_schedule.id, v_schedule.user_id, v_occurrence_date, v_transaction_id)
    on conflict (recurring_id, occurrence_date) do nothing;
    if not found then
      delete from public.transactions where id = v_transaction_id;
    else
      v_count := v_count + 1;
    end if;
    if v_schedule.frequency = 'daily' then
      v_next_date := v_occurrence_date + 1;
    elsif v_schedule.frequency = 'weekly' then
      v_next_date := v_occurrence_date + 7;
    else
      v_month_start := (date_trunc('month', v_occurrence_date) + interval '1 month')::date;
      v_next_month := (v_month_start + interval '1 month - 1 day')::date;
      v_day := least(v_schedule.schedule_day, extract(day from v_next_month)::integer);
      v_next_date := v_month_start + (v_day - 1);
    end if;
    update public.recurring_transactions set next_run_date = v_next_date, updated_at = now() where id = v_schedule.id;
    v_schedule.next_run_date := v_next_date;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.process_due_recurring_transaction(uuid) from public, anon;
grant execute on function public.process_due_recurring_transaction(uuid) to authenticated;
