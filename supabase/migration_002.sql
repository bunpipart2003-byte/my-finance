-- =====================================================================
-- MY FINANCE – อัปเดตครั้งที่ 2: ระบบเกม และตัวสแกนเอกสารหนี้
-- รันใน Supabase > SQL Editor ครั้งเดียว (รันซ้ำได้ ไม่ลบข้อมูลเดิม)
-- ระบบเกมเก็บแค่แต้ม XP และรางวัล ไม่เกี่ยวกับยอดเงินจริง
-- =====================================================================

-- ---------- ระบบเกม ----------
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

-- ---------- สิทธิ์ ----------
grant select, insert, update, delete on public.game_events, public.debt_documents, public.debt_installments to authenticated;
