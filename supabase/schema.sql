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
  theme text not null default 'light' check (theme in ('dark','light','system')),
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
  kind text not null check (kind in ('debt_due','bill_due','salary','budget','insight')),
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

-- ---------- ระบบเกม (XP / เลเวล / ภารกิจ / เหรียญรางวัล) ไม่เกี่ยวกับยอดเงินจริง ----------
create table if not exists public.game_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mission','badge')),
  code text not null check (length(code) between 1 and 60),
  period text not null default '',        -- เช่น 2026-12-30 (รายวัน) หรือ 2026-W53 (รายสัปดาห์) ส่วนเหรียญรางวัลเว้นว่าง
  xp int not null default 0 check (xp between 0 and 1000),
  created_at timestamptz not null default now(),
  unique (user_id, kind, code, period)    -- รับรางวัลเดิมซ้ำไม่ได้
);
create index if not exists game_events_user on public.game_events (user_id, created_at desc);

alter table public.game_events enable row level security;
drop policy if exists "own rows" on public.game_events;
create policy "own rows" on public.game_events for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());


-- ---------- ตัวสแกนเอกสารหนี้: เอกสารแนบและตารางผ่อนรายงวด ----------
alter table public.debts add column if not exists term_months int check (term_months is null or term_months between 1 and 600);

create table if not exists public.debt_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  path text not null,
  file_name text,
  mime text,
  page_no int not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists debt_documents_debt on public.debt_documents (debt_id, page_no);

-- ตารางผ่อนตามเอกสารจริง: ยอดแต่ละงวดมาจากเอกสารหรือผู้ใช้กรอก ไม่คำนวณประมาณ
create table if not exists public.debt_installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  no int not null check (no between 1 and 1200),
  due_date date,
  principal numeric(14,2) check (principal is null or principal >= 0),
  interest numeric(14,2) check (interest is null or interest >= 0),
  total numeric(14,2) check (total is null or total >= 0),
  balance_after numeric(14,2) check (balance_after is null or balance_after >= 0),
  created_at timestamptz not null default now(),
  unique (debt_id, no)
);
create index if not exists debt_installments_debt on public.debt_installments (debt_id, no);

-- การชำระจริงผูกกับงวดได้ (ใช้นับงวดที่ชำระแล้ว)
alter table public.debt_payments add column if not exists installment_id uuid references public.debt_installments(id) on delete set null;
create unique index if not exists debt_payments_installment_once on public.debt_payments (installment_id) where installment_id is not null;

alter table public.debt_documents enable row level security;
alter table public.debt_installments enable row level security;
drop policy if exists "own rows" on public.debt_documents;
drop policy if exists "own rows" on public.debt_installments;
create policy "own rows" on public.debt_documents for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.debt_installments for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ตรวจว่าหนี้และงวดที่อ้างถึงเป็นของผู้ใช้คนเดียวกัน
create or replace function public.check_debt_child_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from debts where id = new.debt_id and user_id = new.user_id) then raise exception 'invalid debt'; end if;
  if tg_table_name = 'debt_payments' then
    if (to_jsonb(new)->>'installment_id') is not null
       and not exists (select 1 from debt_installments where id = (to_jsonb(new)->>'installment_id')::uuid and debt_id = new.debt_id) then
      raise exception 'invalid installment';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists debt_documents_owner on public.debt_documents;
drop trigger if exists debt_installments_owner on public.debt_installments;
drop trigger if exists debt_payments_installment_owner on public.debt_payments;
create trigger debt_documents_owner before insert or update on public.debt_documents for each row execute function public.check_debt_child_owner();
create trigger debt_installments_owner before insert or update on public.debt_installments for each row execute function public.check_debt_child_owner();
create trigger debt_payments_installment_owner before insert or update on public.debt_payments for each row execute function public.check_debt_child_owner();

-- ที่เก็บเอกสารหนี้ (ส่วนตัว แต่ละคนเห็นเฉพาะโฟลเดอร์ของตัวเอง)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('debt-docs', 'debt-docs', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
drop policy if exists "debt docs own read" on storage.objects;
drop policy if exists "debt docs own insert" on storage.objects;
drop policy if exists "debt docs own delete" on storage.objects;
create policy "debt docs own read" on storage.objects for select to authenticated
  using (bucket_id = 'debt-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "debt docs own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'debt-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "debt docs own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'debt-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- รูปเป้าหมายออม และรายการโปรด ------------ รูปบนการ์ดเป้าหมายออม: ภาพสำเร็จรูป (preset:ชื่อ) หรือรูปที่อัปโหลดไว้ในที่เก็บใบเสร็จของผู้ใช้
alter table public.savings_goals add column if not exists image text check (image is null or length(image) <= 300);

-- รายการโปรด: แตะครั้งเดียวเพื่อกรอกรายรับรายจ่ายที่ใช้บ่อย
create table if not exists public.quick_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  type text not null check (type in ('income','expense')),
  amount numeric(14,2) check (amount is null or amount > 0),
  income_category_id uuid references public.income_categories(id) on delete set null,
  expense_category_id uuid references public.expense_categories(id) on delete set null,
  note text check (length(note) <= 500),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, type, name)
);
alter table public.quick_entries enable row level security;
drop policy if exists "own rows" on public.quick_entries;
create policy "own rows" on public.quick_entries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.check_quick_entry_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.income_category_id is not null and not exists (select 1 from income_categories where id = new.income_category_id and user_id = new.user_id) then raise exception 'invalid category'; end if;
  if new.expense_category_id is not null and not exists (select 1 from expense_categories where id = new.expense_category_id and user_id = new.user_id) then raise exception 'invalid category'; end if;
  return new;
