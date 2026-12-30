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
