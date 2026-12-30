-- =====================================================================
-- MY FINANCE – อัปเดตครั้งที่ 3: รูปเป้าหมายออม และรายการโปรด
-- รันใน Supabase > SQL Editor ครั้งเดียว (รันซ้ำได้ ไม่ลบหรือแก้ข้อมูลเดิม)
-- =====================================================================

-- รูปบนการ์ดเป้าหมายออม: ภาพสำเร็จรูป (preset:ชื่อ) หรือรูปที่อัปโหลดไว้ในที่เก็บใบเสร็จของผู้ใช้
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
alter table public.profiles alter column theme set default 'light';

grant select, insert, update, delete on public.quick_entries to authenticated;
