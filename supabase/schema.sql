-- =====================================================================
-- MY FINANCE – โครงสร้างฐานข้อมูล Supabase
-- วิธีใช้: เปิด Supabase > SQL Editor > New query > วางไฟล์นี้ทั้งหมด > Run
-- รันซ้ำได้ (ใช้ if not exists / or replace) ไม่มีข้อมูลตัวอย่าง
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- ฟังก์ชันช่วย: อัปเดต updated_at อัตโนมัติ ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency text not null default 'THB',
  salary_day smallint check (salary_day between 1 and 31),
  pin_hash text,
  hide_amounts boolean not null default false,
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- หมวดหมู่ ----------
create table if not exists public.income_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ---------- รายรับ / รายจ่าย ----------
-- หมายเหตุ: การชำระหนี้และเงินออมไม่ได้อยู่ในตารางนี้ จึงไม่ถูกนับซ้ำเป็นรายจ่าย
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('income','expense')),
  amount numeric(14,2) not null check (amount > 0),
  income_category_id uuid references public.income_categories(id) on delete set null,
  expense_category_id uuid references public.expense_categories(id) on delete set null,
  occurred_at timestamptz not null default now(),
  note text check (length(note) <= 500),
  receipt_path text,
  client_ref uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_ref),
  check ((type = 'income' and expense_category_id is null) or (type = 'expense' and income_category_id is null))
);
create index if not exists transactions_user_time on public.transactions (user_id, occurred_at desc);

-- ---------- หนี้สิน ----------
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creditor_name text not null check (length(trim(creditor_name)) between 1 and 100),
  debt_type text not null default 'อื่น ๆ',
  principal numeric(14,2) not null check (principal > 0),          -- ยอดหนี้เริ่มต้น
  opening_balance numeric(14,2) not null check (opening_balance >= 0), -- ยอดคงเหลือ ณ วันที่เริ่มบันทึก
  interest_rate numeric(6,3) not null default 0 check (interest_rate >= 0), -- % ต่อปี
  monthly_payment numeric(14,2) not null default 0 check (monthly_payment >= 0),
  due_day smallint check (due_day between 1 and 31),
  remind_days_before smallint not null default 3 check (remind_days_before between 0 and 30),
  start_date date not null default current_date,
  note text check (length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (opening_balance <= principal)
);

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  interest_amount numeric(14,2) not null default 0 check (interest_amount >= 0),
  paid_at timestamptz not null default now(),
  note text check (length(note) <= 500),
  client_ref uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_ref),
  check (interest_amount <= amount)
);
create index if not exists debt_payments_debt on public.debt_payments (debt_id, paid_at desc);

-- ยอดคงเหลือของหนี้ = ยอดคงเหลือเริ่มต้น - เงินต้นที่จ่ายแล้ว (ยอดจ่าย - ส่วนที่เป็นดอกเบี้ย)
create or replace view public.debt_balances with (security_invoker = true) as
select d.id as debt_id,
       d.user_id,
       coalesce(sum(p.amount), 0)::numeric(14,2) as total_paid,
       coalesce(sum(p.interest_amount), 0)::numeric(14,2) as interest_paid,
       greatest(d.opening_balance - coalesce(sum(p.amount - p.interest_amount), 0), 0)::numeric(14,2) as remaining
from public.debts d
left join public.debt_payments p on p.debt_id = d.id
group by d.id;

-- ---------- เงินออม ----------
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  target_amount numeric(14,2) not null check (target_amount > 0),
  target_date date,
  note text check (length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.savings_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  type text not null check (type in ('deposit','withdraw')),
  amount numeric(14,2) not null check (amount > 0),
  occurred_at timestamptz not null default now(),
  note text check (length(note) <= 500),
  client_ref uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, client_ref)
);
create index if not exists savings_tx_goal on public.savings_transactions (goal_id, occurred_at desc);

-- ห้ามถอนเงินออมเกินยอดที่มี
create or replace function public.check_savings_withdraw()
returns trigger language plpgsql as $$
declare bal numeric;
begin
  if new.type = 'withdraw' then
    select coalesce(sum(case when type = 'deposit' then amount else -amount end), 0)
      into bal from public.savings_transactions
     where goal_id = new.goal_id and id <> new.id;
    if new.amount > bal then
      raise exception 'ยอดถอนเกินเงินออมที่มี (มี %)', bal using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists savings_withdraw_check on public.savings_transactions;
