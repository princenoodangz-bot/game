// admin-maint.js — สวิตช์ปิด/เปิดระบบเพื่อพัฒนา (เก็บที่ app_settings key = 'maintenance')
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  async function load() {
    try {
      const { data } = await supabaseClient.from('app_settings').select('value').eq('key', 'maintenance').maybeSingle();
      return (data && data.value) || { on: false, msg: '', until: '' };
    } catch (e) { return { on: false, msg: '' }; }
  }
  function paint(v) {
    const b = el('maint-btn'); if (!b) return;
    b.textContent = v.on ? '🔴 ปิดระบบอยู่ — กดเพื่อเปิดระบบ' : '🟢 ระบบเปิดอยู่ — กดเพื่อปิดระบบ';
    b.className = 'w-full font-bold py-3 rounded-2xl text-white shadow ' + (v.on ? 'bg-rose-500' : 'bg-emerald-500');
    el('maint-msg').value = v.msg || '';
    const u = el('maint-until'); if (u) u.value = v.until ? localInput(v.until) : '';
    const n = el('maint-note');
    if (n) n.textContent = !v.until ? 'ไม่ตั้งเวลา = ปิดจนกว่าจะกดเปิดเอง' : (new Date(v.until) <= new Date() ? '⏰ ครบเวลาแล้ว ระบบเปิดให้เล่นอัตโนมัติ (กดปุ่มเขียวเพื่อล้างสถานะ)' : '⏳ จะเปิดอัตโนมัติเมื่อถึงเวลา ' + new Date(v.until).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }));
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localInput(iso) { const d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function untilIso() { const v = el('maint-until').value; return v ? new Date(v).toISOString() : ''; }
  async function saveRow(next) {
    const { error } = await supabaseClient.from('app_settings').upsert({ key: 'maintenance', value: next, updated_at: new Date().toISOString() });
    if (error) { alert('บันทึกไม่สำเร็จ: ' + error.message); return false; }
    return true;
  }
  async function toggle(cur) {
    const on = !cur.on;
    const next = { on, msg: el('maint-msg').value.trim(), until: on ? untilIso() : '', setAt: on ? new Date().toISOString() : '' };
    if (on && next.until && new Date(next.until) <= new Date()) { alert('เวลาเปิดต้องเป็นเวลาในอนาคต'); return cur; }
    if (on && !confirm('ปิดระบบ? นักเรียนทุกคนที่กำลังใช้งานจะถูกเด้งออกไปหน้าล็อกอิน' + (next.until ? '\nระบบจะเปิดเองเมื่อถึงเวลาที่ตั้ง' : ''))) return cur;
    return (await saveRow(next)) ? next : cur;
  }
  async function init() {
    if (el('maint-card')) return;
    const anchor = Array.from(document.querySelectorAll('h3')).find(h => h.textContent.trim() === 'สร้างเนื้อหาด่วน');
    const host = anchor && anchor.closest('div').parentElement;
    if (!host) return;
    const card = document.createElement('div');
    card.id = 'maint-card';
    card.className = 'bg-white rounded-2xl p-3 shadow-sm border border-slate-100 space-y-2';
    card.innerHTML = '<p class="text-xs font-bold text-slate-700">🛠️ ปิดระบบเพื่อพัฒนา</p>' +
      '<input id="maint-msg" type="text" maxlength="80" placeholder="ขณะนี้อยู่ในช่วงพัฒนาระบบ" class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm">' +
      '<label class="text-[11px] font-bold text-slate-500 block">⏱️ จะเปิดระบบเมื่อ (ไม่บังคับ — หน้าปิดปรับปรุงจะมีตัวนับถอยหลังพิกเซล)</label>' +
      '<input id="maint-until" type="datetime-local" class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm">' +
      '<div class="flex gap-1.5 flex-wrap">' + [[15, '15 นาที'], [30, '30 นาที'], [60, '1 ชม.'], [120, '2 ชม.']].map(q => '<button type="button" data-q="' + q[0] + '" class="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-600">+' + q[1] + '</button>').join('') + '<button type="button" id="maint-clear" class="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-rose-500">ล้างเวลา</button><button type="button" id="maint-save-time" class="px-2.5 py-1 rounded-lg bg-indigo-100 text-xs font-bold text-indigo-600 ml-auto">💾 บันทึกเวลา (ตอนปิดอยู่)</button></div>' +
      '<p id="maint-note" class="text-[11px] text-slate-400"></p>' +
      '<button id="maint-btn" type="button" class="w-full font-bold py-3 rounded-2xl text-white shadow bg-slate-400">กำลังโหลด...</button>';
    host.insertBefore(card, anchor.closest('div').parentElement === host ? anchor.closest('div') : host.firstChild);
    let cur = await load(); paint(cur);
    el('maint-btn').onclick = async () => { cur = await toggle(cur); paint(cur); };
    card.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { el('maint-until').value = localInput(new Date(Date.now() + (+b.dataset.q) * 60000).toISOString()); });
    el('maint-clear').onclick = () => { el('maint-until').value = ''; };
    el('maint-save-time').onclick = async () => {
      if (!cur.on) { alert('ตั้งเวลาก่อน แล้วกดปุ่มปิดระบบ — ปุ่มนี้ใช้ปรับเวลาตอนที่ปิดระบบอยู่แล้ว'); return; }
      const until = untilIso(); if (until && new Date(until) <= new Date()) { alert('เวลาเปิดต้องเป็นเวลาในอนาคต'); return; }
      const next = Object.assign({}, cur, { msg: el('maint-msg').value.trim(), until, setAt: new Date().toISOString() });
      if (await saveRow(next)) { cur = next; paint(cur); }
    };
  }
  document.addEventListener('DOMContentLoaded', () => setTimeout(init, 600));
  setTimeout(init, 1500);
})();