end $$;
drop trigger if exists quick_entries_owner_refs on public.quick_entries;
create trigger quick_entries_owner_refs before insert or update on public.quick_entries for each row execute function public.check_quick_entry_refs();

-- ธีมเริ่มต้นของผู้ใช้ใหม่เป็นโหมดสว่าง (ไม่เปลี่ยนค่าของผู้ใช้เดิม)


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


-- ===== รวมจาก migration_005.sql =====
-- =====================================================================
-- MY FINANCE migration 005: หลายบัญชี (กระเป๋าเงิน) การโอน และประวัติการแก้ไข
-- ก่อนรัน: เปิดแอป > ตั้งค่า > สำรองข้อมูล > ส่งออกไฟล์สำรอง แล้วเก็บไฟล์ไว้
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม: รายการเดิมทั้งหมดจะถูกใส่ไว้ใน "บัญชีหลัก" ของแต่ละคน
-- =====================================================================

-- ---------- บัญชี / กระเป๋าเงิน ----------
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null default 'cash' check (kind in ('cash','bank','ewallet','other')),
  opening_balance numeric(14,2) not null default 0,
  is_default boolean not null default false,
  archived boolean not null default false,
  sort_order int not null default 0,
  note text check (length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name),
  check (not (is_default and archived))
);
create unique index if not exists wallets_one_default on public.wallets (user_id) where is_default;

-- ---------- โอนระหว่างบัญชี (ไม่ใช่รายรับหรือรายจ่าย) ----------
create table if not exists public.wallet_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  from_wallet_id uuid not null references public.wallets(id),
  to_wallet_id uuid not null references public.wallets(id),
  amount numeric(14,2) not null check (amount > 0),
  occurred_at timestamptz not null default now(),
  note text check (length(note) <= 300),
  client_ref uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_ref),
  check (from_wallet_id <> to_wallet_id)
);
create index if not exists wallet_transfers_user_time on public.wallet_transfers (user_id, occurred_at desc);

-- ---------- ผูกรายการเดิมกับบัญชี (ลบบัญชีที่ยังมีรายการไม่ได้ ต้องย้ายหรือเก็บเข้าคลังแทน) ----------
alter table public.transactions add column if not exists wallet_id uuid references public.wallets(id);
alter table public.debt_payments add column if not exists wallet_id uuid references public.wallets(id);
alter table public.savings_transactions add column if not exists wallet_id uuid references public.wallets(id);
create index if not exists transactions_wallet on public.transactions (wallet_id);

-- ---------- ข้อมูลเพิ่มในโปรไฟล์และเป้าหมาย ----------
alter table public.profiles add column if not exists emergency_months smallint not null default 6 check (emergency_months between 1 and 24);
alter table public.profiles add column if not exists salary_plan jsonb;
alter table public.profiles add column if not exists no_spend jsonb;
alter table public.savings_goals add column if not exists is_emergency boolean not null default false;

-- ---------- บัญชีหลัก: สร้างให้ทุกคน และใส่รายการเดิมที่ยังไม่มีบัญชี ----------
insert into public.wallets (user_id, name, kind, is_default)
select p.id, 'บัญชีหลัก', 'cash', true from public.profiles p
where not exists (select 1 from public.wallets w where w.user_id = p.id and w.is_default)
on conflict do nothing;

update public.transactions t set wallet_id = w.id from public.wallets w
 where t.wallet_id is null and w.user_id = t.user_id and w.is_default;
update public.debt_payments t set wallet_id = w.id from public.wallets w
 where t.wallet_id is null and w.user_id = t.user_id and w.is_default;
update public.savings_transactions t set wallet_id = w.id from public.wallets w
 where t.wallet_id is null and w.user_id = t.user_id and w.is_default;

