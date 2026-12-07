// student-extra.js — ฝั่งนักเรียน: ค่าตั้งค่าจากแอดมิน, ไอเทมประจำสัปดาห์, กล่องสุ่ม
// โหลดหลังสคริปต์หลักของ dashboard.html (ใช้ supabaseClient / currentStudent ตัวเดียวกัน)
(function () {
  'use strict';

  const LEVEL_DEFAULT = { tierEvery: 5, baseEnergy: 5, energyStep: 1, maxTier: 4, xpStep: 0.25, diffStep: 0.10, regenAmount: 2, regenMinutes: 5 };
  const RARITY = {
    common: { th: 'ธรรมดา', ring: 'ring-slate-300', bg: 'from-slate-100 to-white', text: 'text-slate-600' },
    rare: { th: 'สำคัญ', ring: 'ring-sky-400', bg: 'from-sky-100 to-white', text: 'text-sky-600' },
    epic: { th: 'ชั้นสูง', ring: 'ring-purple-500', bg: 'from-purple-100 to-white', text: 'text-purple-600' },
    legendary: { th: 'แรไอเทม', ring: 'ring-amber-400', bg: 'from-amber-100 to-yellow-50', text: 'text-amber-600' }
  };
  const DEFAULT_BOXES = [
    { id: 'bronze', name: 'กล่องทองแดง', price: 200, odds: { common: 70, rare: 25, epic: 4.5, legendary: 0.5 } },
    { id: 'silver', name: 'กล่องเงิน', price: 600, odds: { common: 40, rare: 40, epic: 16, legendary: 4 } },
    { id: 'gold', name: 'กล่องทอง', price: 1500, odds: { common: 5, rare: 25, epic: 40, legendary: 30 } }
  ];

  let S = {};
  let shopItems = [];

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function db() { return supabaseClient; }
  function me() { return typeof currentStudent !== 'undefined' ? currentStudent : null; }
  function isImg(v) { return /^(https?:|data:|\/)/.test(String(v || '')); }
  function icon(it, cls) { return isImg(it.image_icon) ? `<img src="${esc(it.image_icon)}" class="${cls || 'w-full h-full'} object-contain drop-shadow">` : `<span class="text-5xl drop-shadow">${esc(it.image_icon || '🎁')}</span>`; }

  // ---------------------------------------------------------------
  // ค่าตั้งค่า (เก็บสำเนาไว้ในเครื่อง ให้เกมทุกเกมอ่านได้ทันที)
  // ---------------------------------------------------------------
  try { S = JSON.parse(localStorage.getItem('sq_settings') || '{}') || {}; } catch (e) { S = {}; }
  async function refreshSettings() {
    try {
      const { data, error } = await db().from('app_settings').select('value').eq('key', 'main').maybeSingle();
      if (error) throw error;
      S = (data && data.value) || {};
      localStorage.setItem('sq_settings', JSON.stringify(S));
    } catch (e) { /* ยังไม่ได้รัน SQL — ใช้ค่าเริ่มต้น */ }
  }
  function levelCfg() { return Object.assign({}, LEVEL_DEFAULT, S.level || {}); }

  // สายฟ้าฟื้นเอง: เพิ่มครั้งละกี่หน่วย ทุกกี่นาที
  window.sqEnergyRegen = function () {
    const L = levelCfg(); let min = Math.max(1, Number(L.regenMinutes) || 5);
    try { if (typeof sqBonusPct === 'function') min = Math.max(1, Math.round(min * 100 / (100 + sqBonusPct('ENERGY_REGEN')))); } catch (e) { }
    return { amt: Math.max(1, Number(L.regenAmount) || 2), min };
  };

  // สายฟ้าต่อเกมตามเลเวล (หน้า dashboard เรียกใช้)
  window.sqEnergyCostFromSettings = function (xp) {
    const L = levelCfg();
    let x = Number(xp) || 0, lv = 1, need = 500, acc = 0;
    while (x >= acc + need) { acc += need; lv++; need = Math.floor(need * 1.2); }
    const tier = Math.min(L.maxTier, Math.floor((lv - 1) / Math.max(1, L.tierEvery)));
    const base = Math.max(0, Math.round(L.baseEnergy + tier * L.energyStep));
    try { if (base > 0 && typeof sqBonusPct === 'function') return Math.max(1, Math.round(base * (100 - sqBonusPct('ENERGY_SAVE')) / 100)); } catch (e) { }
    return base;
  };


  // ---------------------------------------------------------------
  // ธีมพื้นหลังกลางวัน/กลางคืน (แอดมินตั้งรูปได้ นักเรียนกดสลับเองได้)
  // ---------------------------------------------------------------
  function themeIsDay() {
    const T = S.theme || {};
    let pick = null; try { pick = localStorage.getItem('sq_theme_pick'); } catch (e) { }
    if (pick === 'day' || pick === 'night') return pick === 'day';
    if (T.mode === 'day') return true;
    if (T.mode === 'night') return false;
    const h = new Date().getHours(); return h >= 6 && h < 18;
  }
  window.sqApplyTheme = function () {
    const app = document.querySelector('.sq-app'); if (!app) return;
    const T = S.theme || {}, day = themeIsDay(), url = day ? T.dayUrl : T.nightUrl;
    app.classList.toggle('sq-day', day);
    app.classList.toggle('sq-hasbg', !!url);
    app.style.backgroundImage = url ? `linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.3)), url("${url}")` : '';
    document.documentElement.style.background = day ? '#2f8fe6' : '';
    let b = document.getElementById('sq-theme-btn');
    if (!b) {
      b = document.createElement('button'); b.id = 'sq-theme-btn'; b.type = 'button';
      b.onclick = () => { try { localStorage.setItem('sq_theme_pick', themeIsDay() ? 'night' : 'day'); } catch (e) { } window.sqApplyTheme(); };
      document.body.appendChild(b);
    }
    b.textContent = day ? '☀️' : '🌙'; b.title = day ? 'สลับเป็นกลางคืน' : 'สลับเป็นกลางวัน';
  };
  (async () => { try { await refreshSettings(); } catch (e) { } window.sqApplyTheme(); })();
  document.addEventListener('DOMContentLoaded', () => window.sqApplyTheme());
  setInterval(() => { if (document.querySelector('.sq-app')) window.sqApplyTheme(); }, 600000);

  // ---------------------------------------------------------------
  // ไอเทมประจำสัปดาห์
  // ---------------------------------------------------------------
  function weekStart(d) { const day = (d.getDay() + 6) % 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day); }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // คืน { ids:Set, discount, ends } หรือ null
  window.sqWeeklyDeal = function (items) {
    const W = Object.assign({ enabled: true, auto: true, items: [], discount: 20, starts_at: '', ends_at: '' }, S.weekly || {});
    if (!W.enabled) return null;
    const now = new Date();
    if (W.starts_at && W.ends_at && W.items.length && new Date(W.starts_at) <= now && now < new Date(W.ends_at)) {
      return { ids: new Set(W.items.map(String)), discount: W.discount, ends: new Date(W.ends_at) };
    }
    if (!W.auto) return null;
    // โหมดอัตโนมัติ: เลือก 3 ไอเทมแบบเดียวกันทุกเครื่องในสัปดาห์นี้
    const ws = weekStart(now);
    const pool = (items || []).filter(i => (Number(i.price_coins) || 0) > 0).map(i => String(i.id)).sort();
    if (!pool.length) return null;
    const key = ws.toISOString().slice(0, 10);
    const picks = pool.map(id => ({ id, h: hash(key + id) })).sort((a, b) => a.h - b.h).slice(0, 3).map(x => x.id);
    return { ids: new Set(picks), discount: W.discount || 20, ends: new Date(ws.getTime() + 7 * 864e5) };
  };
  window.sqPrice = function (item, deal) {
    let price = Number(item.price_coins) || 0;
    if (deal && deal.ids.has(String(item.id))) price = Math.max(0, Math.round(price * (100 - deal.discount) / 100));
    try { if (price > 0 && typeof sqBonusPct === 'function') price = Math.max(1, Math.round(price * (100 - sqBonusPct('SHOP_DISC')) / 100)); } catch (e) { }
    return price;
  };

  // ---------------------------------------------------------------
  // แถบบนร้านค้า: กล่องสุ่ม + ไอเทมลดราคา
  // ---------------------------------------------------------------
  function timeLeft(d) {
    const ms = d - Date.now(); if (ms <= 0) return 'หมดเวลา';
    const h = Math.floor(ms / 36e5), dd = Math.floor(h / 24);
    return dd > 0 ? `อีก ${dd} วัน ${h % 24} ชม.` : `อีก ${h} ชม. ${Math.floor(ms / 6e4) % 60} นาที`;
  }
  window.sqRenderShopBanner = function (items) {
    shopItems = items || [];
    const box = document.getElementById('shop-items-container');
    if (!box) return;
    let banner = document.getElementById('sq-shop-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'sq-shop-banner';
      banner.className = 'space-y-2 mb-3';
      box.parentNode.insertBefore(banner, box);
    }
    const G = Object.assign({ enabled: true }, S.gacha || {});
    const deal = window.sqWeeklyDeal(shopItems);
    banner.innerHTML = `
      ${G.enabled ? `<button onclick="sqOpenGacha()" class="w-full rounded-2xl p-3 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 text-white shadow-lg flex items-center gap-3 active:scale-95 transition">
        <span class="text-4xl">🎁</span><span class="text-left flex-1"><span class="block font-black text-base">กล่องสุ่มอาวุธ & ไอเทม</span><span class="block text-[11px] text-white/90">กล่องยิ่งแพง โอกาสได้แรไอเทมยิ่งสูง!</span></span><span class="text-2xl">›</span></button>` : ''}
      ${deal ? `<div class="rounded-2xl p-2.5 bg-rose-50 border-2 border-rose-200 flex items-center gap-2 text-rose-600">
        <span class="text-2xl">🏷️</span><span class="flex-1 text-xs font-bold">ไอเทมประจำสัปดาห์ ลด ${deal.discount}%</span><span class="text-[10px] font-bold bg-white px-2 py-1 rounded-full">⏰ ${timeLeft(deal.ends)}</span></div>` : ''}`;
  };

  // ---------------------------------------------------------------
  // กล่องสุ่ม
  // ---------------------------------------------------------------
  function boxes() { const b = (S.gacha && S.gacha.boxes) || DEFAULT_BOXES; return b.length ? b : DEFAULT_BOXES; }
  function rarityOf(it) {
    if (it.rarity && RARITY[it.rarity]) return it.rarity;
    const p = Number(it.price_coins) || 0;
    return p < 1500 ? 'common' : p < 4500 ? 'rare' : p < 13000 ? 'epic' : 'legendary';
  }
  window.sqRarityOf = rarityOf; window.sqRarityInfo = RARITY;
  // โชคกล่องสุ่ม: ขยายน้ำหนักของระดับที่สูงขึ้น (สำคัญ x1, ชั้นสูง x2, แรไอเทม x3 ของค่าโชค)
  function luckOdds(odds) {
    let L = 0; try { if (typeof sqBonusPct === 'function') L = sqBonusPct('GACHA_LUCK') / 100; } catch (e) { }
    const f = { common: 1, rare: 1 + L, epic: 1 + 2 * L, legendary: 1 + 3 * L }, o = {};
    Object.keys(f).forEach(k => { o[k] = (Number(odds[k]) || 0) * f[k]; });
    return o;
  }
  function boxPrice(b) {
    let p = Number(b.price) || 0;
    try { if (p > 0 && typeof sqBonusPct === 'function') p = Math.max(1, Math.round(p * (100 - sqBonusPct('GACHA_DISC')) / 100)); } catch (e) { }
    return p;
  }
  function rollRarity(odds) {
    odds = luckOdds(odds);
    const keys = ['legendary', 'epic', 'rare', 'common'];
    const total = keys.reduce((a, k) => a + (Number(odds[k]) || 0), 0) || 100;
    let r = Math.random() * total;
    for (const k of keys) { r -= Number(odds[k]) || 0; if (r < 0) return k; }
    return 'common';
  }

  function ensureGacha() {
    if (document.getElementById('sq-gacha')) return;
    const el = document.createElement('div');
    el.id = 'sq-gacha';
    el.className = 'fixed inset-0 z-[200] bg-slate-900/85 backdrop-blur-sm hidden flex items-end sm:items-center justify-center';
    el.innerHTML = `<div class="bg-gradient-to-b from-violet-50 to-white w-full max-w-md md:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
      <div class="bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white px-4 py-3 flex items-center justify-between shrink-0">
        <div class="flex items-center gap-2"><span class="text-3xl">🎁</span><div><h2 class="font-bold text-lg leading-none">กล่องสุ่ม</h2><p class="text-[11px] text-violet-100">ใช้เหรียญในเกม · มี <b id="sq-g-coins">0</b> 🪙</p></div></div>
        <button onclick="sqCloseGacha()" class="w-9 h-9 rounded-full bg-white/20 text-xl">×</button>
      </div>
      <div id="sq-g-body" class="p-3 overflow-y-auto"></div></div>`;
    document.body.appendChild(el);
  }

  function renderBoxes() {
    const st = me();
    document.getElementById('sq-g-coins').textContent = ((st && st.coins) || 0).toLocaleString();
    document.getElementById('sq-g-body').innerHTML = `<div class="grid md:grid-cols-3 gap-3">${boxes().map((b, i) => `
      <div class="rounded-2xl bg-white border-2 border-violet-100 p-3 shadow-sm flex flex-col">
        <div class="text-center text-5xl my-1">${['📦', '🎁', '💝', '👑'][Math.min(i, 3)]}</div>
        <div class="text-center font-black text-slate-800">${esc(b.name)}</div>
        <div class="mt-2 space-y-1">${['legendary', 'epic', 'rare', 'common'].map(k => `
          <div class="flex items-center gap-2 text-[11px]"><span class="w-16 font-bold ${RARITY[k].text}">${RARITY[k].th}</span>
            <span class="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden"><span class="block h-full bg-gradient-to-r ${k === 'legendary' ? 'from-amber-400 to-yellow-300' : k === 'epic' ? 'from-purple-500 to-fuchsia-400' : k === 'rare' ? 'from-sky-500 to-cyan-400' : 'from-slate-400 to-slate-300'}" style="width:${Math.min(100, Number(b.odds[k]) || 0)}%"></span></span>
            <span class="w-10 text-right font-bold text-slate-600">${Number(b.odds[k]) || 0}%</span></div>`).join('')}</div>
        <button onclick="sqOpenBox(${i})" class="mt-3 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black shadow active:scale-95">เปิด · 🪙 ${boxPrice(b).toLocaleString()}</button>
      </div>`).join('')}</div>
      <p class="text-[11px] text-slate-400 text-center mt-3">ถ้าได้ของที่มีอยู่แล้ว จะได้เหรียญคืนครึ่งหนึ่งของราคากล่อง</p>`;
  }

  window.sqOpenGacha = function () {
    ensureGacha();
    document.getElementById('sq-gacha').classList.remove('hidden');
    renderBoxes();
  };
  window.sqCloseGacha = function () { document.getElementById('sq-gacha').classList.add('hidden'); };

  let opening = false;
  window.sqOpenBox = async function (i) {
    if (opening) return;
    const st = me(); const b = boxes()[i]; if (!st || !b) return;
    const price = boxPrice(b);
    if ((st.coins || 0) < price) { alert(`🪙 เหรียญไม่พอ ต้องใช้ ${price.toLocaleString()} เหรียญ\nไปเล่นเกมเก็บเหรียญก่อนนะ`); return; }
    if (!confirm(`เปิด "${b.name}" ใช้ ${price.toLocaleString()} เหรียญ?`)) return;
    opening = true;
    const body = document.getElementById('sq-g-body');
    body.innerHTML = `<div class="py-16 text-center"><div class="text-8xl inline-block animate-bounce">🎁</div><p class="mt-4 font-bold text-violet-600">กำลังเปิดกล่อง...</p></div>`;
    try {
      // ไอเทมทั้งหมดที่เปิดขาย + ของที่มีแล้ว
      let [{ data: items, error: e1 }, { data: inv }] = await Promise.all([
        db().from('items').select('*').eq('is_active', true),
        db().from('student_inventory').select('item_id').eq('student_id', st.id)
      ]);
      if (e1) throw e1;
      if (window.sqPatchFilter) items = window.sqPatchFilter('items', items || []);
      if (!items || !items.length) throw new Error('ยังไม่มีไอเทมในระบบ');
      const owned = new Set((inv || []).map(x => String(x.item_id)));
      // ตัวละคร (อวตาร) ไม่อยู่ในกล่องสุ่ม ซื้อในร้านเท่านั้น
      const prizeItems = items.filter(it => it.item_type !== 'avatar');
      if (!prizeItems.length) throw new Error('ยังไม่มีไอเทมที่สุ่มได้');
      let rarity = rollRarity(b.odds);
      let pool = prizeItems.filter(it => rarityOf(it) === rarity);
      // ถ้าระดับนั้นไม่มีของ ให้ลดระดับลงจนเจอ
      const order = ['legendary', 'epic', 'rare', 'common'];
      for (let k = order.indexOf(rarity); !pool.length && k < order.length; k++) { rarity = order[k]; pool = prizeItems.filter(it => rarityOf(it) === rarity); }
      if (!pool.length) { pool = prizeItems; rarity = rarityOf(pool[0]); }
      // สุ่มถ่วงน้ำหนักรายชิ้น (ตั้งในแอดมิน ค่าเริ่มต้น 1)
      const W = (S.gacha && S.gacha.weights) || {};
      const wOf = it => { const w = Number(W[it.id]); return isNaN(w) || W[it.id] === '' || W[it.id] == null ? 1 : Math.max(0, w); };
      let tw = pool.reduce((a, it) => a + wOf(it), 0), roll = Math.random() * tw, prize = pool[pool.length - 1];
      if (tw <= 0) prize = pool[Math.floor(Math.random() * pool.length)];
      else for (const it of pool) { roll -= wOf(it); if (roll < 0) { prize = it; break; } }
      const dup = owned.has(String(prize.id));
      const refund = dup ? Math.floor(price / 2) : 0;
      const newCoins = (st.coins || 0) - price + refund;

      const { error: e2 } = await db().from('students').update({ coins: newCoins }).eq('id', st.id);
      if (e2) throw e2;
      if (!dup) {
        const { error: e3 } = await db().from('student_inventory').insert([{ student_id: st.id, item_id: prize.id }]);
        if (e3) throw e3;
      }
      try { await db().from('gacha_log').insert([{ student_id: st.id, box_id: b.id, item_id: prize.id, rarity, price }]); } catch (e) { }
      st.coins = newCoins;
      localStorage.setItem('schoolquest_student', JSON.stringify(st));
      ['player-coins', 'shop-player-coins', 'sq-g-coins'].forEach(id => { const el = document.getElementById(id); if (el) el.innerText = newCoins.toLocaleString(); });

      const R = RARITY[rarityOf(prize)] || RARITY.common;
      await new Promise(r => setTimeout(r, 900));
      body.innerHTML = `<div class="py-6 text-center">
        <p class="text-sm font-black ${R.text}">✨ ${R.th} ✨</p>
        <div class="mx-auto mt-3 w-40 h-40 rounded-3xl bg-gradient-to-b ${R.bg} ring-4 ${R.ring} flex items-center justify-center shadow-xl">${icon(prize, 'w-32 h-32')}</div>
        <p class="mt-4 text-xl font-black text-slate-800">${esc(prize.item_name)}</p>
        <p class="text-xs text-slate-500">${dup ? `มีอยู่แล้ว ได้เหรียญคืน ${refund.toLocaleString()} 🪙` : 'เก็บเข้ากระเป๋าแล้ว 🎒'}</p>
        <div class="flex gap-2 justify-center mt-5">
          <button onclick="sqOpenBox(${i})" class="px-5 py-2.5 rounded-xl bg-amber-500 text-white font-black">เปิดอีก 🪙${price.toLocaleString()}</button>
          <button onclick="sqGachaBack()" class="px-5 py-2.5 rounded-xl bg-slate-200 text-slate-700 font-bold">กลับ</button>
        </div></div>`;
    } catch (err) {
      body.innerHTML = `<div class="py-12 text-center text-rose-500 font-bold">เปิดกล่องไม่สำเร็จ ❌<br><span class="text-xs">${esc(err.message)}</span><br><button onclick="sqGachaBack()" class="mt-4 px-4 py-2 rounded-xl bg-slate-200 text-slate-700">กลับ</button></div>`;
    } finally { opening = false; }
  };
  window.sqGachaBack = function () { renderBoxes(); };

  refreshSettings();
})();
