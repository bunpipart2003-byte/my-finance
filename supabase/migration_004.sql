-- MY FINANCE migration 004: แจ้งเตือนอัจฉริยะ (ชนิด 'insight')
-- รันซ้ำได้ ไม่ลบหรือแก้ข้อมูลเดิม
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%kind%';
  if c is not null then execute format('alter table public.notifications drop constraint %I', c); end if;
end $$;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('debt_due','bill_due','salary','budget','insight'));