-- รายการใหม่ที่ไม่ได้ระบุบัญชี (เช่นจากแอปรุ่นเก่า) เข้าบัญชีหลักอัตโนมัติ และตรวจว่าบัญชีเป็นของเจ้าของเดียวกัน
create or replace function public.assign_wallet()
returns trigger language plpgsql security definer set search_path = public as $$
declare w uuid;
begin
  if new.wallet_id is null then
    select id into w from wallets where user_id = new.user_id and is_default;
    if w is null then
      insert into wallets (user_id, name, kind, is_default) values (new.user_id, 'บัญชีหลัก', 'cash', true)
      on conflict do nothing returning id into w;
      if w is null then select id into w from wallets where user_id = new.user_id and is_default; end if;
    end if;
    new.wallet_id := w;
  elsif not exists (select 1 from wallets where id = new.wallet_id and user_id = new.user_id) then
    raise exception 'invalid wallet';
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['transactions','debt_payments','savings_transactions'] loop
    execute format('drop trigger if exists %I_wallet on public.%I', t, t);
    execute format('create trigger %I_wallet before insert or update on public.%I for each row execute function public.assign_wallet()', t, t);
  end loop;
end $$;

create or replace function public.check_transfer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from wallets where id = new.from_wallet_id and user_id = new.user_id)
     or not exists (select 1 from wallets where id = new.to_wallet_id and user_id = new.user_id) then
    raise exception 'invalid wallet';
  end if;
  return new;
end $$;
drop trigger if exists wallet_transfers_check on public.wallet_transfers;
create trigger wallet_transfers_check before insert or update on public.wallet_transfers for each row execute function public.check_transfer();

-- ลบบัญชีหลักไม่ได้
create or replace function public.protect_default_wallet()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- ยกเว้นตอนลบบัญชีผู้ใช้ทั้งบัญชี
  if old.is_default and exists (select 1 from auth.users where id = old.user_id) then raise exception 'cannot delete default wallet'; end if;
  return old;
end $$;
drop trigger if exists wallets_protect_default on public.wallets;
create trigger wallets_protect_default before delete on public.wallets for each row execute function public.protect_default_wallet();

-- ---------- ประวัติการแก้ไข (อ่านได้อย่างเดียว ผู้ใช้แก้หรือลบไม่ได้) ----------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  table_name text not null,
  row_id uuid,
  action text not null check (action in ('insert','update','delete')),
  old_data jsonb,
  new_data jsonb,
  at timestamptz not null default now()
);
create index if not exists audit_log_user_time on public.audit_log (user_id, at desc);

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid; rid uuid;
begin
  if tg_op = 'DELETE' then uid := old.user_id; rid := old.id; else uid := new.user_id; rid := new.id; end if;
  -- ตอนลบบัญชีผู้ใช้ทั้งบัญชี ไม่ต้องเก็บประวัติ
  if not exists (select 1 from auth.users where id = uid) then return coalesce(new, old); end if;
  -- ไม่บันทึกการแก้ที่ไม่มีอะไรเปลี่ยน (เช่น updated_at อย่างเดียว)
  if tg_op = 'UPDATE' and (to_jsonb(old) - 'updated_at') = (to_jsonb(new) - 'updated_at') then return new; end if;
  insert into audit_log (user_id, table_name, row_id, action, old_data, new_data)
  values (uid, tg_table_name, rid, lower(tg_op),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
do $$
declare t text;
begin
  foreach t in array array['transactions','debts','debt_payments','savings_goals','savings_transactions',
                           'budgets','bills','wallets','wallet_transfers'] loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;

-- ลบบัญชีผู้ใช้แล้ว ลบประวัติการแก้ไขของคนนั้นด้วย
create or replace function public.purge_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin delete from audit_log where user_id = old.id; return old; end $$;
drop trigger if exists profiles_purge_audit on public.profiles;
create trigger profiles_purge_audit after delete on public.profiles for each row execute function public.purge_audit();

-- ---------- สิทธิ์และ RLS ----------
grant select, insert, update, delete on public.wallets, public.wallet_transfers to authenticated;
grant select on public.audit_log to authenticated;
revoke insert, update, delete on public.audit_log from authenticated, anon;
alter table public.wallets enable row level security;
alter table public.wallet_transfers enable row level security;
alter table public.audit_log enable row level security;
drop policy if exists "own rows" on public.wallets;
create policy "own rows" on public.wallets for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own rows" on public.wallet_transfers;
create policy "own rows" on public.wallet_transfers for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own read" on public.audit_log;
create policy "own read" on public.audit_log for select to authenticated using (user_id = auth.uid());

-- updated_at อัตโนมัติ (ใช้ฟังก์ชันเดิมของ schema ถ้ามี)
do $$
begin
  if exists (select 1 from pg_proc where proname = 'set_updated_at') then
    drop trigger if exists wallets_updated on public.wallets;
    create trigger wallets_updated before update on public.wallets for each row execute function public.set_updated_at();
    drop trigger if exists wallet_transfers_updated on public.wallet_transfers;
    create trigger wallet_transfers_updated before update on public.wallet_transfers for each row execute function public.set_updated_at();
  end if;
end $$;

-- ===== migration_006: cloud backups bucket =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backups', 'backups', false, 10485760, array['application/json'])
on conflict (id) do nothing;

drop policy if exists "backups own read" on storage.objects;
drop policy if exists "backups own insert" on storage.objects;
drop policy if exists "backups own delete" on storage.objects;
create policy "backups own read" on storage.objects for select to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "backups own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "backups own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
