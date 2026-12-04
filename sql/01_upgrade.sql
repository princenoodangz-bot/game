-- =====================================================================
-- SchoolQuest อัปเกรด (รันครั้งเดียวใน Supabase → SQL Editor → Run)
-- ปลอดภัยที่จะรันซ้ำ: ใช้ IF NOT EXISTS ทั้งหมด ไม่ลบข้อมูลเดิม
-- =====================================================================

-- 1) ค่าตั้งค่าระบบทั้งหมด (เก็บเป็น JSON แถวเดียว key = 'main')
create table if not exists app_settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into app_settings (key, value) values ('main', '{}'::jsonb)
on conflict (key) do nothing;

-- 2) ประวัติรูปที่สร้างด้วย AI (ย้อนกลับไปใช้รูปเก่าได้)
--    target_type: 'item' | 'skin' | 'game'
create table if not exists image_versions (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null,
  target_id   text not null,
  image_url   text not null,
  prompt      text,
  created_at  timestamptz not null default now()
);
create index if not exists image_versions_target_idx on image_versions (target_type, target_id, created_at desc);

-- 3) ระดับความหายากของไอเทม (ใช้กับกล่องสุ่ม) + prompt ของแต่ละไอเทม
alter table items add column if not exists rarity text;        -- common | rare | epic | legendary
alter table items add column if not exists image_prompt text;  -- คำอธิบายรูปเฉพาะไอเทมนี้
alter table level_skins add column if not exists image_prompt text;

-- 4) ห้องเล่นกับเพื่อน (รหัสห้อง)
create table if not exists rooms (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  mode       text not null default 'quiz',      -- quiz | dungeon
  host_id    uuid,
  status     text not null default 'waiting',   -- waiting | playing | finished
  state      jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '3 hours'
);
create table if not exists room_players (
  room_id    uuid not null references rooms(id) on delete cascade,
  student_id uuid not null,
  name       text,
  avatar     text,
  ready      boolean not null default false,
  score      integer not null default 0,
  joined_at  timestamptz not null default now(),
  primary key (room_id, student_id)
);

-- ให้ Realtime ส่งการเปลี่ยนแปลงของห้องไปยังทุกเครื่อง
do $$ begin
  begin alter publication supabase_realtime add table rooms; exception when others then null; end;
  begin alter publication supabase_realtime add table room_players; exception when others then null; end;
end $$;

-- 5) บันทึกการเปิดกล่องสุ่ม (ไว้ตรวจย้อนหลัง)
create table if not exists gacha_log (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  box_id     text not null,
  item_id    uuid,
  rarity     text,
  price      integer,
  created_at timestamptz not null default now()
);

-- 6) Storage: ใช้ bucket 'items' เดิมเก็บรูป AI (ถ้ายังไม่มีจะสร้างให้แบบสาธารณะ)
insert into storage.buckets (id, name, public) values ('items', 'items', true)
on conflict (id) do nothing;

-- เสร็จแล้ว ✅
select 'อัปเกรดเรียบร้อย' as status;
