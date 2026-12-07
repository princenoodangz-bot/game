-- =====================================================================
-- ตารางลับเก็บคีย์ OpenAI (ตั้งจากหน้าแอดมิน แท็บ "สร้างรูป AI")
-- รันครั้งเดียวใน Supabase → SQL Editor → Run   (เพิ่มตาราง/ฟังก์ชันใหม่อย่างเดียว ไม่แตะข้อมูลเดิม)
--
-- ความปลอดภัย: หน้าเว็บอ่านตารางนี้ตรงๆ ไม่ได้ (ถอนสิทธิ์ anon ทั้งหมด)
--   ใช้ได้เฉพาะผ่านฟังก์ชันที่ตรวจรหัสครูในฐานข้อมูลก่อนทุกครั้ง
--   (ถ้ามีการรัน 03_security.sql ทีหลัง การถอนสิทธิ์ตารางนี้ยังอยู่)
-- =====================================================================
create table if not exists public.app_secrets (
  name text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on table public.app_secrets from anon, authenticated;

create or replace function public.sq_check_teacher(p_user text, p_pass text)
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.teachers where username = p_user and password = p_pass);
$$;

create or replace function public.sq_set_openai_key(p_user text, p_pass text, p_key text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.sq_check_teacher(p_user, p_pass) then return false; end if;
  if p_key is null or length(trim(p_key)) < 10 then
    delete from public.app_secrets where name = 'openai_api_key';
    return true;
  end if;
  insert into public.app_secrets(name, value, updated_at) values ('openai_api_key', trim(p_key), now())
  on conflict (name) do update set value = excluded.value, updated_at = now();
  return true;
end $$;

create or replace function public.sq_get_openai_key(p_user text, p_pass text)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not public.sq_check_teacher(p_user, p_pass) then return null; end if;
  select value into v from public.app_secrets where name = 'openai_api_key';
  return v;
end $$;

revoke all on function public.sq_check_teacher(text, text) from public, anon, authenticated;
grant execute on function public.sq_set_openai_key(text, text, text) to anon, authenticated;
grant execute on function public.sq_get_openai_key(text, text) to anon, authenticated;
