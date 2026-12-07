create extension if not exists pgcrypto;
create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text,opening_balance numeric(18,2) not null default 0 check(opening_balance>=0),
 preferred_theme text not null default 'system' check(preferred_theme in('light','dark','system')),
 created_at timestamptz not null default now()
);
create table if not exists public.categories(
 id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 60),
 type text not null check(type in('income','expense')),icon text,created_at timestamptz not null default now(),
 unique(user_id,name,type)
);
create table if not exists public.transactions(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 category_id uuid references public.categories(id) on delete set null,
 type text not null check(type in('income','expense')),amount numeric(18,2) not null check(amount>0),
 description text check(description is null or length(description)<=240),
 transaction_date date not null default current_date,created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists transactions_user_date_idx on public.transactions(user_id,transaction_date desc);
alter table public.profiles enable row level security;alter table public.categories enable row level security;alter table public.transactions enable row level security;
create policy "profiles_select_own" on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check(id=(select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy "categories_read_global_or_own" on public.categories for select to authenticated using(user_id is null or user_id=(select auth.uid()));
create policy "categories_insert_own" on public.categories for insert to authenticated with check(user_id=(select auth.uid()));
create policy "categories_update_own" on public.categories for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "categories_delete_own" on public.categories for delete to authenticated using(user_id=(select auth.uid()));
create policy "transactions_select_own" on public.transactions for select to authenticated using(user_id=(select auth.uid()));
create policy "transactions_insert_own" on public.transactions for insert to authenticated with check(user_id=(select auth.uid()));
create policy "transactions_update_own" on public.transactions for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "transactions_delete_own" on public.transactions for delete to authenticated using(user_id=(select auth.uid()));
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''));return new;end;$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
insert into public.categories(user_id,name,type,icon) values
(null,'Gaji','income','wallet'),(null,'Bonus','income','gift'),(null,'Freelance','income','laptop'),
(null,'Pendapatan lainnya','income','plus-circle'),(null,'Makanan','expense','utensils'),
(null,'Transportasi','expense','car'),(null,'Tagihan','expense','receipt'),(null,'Belanja','expense','shopping-bag'),
(null,'Hiburan','expense','film'),(null,'Kesehatan','expense','heart-pulse'),(null,'Pendidikan','expense','book-open'),
(null,'Lainnya','expense','circle') on conflict do nothing;

-- Explicit Data API privileges for authenticated application users.
-- RLS policies above remain the row-level authorization boundary.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.transactions to authenticated;
