-- =====================================================================
-- SchoolQuest ความปลอดภัย (RLS)
-- ⚠️ รันไฟล์นี้ "หลัง" ใส่ SUPABASE_SERVICE_ROLE_KEY ใน Vercel และ Redeploy แล้วเท่านั้น
--    ไม่งั้นจะล็อกอินหน้าแอดมินไม่ได้
--
-- สิ่งที่ไฟล์นี้ทำ:
--   1) ปิดตาราง teachers (รหัสครู) จากหน้าเว็บทั้งหมด — อ่านได้เฉพาะเซิร์ฟเวอร์
--   2) เปิด RLS ทุกตาราง และอนุญาตให้แอปใช้งานต่อได้เหมือนเดิม
--
-- ข้อจำกัด: ระบบล็อกอินนักเรียนไม่ได้ใช้ Supabase Auth จึงยังกันระดับ
--           "นักเรียนแก้ข้อมูลเพื่อน" ไม่ได้ ต้องย้ายการบันทึกคะแนนไปฝั่งเซิร์ฟเวอร์ในอนาคต
--
-- ถ้าอยากยกเลิก: รันไฟล์ sql/03_security_undo.sql
-- =====================================================================

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    if t.tablename <> 'teachers' then
      if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t.tablename and policyname = 'app_access') then
        execute format('create policy app_access on public.%I for all to anon, authenticated using (true) with check (true)', t.tablename);
      end if;
    end if;
  end loop;
end $$;

-- teachers: ลบนโยบายเดิมทั้งหมด → หน้าเว็บอ่านไม่ได้ (service role ฝั่งเซิร์ฟเวอร์ยังอ่านได้)
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'teachers' loop
    execute format('drop policy %I on public.teachers', p.policyname);
  end loop;
end $$;
revoke all on table public.teachers from anon, authenticated;

select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
