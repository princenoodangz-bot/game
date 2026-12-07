// admin-itemfx.js — ตัวเลือกเอฟเฟกต์ไอเทม + เลือกเกมที่ใช้ได้ (หลายเกม)
// เก็บลงช่อง item_effect เดิมในรูปแบบ  รหัส[:ค่า][@ไฟล์เกม,...]  (ดู items.js)
(function () {
  'use strict';
  const norm = f => String(f || '').replace(/\.html$/i, '');
  const ALL_TIME = ['Math Game', 'farm_jump_science', 'heart_defender_game', 'little_bird_math_p5', 'magnet_fractions', 'pixel_pet_clock', 'multiply_shooter', 'ลูกแก้วกลิ้งเขาวงกตเอียง 3 มิติ', 'วิ่งตะลุยด่านสะกดคำ 3 มิติ', 'tactics', 'jungle_run', 'zomcolor', 'dragon_dungeon'];
  const SUPPORT = {
    TIME_20: ALL_TIME,
    HP_50: ALL_TIME.filter(x => x !== 'tactics'),
    EXP_BONUS: ALL_TIME
  };
  // ผลแบบใหม่ที่ใช้ได้ทุกเกม (ไม่ต้องเลือกเกม) ต้องใส่ค่าเป็น %
  const GLOBAL = { COIN_BONUS: 1, ENERGY_SAVE: 1, ENERGY_REGEN: 1, LUCK_COIN: 1, LUCK_EXP: 1, GACHA_LUCK: 1, GACHA_DISC: 1, SHOP_DISC: 1 };
  const VALUED = Object.assign({ EXP_BONUS: 1 }, GLOBAL);
  const FX = [
    ['', '— ไม่มีความสามารถพิเศษ —', ''],
    ['TIME_20', '⏱️ ช่วยเรื่องเวลา', 'แต่ละเกมแปลต่างกัน: เพิ่มเวลา / ช้าลง 20% / แสดงใบ้'],
    ['HP_50', '❤️ ช่วยชีวิต', 'เพิ่มหัวใจ / โล่ / ตอบผิดได้ฟรี / โบนัสต่อข้อ ตามเกม'],
    ['EXP_BONUS', '⭐ โบนัส EXP', 'เพิ่ม EXP ที่ได้ตอนจบเกม (ใส่เปอร์เซ็นต์)'],
    ['COIN_BONUS', '🪙 โบนัสเหรียญ', 'เพิ่มเหรียญที่ได้ตอนจบเกม (ใส่เปอร์เซ็นต์ เพดานรวม 80%)'],
    ['ENERGY_SAVE', '⚡ ประหยัดพลังงาน', 'ลดพลังงานที่ใช้ต่อเกม (เปอร์เซ็นต์ เพดานรวม 50%)'],
    ['ENERGY_REGEN', '🔋 ฟื้นพลังงานเร็ว', 'พลังงานฟื้นเร็วขึ้น (เปอร์เซ็นต์ เพดานรวม 100%)'],
    ['LUCK_COIN', '🍀 โชคลาภ', 'มีโอกาสที่เหรียญจากเกมคูณ 2 (เปอร์เซ็นต์ เพดานรวม 50%)'],
    ['LUCK_EXP', '✨ โชค EXP', 'มีโอกาสที่ EXP จากเกมคูณ 2 (เปอร์เซ็นต์ เพดานรวม 50%) ใช้กับเกมที่ให้รางวัลผ่านศูนย์กลาง'],
    ['GACHA_LUCK', '🎰 โชคกล่องสุ่ม', 'เพิ่มโอกาสได้ของระดับสูงจากกล่องสุ่ม (เปอร์เซ็นต์ เพดานรวม 60%)'],
    ['GACHA_DISC', '🏷️ ส่วนลดกล่องสุ่ม', 'กล่องสุ่มถูกลง (เปอร์เซ็นต์ เพดานรวม 40%)'],
    ['SHOP_DISC', '🛒 ส่วนลดร้านค้า', 'ของในร้านถูกลง (เปอร์เซ็นต์ เพดานรวม 30%)']
  ];
  let games = [], built = false;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function parse(raw) {
    raw = String(raw || ''); const at = raw.indexOf('@'), head = at >= 0 ? raw.slice(0, at) : raw, c = head.indexOf(':');
    let code = (c >= 0 ? head.slice(0, c) : head).trim(); if (code === 'TIME') code = 'TIME_20'; else if (code === 'HP') code = 'HP_50';
    return { code, value: c >= 0 ? Number(head.slice(c + 1)) || 0 : 0, games: at >= 0 ? raw.slice(at + 1).split(',').map(x => x.trim()).filter(Boolean) : [] };
  }
  function compose() {
    const code = $('ifx-code').value, val = Number($('ifx-val').value) || 0;
    $('ifx-valwrap').style.display = VALUED[code] ? 'block' : 'none';
    const gbox = $('ifx-games'); if (gbox) { gbox.style.display = GLOBAL[code] ? 'none' : ''; if (gbox.previousElementSibling) gbox.previousElementSibling.style.display = GLOBAL[code] ? 'none' : ''; }
    const ok = SUPPORT[code] || [];
    document.querySelectorAll('#ifx-games input').forEach(cb => {
      const sup = !code || ok.includes(norm(cb.value));
      cb.parentElement.style.opacity = sup ? 1 : .45;
      cb.parentElement.querySelector('small').textContent = sup ? '' : ' (เกมนี้ยังไม่รองรับ)';
    });
    $('ifx-hint').textContent = (FX.find(f => f[0] === code) || [])[2] || '';
    const picked = Array.from(document.querySelectorAll('#ifx-games input:checked')).map(x => x.value);
    let s = code;
    if (VALUED[code]) s += ':' + (val || 10);
    if (code && picked.length && !GLOBAL[code]) s += '@' + picked.join(',');
    $('item-effect').value = s;
    if ($('item-target-game')) $('item-target-game').value = '';
  }

  async function build() {
    if (built || !$('item-effect')) return;
    const cell = $('item-effect').closest('.grid');
    if (!cell) return;
    built = true;
    try {
      const { data } = await supabaseClient.from('games').select('id, game_name, game_url').eq('is_active', true);
      const seen = new Set();
      games = (data || []).filter(g => { const k = norm(g.game_url); if (seen.has(k)) return false; seen.add(k); return true; });
    } catch (e) { games = []; }
    const box = document.createElement('div');
    box.className = 'space-y-2 p-3 bg-slate-50 rounded-2xl border border-slate-200';
    box.innerHTML =
      '<label class="block text-xs font-bold text-slate-700">ความสามารถพิเศษของไอเทม</label>' +
      '<select id="ifx-code" class="w-full px-3 py-2 border rounded-xl text-sm">' + FX.map(f => '<option value="' + f[0] + '">' + f[1] + '</option>').join('') + '</select>' +
      '<p id="ifx-hint" class="text-[11px] text-slate-500"></p>' +
      '<div id="ifx-valwrap" style="display:none"><label class="block text-xs font-bold text-slate-700">เปอร์เซ็นต์ที่เพิ่ม (%)</label><input id="ifx-val" type="number" min="1" max="200" value="10" class="w-full px-3 py-2 border rounded-xl text-sm"></div>' +
      '<label class="block text-xs font-bold text-slate-700">ใช้ได้กับเกม <span class="font-normal text-slate-400">(ไม่ติ๊กเลย = ทุกเกม)</span></label>' +
      '<div id="ifx-games" class="max-h-36 overflow-auto border border-slate-200 rounded-xl p-2 bg-white">' +
      games.map(g => '<label class="flex items-center gap-2 text-sm py-0.5"><input type="checkbox" value="' + esc(g.game_url) + '"> <span>' + esc(g.game_name) + '</span><small class="text-rose-500"></small></label>').join('') + '</div>';
    cell.style.display = 'none';
    cell.parentNode.insertBefore(box, cell);
    box.addEventListener('input', compose); box.addEventListener('change', compose);
    const f = $('form-add-item'); if (f) f.addEventListener('reset', () => setTimeout(() => { load({}); }, 0));
    compose();
  }

  function load(item) {
    if (!built) return;
    const p = parse(item.item_effect);
    $('ifx-code').value = FX.some(f => f[0] === p.code) ? p.code : '';
    $('ifx-val').value = p.value || 10;
    let sel = p.games.slice();
    if (item.target_game_id) { const g = games.find(x => x.id === item.target_game_id); if (g) sel.push(g.game_url); }
    document.querySelectorAll('#ifx-games input').forEach(cb => { cb.checked = sel.some(x => norm(x) === norm(cb.value)); });
    compose();
  }
  window.sqFxLoad = load;
  document.addEventListener('DOMContentLoaded', () => setTimeout(build, 800));
  setTimeout(build, 1800);
})();