create trigger savings_withdraw_check before insert or update on public.savings_transactions
  for each row execute function public.check_savings_withdraw();

-- ---------- งบประมาณ ----------
-- expense_category_id ว่าง = งบรวมทั้งเดือน
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  expense_category_id uuid references public.expense_categories(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  alert_percent smallint not null default 80 check (alert_percent between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, month, expense_category_id)
);

-- ---------- บิลประจำ ----------
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  amount numeric(14,2) not null default 0 check (amount >= 0),
  due_day smallint not null check (due_day between 1 and 31),
  expense_category_id uuid references public.expense_categories(id) on delete set null,
  remind_days_before smallint not null default 3 check (remind_days_before between 0 and 30),
  active boolean not null default true,
  note text check (length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- การแจ้งเตือนในแอป ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('debt_due','bill_due','salary','budget')),
  ref_id uuid,
  due_date date not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, kind, ref_id, due_date)
);

-- ---------- trigger updated_at ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','transactions','debts','debt_payments','savings_goals','budgets','bills'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- สิทธิ์ใช้งานตาราง (โปรเจกต์ Supabase ใหม่ไม่ได้ให้สิทธิ์อัตโนมัติ) ----------
-- RLS ด้านล่างยังจำกัดให้แต่ละคนเห็นเฉพาะข้อมูลของตัวเอง ผู้ที่ยังไม่เข้าสู่ระบบ (anon) ไม่ได้สิทธิ์ตารางใด ๆ
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- ---------- Row Level Security: ทุกคนเห็นได้เฉพาะข้อมูลของตัวเอง ----------
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['income_categories','expense_categories','transactions','debts','debt_payments',
                           'savings_goals','savings_transactions','budgets','bills','notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ตรวจว่าหมวด/หนี้/เป้าหมายที่อ้างถึงเป็นของผู้ใช้คนเดียวกัน
create or replace function public.check_owner_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'transactions' then
    if new.income_category_id is not null and not exists (select 1 from income_categories where id = new.income_category_id and user_id = new.user_id) then raise exception 'invalid category'; end if;
    if new.expense_category_id is not null and not exists (select 1 from expense_categories where id = new.expense_category_id and user_id = new.user_id) then raise exception 'invalid category'; end if;
  elsif tg_table_name = 'debt_payments' then
    if not exists (select 1 from debts where id = new.debt_id and user_id = new.user_id) then raise exception 'invalid debt'; end if;
  elsif tg_table_name = 'savings_transactions' then
    if not exists (select 1 from savings_goals where id = new.goal_id and user_id = new.user_id) then raise exception 'invalid goal'; end if;
  elsif tg_table_name in ('budgets','bills') then
    if new.expense_category_id is not null and not exists (select 1 from expense_categories where id = new.expense_category_id and user_id = new.user_id) then raise exception 'invalid category'; end if;
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['transactions','debt_payments','savings_transactions','budgets','bills'] loop
    execute format('drop trigger if exists %I_owner_refs on public.%I', t, t);
    execute format('create trigger %I_owner_refs before insert or update on public.%I for each row execute function public.check_owner_refs()', t, t);
  end loop;
end $$;

-- ---------- สมัครสมาชิกใหม่: สร้างโปรไฟล์และหมวดหมู่เริ่มต้น ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into income_categories (user_id, name, sort_order)
  select new.id, n, i from unnest(array['เงินเดือน','ค่า OT','รายได้เสริม','โบนัส','รายรับอื่น ๆ']) with ordinality as x(n, i)
  on conflict do nothing;
  insert into expense_categories (user_id, name, sort_order)
  select new.id, n, i from unnest(array['ค่าอาหาร','ค่าเดินทาง','ค่าที่พัก','ค่าน้ำและค่าไฟ','ค่าโทรศัพท์','ช้อปปิ้ง','ความบันเทิง','ค่าใช้จ่ายอื่น ๆ']) with ordinality as x(n, i)
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- ที่เก็บรูปใบเสร็จ (ส่วนตัว) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "receipts own read" on storage.objects;
drop policy if exists "receipts own insert" on storage.objects;
drop policy if exists "receipts own update" on storage.objects;
drop policy if exists "receipts own delete" on storage.objects;
create policy "receipts own read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts own update" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
