-- ยกเลิก sql/03_security.sql (กลับไปเหมือนเดิม: ไม่มี RLS)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop policy if exists app_access on public.%I', t.tablename);
    execute format('alter table public.%I disable row level security', t.tablename);
  end loop;
end $$;
grant select, insert, update, delete on table public.teachers to anon, authenticated;
select 'ยกเลิกแล้ว' as status;
