// admin-maint.js — สวิตช์ปิด/เปิดระบบเพื่อพัฒนา (เก็บที่ app_settings key = 'maintenance')
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  async function load() {
    try {
      const { data } = await supabaseClient.from('app_settings').select('value').eq('key', 'maintenance').maybeSingle();
      return (data && data.value) || { on: false, msg: '' };
    } catch (e) { return { on: false, msg: '' }; }
  }
  function paint(v) {
    const b = el('maint-btn'); if (!b) return;
    b.textContent = v.on ? '🔴 ปิดระบบอยู่ — กดเพื่อเปิดระบบ' : '🟢 ระบบเปิดอยู่ — กดเพื่อปิดระบบ';
    b.className = 'w-full font-bold py-3 rounded-2xl text-white shadow ' + (v.on ? 'bg-rose-500' : 'bg-emerald-500');
    el('maint-msg').value = v.msg || '';
  }
  async function toggle(cur) {
    const next = { on: !cur.on, msg: el('maint-msg').value.trim() };
    if (next.on && !confirm('ปิดระบบ? นักเรียนทุกคนที่กำลังใช้งานจะถูกเด้งออกไปหน้าล็อกอิน')) return cur;
    const { error } = await supabaseClient.from('app_settings').upsert({ key: 'maintenance', value: next, updated_at: new Date().toISOString() });
    if (error) { alert('บันทึกไม่สำเร็จ: ' + error.message); return cur; }
    return next;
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
      '<button id="maint-btn" type="button" class="w-full font-bold py-3 rounded-2xl text-white shadow bg-slate-400">กำลังโหลด...</button>';
    host.insertBefore(card, anchor.closest('div').parentElement === host ? anchor.closest('div') : host.firstChild);
    let cur = await load(); paint(cur);
    el('maint-btn').onclick = async () => { cur = await toggle(cur); paint(cur); };
  }
  document.addEventListener('DOMContentLoaded', () => setTimeout(init, 600));
  setTimeout(init, 1500);
})();
