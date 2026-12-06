-- 04_chat.sql — แชทนักเรียน (เก็บข้อความแค่ 1 ชั่วโมง)
-- วิธีใช้: Supabase → SQL Editor → วางทั้งไฟล์ → Run (รันครั้งเดียว)
create table if not exists chat_messages (
  id          bigserial primary key,
  room        text not null default 'all',     -- 'all' = ห้องรวม, 'dm:<id1>:<id2>' = ส่วนตัว
  sender_id   text not null,
  sender_name text,
  body        text not null check (char_length(body) between 1 and 200),
  created_at  timestamptz not null default now()
);
create index if not exists chat_messages_created_idx on chat_messages (created_at);

alter table chat_messages enable row level security;
drop policy if exists chat_read on chat_messages;
drop policy if exists chat_write on chat_messages;
drop policy if exists chat_cleanup on chat_messages;
-- อ่านได้เฉพาะข้อความใน 1 ชั่วโมงล่าสุด
create policy chat_read on chat_messages for select using (created_at > now() - interval '1 hour');
create policy chat_write on chat_messages for insert with check (char_length(body) <= 200);
-- ลบได้เฉพาะข้อความที่เก่ากว่า 1 ชั่วโมง (หน้าเว็บช่วยล้างอัตโนมัติ)
create policy chat_cleanup on chat_messages for delete using (created_at < now() - interval '1 hour');

-- 05) สายฟ้า: จำเลเวลล่าสุดที่เติมสายฟ้าเต็มแล้ว (รันแล้ว 2026-12-06)
alter table students add column if not exists energy_level integer;
