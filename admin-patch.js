// admin-patch.js — ตั้งเวลาอัปเดตแพตช์ (เก็บที่ app_settings key = 'patch')
// ลำดับ: เตือนล่วงหน้า -> ปิดปรับปรุงอัตโนมัติ -> เปิด + แพตช์โน้ต + โบนัส EXP · ซ่อนเกม/ไอเทมใหม่จนกว่าจะเปิด · (ถ้าติ๊ก) รวมโค้ดสาขา dev เข้าเว็บจริง
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localInput(iso) { const d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmt(iso) { const d = new Date(iso); return d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }); }

  async function loadPatch() {
    try { const { data } = await supabaseClient.from('app_settings').select('value').eq('key', 'patch').maybeSingle(); return (data && data.value) || null; }
    catch (e) { return null; }
  }
  function status(p) {
    if (!p || p.on === false) return 'ยังไม่มีแพตช์ที่ตั้งเวลาไว้';
    const now = Date.now(), at = +new Date(p.at), warn = (p.warnMin == null ? 30 : p.warnMin) * 60000, dur = (p.durMin == null ? 20 : p.durMin) * 60000, bon = (p.bonusMin == null ? 60 : p.bonusMin) * 60000;
    let st = '⏳ รอถึงเวลา';
    if (now >= at - warn && now < at) st = '📢 กำลังเตือนผู้เล่นล่วงหน้า';
    else if (now >= at && now < at + dur) st = '🛠️ กำลังปิดปรับปรุง';
    else if (p.bonusPct && now >= at + dur && now < at + dur + bon) st = '🎉 เปิดแล้ว (ช่วงโบนัส EXP)';
    else if (now >= at + dur) st = '✅ อัปเดตเสร็จแล้ว';
    let extra = '';
    if (p.mergeDev) extra = p.merged ? (p.mergeResult === 'conflict' ? ' · ⚠️ รวมโค้ดไม่สำเร็จ (โค้ดชนกัน) แจ้ง Claude' : ' · รวมโค้ดจาก dev แล้ว') : (now >= at ? ' · รอระบบรวมโค้ด (ตรวจทุก ~5 นาที)' : ' · จะรวมโค้ดจาก dev ตอนถึงเวลา');
    return st + ' — ' + (p.version || '') + ' เวลา ' + fmt(p.at) + extra;
  }

  async function openModal() {
    const p = (await loadPatch()) || {};
    const [{ data: games }, { data: items }] = await Promise.all([
      supabaseClient.from('games').select('id, game_name').order('created_at', { ascending: false }),
      supabaseClient.from('items').select('id, item_name').order('created_at', { ascending: false })
    ]);
    const hg = new Set(p.hideGames || []), hi = new Set(p.hideItems || []);
    const defAt = p.at ? localInput(p.at) : '';
    const m = document.createElement('div');
    m.id = 'patch-modal';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px';
    const inp = 'class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"';
    const lbl = 'class="text-xs font-bold text-slate-600 block mb-1 mt-2"';
    const list = (arr, name, set, key) => (arr || []).map(r => '<label class="flex items-center gap-2 text-sm py-0.5"><input type="checkbox" data-k="' + key + '" value="' + r.id + '" ' + (set.has(r.id) ? 'checked' : '') + '> ' + esc(r[name]) + '</label>').join('') || '<p class="text-xs text-slate-400">ไม่มีรายการ</p>';
    m.innerHTML = '<div style="background:#fff;border-radius:20px;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:18px">' +
      '<div class="flex justify-between items-center mb-1"><h3 class="font-bold text-lg text-slate-800">📦 ตั้งเวลาอัปเดตแพตช์</h3><button id="pt-x" class="text-2xl text-slate-400">×</button></div>' +
      '<p class="text-xs text-slate-500">' + esc(status(p.id ? p : null)) + '</p>' +
      '<label ' + lbl + '>เลขเวอร์ชัน</label><input id="pt-ver" ' + inp + ' placeholder="เช่น v1.2" value="' + esc(p.version) + '">' +
      '<label ' + lbl + '>หัวข้อ (ไม่บังคับ)</label><input id="pt-title" ' + inp + ' placeholder="เช่น ตัวละครใหม่มาแล้ว" value="' + esc(p.title) + '">' +
      '<label ' + lbl + '>แพตช์โน้ต (ข้อความที่เด็กเห็นหลังอัปเดต)</label><textarea id="pt-notes" rows="4" ' + inp + ' placeholder="- เพิ่มเกมใหม่ ...&#10;- แก้บั๊ก ...">' + esc(p.notes) + '</textarea>' +
      '<label ' + lbl + '>วัน-เวลาที่เริ่มอัปเดต</label><input id="pt-at" type="datetime-local" ' + inp + ' value="' + defAt + '">' +
      '<div class="grid grid-cols-2 gap-2"><div><label ' + lbl + '>เตือนล่วงหน้า (นาที)</label><input id="pt-warn" type="number" min="0" ' + inp + ' value="' + (p.warnMin == null ? 30 : p.warnMin) + '"></div>' +
      '<div><label ' + lbl + '>ช่วงปิดอัปเดต (นาที)</label><input id="pt-dur" type="number" min="1" ' + inp + ' value="' + (p.durMin == null ? 20 : p.durMin) + '"></div>' +
      '<div><label ' + lbl + '>โบนัส EXP (%)</label><input id="pt-bp" type="number" min="0" ' + inp + ' value="' + (p.bonusPct == null ? 20 : p.bonusPct) + '"></div>' +
      '<div><label ' + lbl + '>นานกี่นาที</label><input id="pt-bm" type="number" min="0" ' + inp + ' value="' + (p.bonusMin == null ? 60 : p.bonusMin) + '"></div></div>' +
      '<label class="flex items-center gap-2 text-sm mt-3"><input id="pt-merge" type="checkbox" ' + (p.mergeDev ? 'checked' : '') + '> รวมโค้ดจากสาขา <b>dev</b> ขึ้นเว็บจริงตอนถึงเวลา (ระบบตรวจทุก ~5 นาที)</label>' +
      '<label ' + lbl + '>🎮 เกมที่ซ่อนจนกว่าอัปเดตเสร็จ</label><div class="border border-slate-200 rounded-xl p-2 max-h-32 overflow-auto">' + list(games, 'game_name', hg, 'g') + '</div>' +
      '<label ' + lbl + '>🎒 ไอเทม/ตัวละครที่ซ่อนจนกว่าอัปเดตเสร็จ</label><div class="border border-slate-200 rounded-xl p-2 max-h-32 overflow-auto">' + list(items, 'item_name', hi, 'i') + '</div>' +
      '<div class="flex gap-2 mt-4"><button id="pt-save" class="flex-1 bg-indigo-600 text-white font-bold py-3 rounded-2xl">💾 บันทึกและตั้งเวลา</button><button id="pt-cancel" class="bg-rose-100 text-rose-600 font-bold py-3 px-4 rounded-2xl">ยกเลิกแพตช์</button></div></div>';
    document.body.appendChild(m);
    const close = () => m.remove();
    el('pt-x').onclick = close;
    el('pt-save').onclick = async () => {
      const at = el('pt-at').value;
      if (!at) { alert('กรุณาเลือกวัน-เวลา'); return; }
      const when = new Date(at);
      if (when.getTime() < Date.now() && !confirm('เวลานี้ผ่านไปแล้ว ระบบจะเริ่มทำงานทันที ต้องการต่อไหม?')) return;
      const val = {
        id: (p.id && p.at === when.toISOString()) ? p.id : String(Date.now()),
        on: true, version: el('pt-ver').value.trim(), title: el('pt-title').value.trim(), notes: el('pt-notes').value.trim(),
        at: when.toISOString(), warnMin: +el('pt-warn').value || 0, durMin: +el('pt-dur').value || 20,
        bonusPct: +el('pt-bp').value || 0, bonusMin: +el('pt-bm').value || 0, mergeDev: el('pt-merge').checked, merged: false,
        hideGames: Array.from(m.querySelectorAll('input[data-k=g]:checked')).map(x => x.value),
        hideItems: Array.from(m.querySelectorAll('input[data-k=i]:checked')).map(x => x.value)
      };
      if (!confirm('ตั้งเวลาแพตช์ ' + (val.version || '') + ' เริ่ม ' + fmt(val.at) + '\nนักเรียนจะเห็นป๊อปอัปเตือนล่วงหน้า ' + val.warnMin + ' นาที และระบบจะปิดปรับปรุง ' + val.durMin + ' นาที\nยืนยัน?')) return;
      const { error } = await supabaseClient.from('app_settings').upsert({ key: 'patch', value: val, updated_at: new Date().toISOString() });
      if (error) { alert('บันทึกไม่สำเร็จ: ' + error.message); return; }
      close(); refresh();
    };
    el('pt-cancel').onclick = async () => {
      if (!p.id) { close(); return; }
      if (!confirm('ยกเลิกแพตช์นี้? (ถ้าอยู่ในช่วงปิดปรับปรุง ระบบจะเปิดทันที และของที่ซ่อนไว้จะแสดง)')) return;
      const { error } = await supabaseClient.from('app_settings').upsert({ key: 'patch', value: Object.assign({}, p, { on: false }), updated_at: new Date().toISOString() });
      if (error) { alert('ไม่สำเร็จ: ' + error.message); return; }
      close(); refresh();
    };
  }
  async function refresh() { const s = el('patch-status'); if (s) s.textContent = status(await loadPatch()); }

  async function init() {
    if (el('patch-card')) return;
    const anchor = Array.from(document.querySelectorAll('h3')).find(h => h.textContent.trim() === 'สร้างเนื้อหาด่วน');
    const host = anchor && anchor.closest('div').parentElement;
    if (!host) return;
    const card = document.createElement('div');
    card.id = 'patch-card';
    card.className = 'bg-white rounded-2xl p-3 shadow-sm border border-slate-100 space-y-2';
    card.innerHTML = '<p class="text-xs font-bold text-slate-700">📦 แพตช์/อัปเดตตั้งเวลา</p><p id="patch-status" class="text-xs text-slate-500">กำลังโหลด...</p>' +
      '<button id="patch-open" type="button" class="w-full font-bold py-3 rounded-2xl text-white shadow bg-indigo-600">ตั้งค่าแพตช์</button>';
    const maint = el('maint-card');
    if (maint && maint.parentElement === host) host.insertBefore(card, maint.nextSibling);
    else host.insertBefore(card, anchor.closest('div').parentElement === host ? anchor.closest('div') : host.firstChild);
    el('patch-open').onclick = openModal;
    refresh(); setInterval(refresh, 30000);
  }
  document.addEventListener('DOMContentLoaded', () => setTimeout(init, 900));
  setTimeout(init, 1800);
})();
