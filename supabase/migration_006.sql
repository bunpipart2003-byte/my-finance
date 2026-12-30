-- MY FINANCE migration 006: ที่เก็บไฟล์สำรองข้อมูลบนคลาวด์ (Supabase Storage bucket "backups")
-- ก่อนรัน: กด "สำรองข้อมูล" ในแอปเก็บไฟล์ไว้ก่อน (ไฟล์นี้ไม่แก้ตารางหรือข้อมูลเดิม แค่สร้างที่เก็บไฟล์ใหม่)
-- รันซ้ำได้ ไม่เสียหาย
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
