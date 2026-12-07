// admin-extra.js — ศูนย์ตั้งค่าระบบ + สร้างรูปด้วย AI (หน้าแอดมิน)
// ต้องโหลดหลังสคริปต์หลักของ admin.html (ใช้ supabaseClient ตัวเดียวกัน)
(function () {
  'use strict';

  // ---------------------------------------------------------------
  // ค่าเริ่มต้น (ใช้เมื่อยังไม่เคยบันทึก หรือยังไม่ได้รัน SQL)
  // ---------------------------------------------------------------
  const DEFAULTS = {
    level: { tierEvery: 5, baseEnergy: 5, energyStep: 1, maxTier: 4, xpStep: 0.25, diffStep: 0.10, regenAmount: 2, regenMinutes: 5 },
    coop: { enabled: true, sharedXp: true, maxPlayers: 4, roomHours: 3, voice: false, turnUrl: '', turnUser: '', turnPass: '' },
    dungeon: { enabled: true, bossHp: 300, hpPerPlayer: 0.6, timeLimit: 180, xpReward: 300, coinReward: 150, perPlayerBonus: 0.25 },
    gacha: {
      enabled: true,
      boxes: [
        { id: 'bronze', name: 'กล่องทองแดง', price: 200, odds: { common: 70, rare: 25, epic: 4.5, legendary: 0.5 } },
        { id: 'silver', name: 'กล่องเงิน', price: 600, odds: { common: 40, rare: 40, epic: 16, legendary: 4 } },
        { id: 'gold', name: 'กล่องทอง', price: 1500, odds: { common: 5, rare: 25, epic: 40, legendary: 30 } }
      ]
    },
    weekly: { enabled: true, auto: true, items: [], discount: 20, starts_at: '', ends_at: '' },
    ai: {
      style: 'Cute chibi voxel / blocky 3D cartoon style like a kids educational game, bright saturated colors, soft lighting, thick clean outlines, friendly and playful, high detail, consistent art style.',
      reference_url: '',
      skin_refs: {},
      model: 'gpt-image-2.5-flare',
      transparent_items: true
    }
  };
  const RARITY = {
    common: { th: 'ธรรมดา', color: 'bg-slate-100 text-slate-600' },
    rare: { th: 'สำคัญ', color: 'bg-sky-100 text-sky-700' },
    epic: { th: 'ชั้นสูง', color: 'bg-purple-100 text-purple-700' },
    legendary: { th: 'แรไอเทม', color: 'bg-amber-100 text-amber-700' }
  };

  let S = clone(DEFAULTS);           // ค่าตั้งค่าปัจจุบัน
  let settingsTableOk = true;        // รัน SQL แล้วหรือยัง
  let activeTab = 'level';
  let aiModels = [];                 // โมเดลรูปที่ดึงมาจาก OpenAI
  let aiRows = [];                   // แถวในตารางสร้างรูป
  let aiFilter = 'item';
  let aiSearch = '';
  let aiStop = false;
  let aiBusy = false;
  let allItems = [];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(base, extra) {
    const out = clone(base);
    Object.keys(extra || {}).forEach(k => {
      const v = extra[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = merge(out[k], v);
      else out[k] = v;
    });
    return out;
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function $(id) { return document.getElementById(id); }
  function db() { return window.supabaseClient || supabaseClient; }
  function isUrl(v) { return /^(https?:|data:|\/|\.\/|covers\/)/.test(String(v || '')); }
  function toast(msg, ok) {
    const t = document.createElement('div');
    t.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-[3000] px-4 py-2 rounded-xl shadow-lg text-sm font-bold ' + (ok === false ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white');
    t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  // ---------------------------------------------------------------
  // โหลด / บันทึกค่าตั้งค่า
  // ---------------------------------------------------------------
  async function loadSettings() {
    try {
      const { data, error } = await db().from('app_settings').select('value').eq('key', 'main').maybeSingle();
      if (error) throw error;
      settingsTableOk = true;
      S = merge(DEFAULTS, (data && data.value) || {});
    } catch (e) {
      console.warn('app_settings ยังไม่พร้อม:', e);
      settingsTableOk = false;
      S = clone(DEFAULTS);
    }
  }
  async function saveSettings() {
    readForm();
    const sumBad = S.gacha.boxes.find(b => Math.abs(oddsSum(b) - 100) > 0.01);
    if (sumBad) { toast(`เปอร์เซ็นต์ของ "${sumBad.name}" รวมไม่เท่ากับ 100`, false); return; }
    try {
      const { error } = await db().from('app_settings').upsert({ key: 'main', value: S, updated_at: new Date().toISOString() });
      if (error) throw error;
      settingsTableOk = true;
      toast('บันทึกการตั้งค่าแล้ว ✅');
      render();
    } catch (e) {
      settingsTableOk = false;
      toast('บันทึกไม่ได้ — ต้องรันไฟล์ sql/01_upgrade.sql ก่อน', false);
      render();
    }
  }
  function oddsSum(b) { return ['common', 'rare', 'epic', 'legendary'].reduce((a, k) => a + (Number(b.odds[k]) || 0), 0); }

  // ---------------------------------------------------------------
  // หน้าต่างเต็มจอ
  // ---------------------------------------------------------------
  function ensurePanel() {
    if ($('sqx-panel')) return;
    const el = document.createElement('div');
    el.id = 'sqx-panel';
    el.className = 'fixed inset-0 z-[1500] bg-slate-900/70 backdrop-blur-sm hidden';
    el.innerHTML = `
      <div class="absolute inset-0 md:inset-4 bg-slate-50 md:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div class="bg-gradient-to-r from-sky-500 to-violet-500 text-white px-4 md:px-6 py-3 flex items-center justify-between shrink-0" style="padding-top:max(12px,env(safe-area-inset-top))">
          <div class="flex items-center gap-2"><span class="text-2xl">⚙️</span>
            <div><h2 class="font-bold text-lg leading-none">ศูนย์ตั้งค่าระบบ</h2><p class="text-[11px] text-sky-100">ปรับค่าได้เองโดยไม่ต้องแก้โค้ด</p></div></div>
          <div class="flex items-center gap-2">
            <button id="sqx-save" class="bg-white text-sky-600 font-bold px-4 py-2 rounded-xl text-sm shadow">💾 บันทึก</button>
            <button id="sqx-close" class="w-9 h-9 rounded-full bg-white/20 hover:bg-white/40 text-xl leading-none">×</button>
          </div>
        </div>
        <div id="sqx-tabs" class="flex gap-1.5 px-3 md:px-6 py-2 bg-white border-b overflow-x-auto no-scrollbar shrink-0"></div>
        <div id="sqx-warn" class="hidden mx-3 md:mx-6 mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium shrink-0"></div>
        <div id="sqx-body" class="flex-1 overflow-y-auto p-3 md:p-6"></div>
      </div>`;
    document.body.appendChild(el);
    $('sqx-close').onclick = closePanel;
    $('sqx-save').onclick = saveSettings;
  }
  async function openPanel(tab) {
    ensurePanel();
    activeTab = tab || activeTab;
    $('sqx-panel').classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    $('sqx-body').innerHTML = '<div class="text-center text-slate-400 py-16">⏳ กำลังโหลด...</div>';
    await loadSettings();
    if (activeTab === 'ai' || activeTab === 'gacha' || activeTab === 'weekly') await loadAiRows();
    render();
  }
  function closePanel() {
    if (aiBusy && !confirm('กำลังสร้างรูปอยู่ ปิดหน้าต่างแล้วจะหยุดสร้าง ต้องการปิดไหม?')) return;
    aiStop = true;
    $('sqx-panel').classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  const TABS = [
    ['level', '📈 เลเวล & สายฟ้า'],
    ['coop', '🤝 เล่นกับเพื่อน & ดันเจี้ยน'],
    ['gacha', '🎁 กล่องสุ่ม'],
    ['weekly', '🏷️ ไอเทมประจำสัปดาห์'],
    ['ai', '🎨 สร้างรูป AI'],
      ['theme', '🌗 พื้นหลังกลางวัน/คืน'],
  ];
  async function setTab(t) {
    readForm();
    activeTab = t;
    if ((t === 'ai' || t === 'gacha' || t === 'weekly') && !aiRows.length) {
      $('sqx-body').innerHTML = '<div class="text-center text-slate-400 py-16">⏳ กำลังโหลด...</div>';
      await loadAiRows();
    }
    render();
  }

  function render() {
    $('sqx-tabs').innerHTML = TABS.map(([k, label]) =>
      `<button data-tab="${k}" class="sqx-tab whitespace-nowrap px-3 md:px-4 py-2 rounded-xl text-sm font-bold ${k === activeTab ? 'bg-sky-500 text-white shadow' : 'bg-slate-100 text-slate-600'}">${label}</button>`).join('');
    document.querySelectorAll('.sqx-tab').forEach(b => b.onclick = () => setTab(b.dataset.tab));
    const w = $('sqx-warn');
    if (!settingsTableOk) {
      w.classList.remove('hidden');
      w.innerHTML = '⚠️ ฐานข้อมูลยังไม่มีตารางตั้งค่า — ให้รันไฟล์ <b>sql/01_upgrade.sql</b> ใน Supabase → SQL Editor ก่อน จึงจะบันทึกได้ (ตอนนี้แสดงค่าเริ่มต้น)';
    } else w.classList.add('hidden');
    $('sqx-save').classList.toggle('hidden', activeTab === 'ai');
    const body = $('sqx-body');
    if (activeTab === 'level') body.innerHTML = viewLevel();
    else if (activeTab === 'coop') body.innerHTML = viewCoop();
    else if (activeTab === 'gacha') body.innerHTML = viewGacha();
    else if (activeTab === 'weekly') body.innerHTML = viewWeekly();
    else if (activeTab === 'theme') body.innerHTML = viewTheme();
    else body.innerHTML = viewAi();
    bindTab();
  }

  // ช่องกรอกตัวเลข
  function num(id, label, value, step, hint) {
    return `<label class="block bg-white rounded-2xl border p-3">
      <span class="block text-sm font-bold text-slate-700">${label}</span>
      ${hint ? `<span class="block text-[11px] text-slate-400 mb-1">${hint}</span>` : ''}
      <input id="${id}" type="number" step="${step || 1}" value="${esc(value)}" class="mt-1 w-full px-3 py-2 border rounded-xl text-base font-bold">
    </label>`;
  }
  function chk(id, label, value, hint) {
    return `<label class="flex items-start gap-3 bg-white rounded-2xl border p-3">
      <input id="${id}" type="checkbox" ${value ? 'checked' : ''} class="mt-1 w-5 h-5 rounded">
      <span><span class="block text-sm font-bold text-slate-700">${label}</span>${hint ? `<span class="block text-[11px] text-slate-400">${hint}</span>` : ''}</span>
    </label>`;
  }
  function val(id) { const e = $(id); return e ? e.value : undefined; }
  function n(id, fallback) { const v = parseFloat(val(id)); return isNaN(v) ? fallback : v; }
  function c(id, fallback) { const e = $(id); return e ? e.checked : fallback; }

  // ---------------- แท็บ: เลเวล ----------------
  function tierRows(L) {
    let rows = '';
    for (let t = 0; t <= L.maxTier; t++) {
      const from = t * L.tierEvery + 1, to = t === L.maxTier ? 'ขึ้นไป' : `–${(t + 1) * L.tierEvery}`;
      rows += `<tr class="border-t"><td class="p-2 font-bold">Lv.${from}${to === 'ขึ้นไป' ? '+' : to}</td>
        <td class="p-2">⚡ ${L.baseEnergy + t * L.energyStep}</td>
        <td class="p-2">×${(1 + t * L.xpStep).toFixed(2)}</td>
        <td class="p-2">+${Math.round(t * L.diffStep * 100)}%</td></tr>`;
    }
    return rows;
  }
  function viewLevel() {
    const L = S.level;
    return `<div class="grid md:grid-cols-3 gap-3">
      ${num('lv-every', 'เลื่อนขั้นทุกกี่เลเวล', L.tierEvery, 1, 'เช่น 5 = Lv.1–5, 6–10, ...')}
      ${num('lv-max', 'จำนวนขั้นสูงสุด', L.maxTier, 1, 'ขั้นสุดท้ายใช้กับเลเวลที่เหลือทั้งหมด')}
      ${num('lv-energy', 'สายฟ้าต่อเกม (เริ่มต้น)', L.baseEnergy, 1)}
      ${num('lv-energy-step', 'สายฟ้าเพิ่มต่อขั้น', L.energyStep, 1)}
      ${num('lv-xp', 'EXP เพิ่มต่อขั้น', L.xpStep, 0.05, '0.25 = เพิ่มขั้นละ 25%')}
      ${num('lv-diff', 'ความยากเพิ่มต่อขั้น', L.diffStep, 0.05, '0.1 = เกมเร็วขึ้นขั้นละ 10%')}
      ${num('lv-regen-amt', '⚡ สายฟ้าฟื้นครั้งละ', L.regenAmount == null ? 2 : L.regenAmount, 1, 'หลอดเต็ม 100 • เลเวลอัปเติมเต็มหลอด')}
      ${num('lv-regen-min', '⏱️ ฟื้นทุกกี่นาที', L.regenMinutes == null ? 5 : L.regenMinutes, 1)}
    </div>
    <div class="mt-4 bg-white rounded-2xl border overflow-hidden">
      <div class="px-3 py-2 bg-slate-50 text-sm font-bold">ตัวอย่างผลลัพธ์ (อัปเดตหลังกดบันทึก)</div>
      <table class="w-full text-sm"><thead class="text-slate-500 text-xs"><tr><th class="p-2 text-left">เลเวล</th><th class="p-2 text-left">สายฟ้า/เกม</th><th class="p-2 text-left">EXP</th><th class="p-2 text-left">ความยาก</th></tr></thead>
      <tbody>${tierRows(L)}</tbody></table>
    </div>`;
  }

  // ---------------- แท็บ: เล่นกับเพื่อน & ดันเจี้ยน ----------------
  function viewCoop() {
    const C = S.coop, D = S.dungeon;
    return `<h3 class="font-bold text-slate-700 mb-2">🤝 เล่นกับเพื่อน (รหัสห้อง)</h3>
    <div class="grid md:grid-cols-3 gap-3">
      ${chk('co-enabled', 'เปิดให้เล่นกับเพื่อน', C.enabled)}
      ${chk('co-shared', 'เก็บเลเวลร่วมกัน', C.sharedXp, 'ทุกคนได้ EXP จากคะแนนทีมเท่ากัน')}
      ${chk('co-voice', '🎤 เปิดไมค์คุยกันในห้อง', C.voice, 'เด็กต้องกดอนุญาตไมค์เอง · แนะนำใส่หูฟัง')}
      ${num('co-max', 'ผู้เล่นสูงสุดต่อห้อง', C.maxPlayers, 1)}
      ${num('co-hours', 'ห้องหมดอายุหลังกี่ชั่วโมง', C.roomHours, 1)}
    </div>
    <details class="mt-3 bg-white rounded-2xl border p-3">
      <summary class="text-sm font-bold text-slate-700 cursor-pointer">TURN server (ไม่บังคับ — ใส่เมื่อเด็กบางคนต่อเสียงไม่ติด)</summary>
      <div class="grid md:grid-cols-3 gap-3 mt-3">
        <label class="block"><span class="text-xs font-bold text-slate-600">TURN URL</span><input id="co-turn-url" value="${esc(C.turnUrl)}" placeholder="turn:turn.example.com:3478" class="mt-1 w-full px-3 py-2 border rounded-xl text-sm"></label>
        <label class="block"><span class="text-xs font-bold text-slate-600">Username</span><input id="co-turn-user" value="${esc(C.turnUser)}" class="mt-1 w-full px-3 py-2 border rounded-xl text-sm"></label>
        <label class="block"><span class="text-xs font-bold text-slate-600">Password</span><input id="co-turn-pass" value="${esc(C.turnPass)}" class="mt-1 w-full px-3 py-2 border rounded-xl text-sm"></label>
      </div>
      <p class="text-[11px] text-slate-400 mt-2">ค่าเหล่านี้จะถูกส่งไปที่เครื่องนักเรียน จึงควรใช้บัญชี TURN ที่จำกัดการใช้งานได้</p>
    </details>
    <h3 class="font-bold text-slate-700 mt-6 mb-2">🐉 ดันเจี้ยนตีบอส</h3>
    <div class="grid md:grid-cols-3 gap-3">
      ${chk('dg-enabled', 'เปิดดันเจี้ยน', D.enabled)}
      ${num('dg-hp', 'พลังชีวิตบอส (1 คน)', D.bossHp, 10)}
      ${num('dg-hpp', 'พลังบอสเพิ่มต่อผู้เล่น', D.hpPerPlayer, 0.1, '0.6 = เพิ่ม 60% ต่อเพื่อน 1 คน')}
      ${num('dg-time', 'เวลา (วินาที)', D.timeLimit, 10)}
      ${num('dg-xp', 'EXP เมื่อชนะ', D.xpReward, 10)}
      ${num('dg-coin', 'เหรียญเมื่อชนะ', D.coinReward, 10)}
      ${num('dg-bonus', 'โบนัสรางวัลต่อผู้เล่นเพิ่ม', D.perPlayerBonus, 0.05, '0.25 = ยิ่งคนเยอะยิ่งได้มาก +25%/คน')}
    </div>
    <p class="text-xs text-slate-400 mt-3">ความยากและรางวัลของดันเจี้ยนจะคูณเพิ่มตามขั้นเลเวลของแท็บแรกด้วย</p>`;
  }

  // ---------------- แท็บ: พื้นหลังกลางวัน/กลางคืน ----------------
  const THEME_PROMPT = {
    day: 'Vertical (portrait) cute pixel-art style daytime sky background for a kids game app: bright blue sky, fluffy white pixel clouds, soft green hills at the bottom, sunny and cheerful, calm empty space in the middle for UI, no characters, no text, no watermark',
    night: 'Vertical (portrait) cute pixel-art style night sky background for a kids game app: deep indigo and purple sky, many twinkling stars, a glowing crescent moon, soft silhouette hills at the bottom, calm empty space in the middle for UI, no characters, no text, no watermark'
  };
  function viewTheme() {
    const T = Object.assign({ mode: 'auto', dayUrl: '', nightUrl: '', dayPrompt: THEME_PROMPT.day, nightPrompt: THEME_PROMPT.night }, S.theme || {});
    const card = (k, title, icon) => `
      <div class="bg-white border rounded-2xl p-3">
        <h4 class="font-bold text-slate-700 mb-2">${icon} ${title}</h4>
        <div class="w-full aspect-[9/16] max-h-72 rounded-xl border bg-slate-100 overflow-hidden mb-2 flex items-center justify-center">
          ${T[k + 'Url'] ? `<img src="${esc(T[k + 'Url'])}" class="w-full h-full object-cover">` : '<span class="text-xs text-slate-400">ยังไม่ตั้งรูป (ใช้พื้นหลังพิกเซลค่าเริ่มต้น)</span>'}
        </div>
        <label class="block text-xs font-bold text-slate-500 mb-1">อัปโหลดรูปเอง</label>
        <input id="th-file-${k}" type="file" accept="image/*" class="text-xs w-full mb-2">
        <label class="block text-xs font-bold text-slate-500 mb-1">คำสั่งสร้างรูปด้วย AI</label>
        <textarea id="th-prompt-${k}" rows="4" class="w-full px-3 py-2 border rounded-xl text-xs">${esc(T[k + 'Prompt'])}</textarea>
        <div class="flex gap-2 mt-2">
          <button id="th-gen-${k}" class="flex-1 px-3 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-sky-500 to-violet-500 ${aiBusy ? 'opacity-50' : ''}" ${aiBusy ? 'disabled' : ''}>✨ สร้างด้วย AI</button>
          ${T[k + 'Url'] ? `<button id="th-clear-${k}" class="px-3 py-2 rounded-xl text-sm font-bold bg-white border text-rose-500">เอารูปออก</button>` : ''}
        </div>
        <div id="th-status-${k}" class="text-xs text-slate-500 mt-1"></div>
      </div>`;
    return `
    <h3 class="font-bold text-slate-700 mb-2">🌗 พื้นหลังหน้าแดชบอร์ดนักเรียน</h3>
    <div class="mb-3">
      <label class="block text-xs font-bold text-slate-500 mb-1">โหมดการสลับ</label>
      <select id="th-mode" class="px-3 py-2 border rounded-xl text-sm">
        <option value="auto" ${T.mode === 'auto' ? 'selected' : ''}>อัตโนมัติตามเวลา (06:00–18:00 กลางวัน)</option>
        <option value="day" ${T.mode === 'day' ? 'selected' : ''}>บังคับกลางวันเสมอ</option>
        <option value="night" ${T.mode === 'night' ? 'selected' : ''}>บังคับกลางคืนเสมอ</option>
      </select>
      <p class="text-[11px] text-slate-400 mt-1">นักเรียนกดปุ่ม ☀️/🌙 สลับเองบนเครื่องตัวเองได้ · รูปแนะนำแนวตั้ง (สร้างด้วย AI จะได้ขนาด 1024×1536) · อย่าลืมกด "บันทึก" ตอนเลือกโหมด</p>
    </div>
    <div class="grid md:grid-cols-2 gap-3">${card('day', 'กลางวัน', '☀️')}${card('night', 'กลางคืน', '🌙')}</div>`;
  }
  async function themeSaveUrl(k, url) {
    S.theme = Object.assign({}, S.theme || {}, { [k + 'Url']: url });
    await saveSettings();
  }
  function bindTheme() {
    ['day', 'night'].forEach(k => {
      const st = msg => { const e = $('th-status-' + k); if (e) e.textContent = msg; };
      const pr = $('th-prompt-' + k);
      if (pr) pr.onchange = () => { S.theme = Object.assign({}, S.theme || {}, { [k + 'Prompt']: pr.value }); };
      const f = $('th-file-' + k);
      if (f) f.onchange = async () => {
        const file = f.files[0]; if (!file) return;
        st('⏳ กำลังอัปโหลด...');
        try {
          const path = `theme/${k}_${Date.now()}.${(file.name.split('.').pop() || 'png').toLowerCase()}`;
          const up = await db().storage.from('items').upload(path, file, { contentType: file.type });
          if (up.error) throw up.error;
          await themeSaveUrl(k, db().storage.from('items').getPublicUrl(path).data.publicUrl);
        } catch (e) { st('❌ ' + e.message); }
      };
      const g = $('th-gen-' + k);
      if (g) g.onclick = async () => {
        const cred = getCred(); if (!cred) return;
        const prompt = (pr && pr.value.trim()) || THEME_PROMPT[k];
        S.theme = Object.assign({}, S.theme || {}, { [k + 'Prompt']: prompt });
        const r = { type: 'scene', id: 'bg_' + k, prompt, versions: [], portrait: true, themeKey: k, status: '' };
        aiBusy = true; st('⏳ กำลังสร้างรูป (ประมาณ 30–60 วินาที)...');
        try { await generateOne(r, cred, st); toast('สร้างพื้นหลังเสร็จแล้ว ✅'); }
        catch (e) { st('❌ ' + e.message); toast(e.message, false); }
        aiBusy = false; render();
      };
      const c = $('th-clear-' + k);
      if (c) c.onclick = async () => { await themeSaveUrl(k, ''); render(); };
    });
  }

  // ---------------- แท็บ: กล่องสุ่ม ----------------
  function itemRarity(it) {
    if (it.rarity && RARITY[it.rarity]) return it.rarity;
    const p = Number(it.price_coins) || 0;
    return p < 1500 ? 'common' : p < 4500 ? 'rare' : p < 13000 ? 'epic' : 'legendary';
  }
  window.sqRarityBadge = function (it) { const k = itemRarity(it || {}), R = RARITY[k]; return `<span class="inline-block text-[10px] font-bold px-1.5 rounded ${R.color}">${k === 'legendary' ? '⭐ ' : ''}${R.th}</span>`; };
  function viewGacha() {
    const G = S.gacha;
    const boxes = G.boxes.map((b, i) => {
      const sum = oddsSum(b);
      return `<div class="bg-white rounded-2xl border p-3">
        <div class="flex gap-2 items-center mb-2">
          <span class="text-2xl">🎁</span>
          <input id="gb-name-${i}" value="${esc(b.name)}" class="flex-1 px-3 py-2 border rounded-xl font-bold">
          <button data-delbox="${i}" class="text-rose-500 px-2 text-sm">ลบ</button>
        </div>
        <label class="text-xs font-bold text-slate-600">ราคา (เหรียญในเกม 🪙)</label>
        <input id="gb-price-${i}" type="number" value="${b.price}" class="w-full px-3 py-2 border rounded-xl font-bold text-amber-600 mb-2">
        <div class="grid grid-cols-4 gap-1.5">
          ${['common', 'rare', 'epic', 'legendary'].map(k => `<label class="text-center"><span class="block text-[10px] font-bold rounded ${RARITY[k].color}">${RARITY[k].th}</span>
            <input id="gb-${k}-${i}" type="number" step="0.1" value="${b.odds[k]}" class="w-full mt-1 px-1 py-1.5 border rounded-lg text-center text-sm font-bold"></label>`).join('')}
        </div>
        <p class="text-[11px] mt-1 ${Math.abs(sum - 100) > 0.01 ? 'text-rose-500 font-bold' : 'text-slate-400'}">รวม ${sum}% ${Math.abs(sum - 100) > 0.01 ? '(ต้องเท่ากับ 100)' : '✓'}</p>
      </div>`;
    }).join('');
    const W = G.weights || {};
    const wOf = it => { const w = Number(W[it.id]); return (W[it.id] == null || W[it.id] === '' || isNaN(w)) ? 1 : Math.max(0, w); };
    const prizes = allItems.filter(i => i.is_active !== false && i.item_type !== 'avatar');
    const sumW = {}; prizes.forEach(it => { const r = itemRarity(it); sumW[r] = (sumW[r] || 0) + wOf(it); });
    const pct = (it, b) => { const r = itemRarity(it), t = sumW[r] || 0; return t > 0 ? (Number(b.odds[r]) || 0) * wOf(it) / t : 0; };
    const pool = prizes.map(it => {
      const r = itemRarity(it);
      return `<tr class="border-t"><td class="p-2 w-12 text-center text-xl">${isUrl(it.image_icon) ? `<img src="${esc(it.image_icon)}" class="w-9 h-9 object-contain inline">` : esc(it.image_icon || '🎁')}</td>
        <td class="p-2 text-sm font-bold">${esc(it.item_name)} <span class="text-[10px] text-slate-400">${esc(it.item_type || '')}</span></td>
        <td class="p-2"><select data-rarity="${it.id}" class="px-2 py-1.5 border rounded-lg text-sm">${Object.keys(RARITY).map(k => `<option value="${k}" ${k === r ? 'selected' : ''}>${RARITY[k].th}</option>`).join('')}</select></td>
        <td class="p-2"><input data-weight="${it.id}" type="number" min="0" step="0.1" value="${wOf(it)}" class="w-16 px-1 py-1.5 border rounded-lg text-center text-sm font-bold"></td>
        ${G.boxes.map(b => { const v = pct(it, b); return `<td class="p-2 text-center text-xs ${v > 0 ? 'font-bold text-slate-700' : 'text-slate-300'}">${v > 0 ? v.toFixed(v < 1 ? 2 : 1) + '%' : '-'}</td>`; }).join('')}</tr>`;
    }).join('');
    const poolHead = `<tr class="bg-slate-50 text-[11px] text-slate-500"><th class="p-2"></th><th class="p-2 text-left">ไอเทม</th><th class="p-2">ระดับ</th><th class="p-2" title="ยิ่งมากยิ่งออกง่าย เทียบกับชิ้นอื่นในระดับเดียวกัน">น้ำหนัก</th>${G.boxes.map(b => `<th class="p-2">${esc(b.name)}<br>(โอกาสจริง)</th>`).join('')}</tr>`;
    return `${chk('g-enabled', 'เปิดกล่องสุ่ม', G.enabled, 'ใช้เหรียญในเกมเท่านั้น เด็กจะเห็นเปอร์เซ็นต์ก่อนกดเปิด')}
      <div class="grid md:grid-cols-3 gap-3 mt-3">${boxes}</div>
      <button id="g-addbox" class="mt-3 px-4 py-2 rounded-xl bg-slate-800 text-white text-sm font-bold">+ เพิ่มกล่อง</button>
      <h3 class="font-bold text-slate-700 mt-6 mb-1">ระดับของไอเทม (ของที่สุ่มได้)</h3>
      <p class="text-xs text-slate-400 mb-2">เปลี่ยนแล้วบันทึกทันที — ถ้ายังไม่ได้ตั้ง ระบบเดาจากราคา</p>
      <div class="bg-white rounded-2xl border overflow-x-auto"><table class="w-full">${pool ? poolHead + pool : '<tr><td class="p-4 text-center text-slate-400 text-sm">ยังไม่มีไอเทม</td></tr>'}</table></div>
      <p class="text-[11px] text-slate-400 mt-1">น้ำหนัก: ใส่ตัวเลขยิ่งมากยิ่งออกง่าย (ค่าเริ่มต้น 1) เช่น มงกุฎ 2 ฟีนิกซ์ 0.5 จะออกมงกุฎมากกว่าฟีนิกซ์ 4 เท่า · ตัวละครไม่อยู่ในกล่องสุ่ม · กดปุ่มบันทึกด้านบนเพื่อใช้จริง</p>`;
  }

  // ---------------- แท็บ: ไอเทมประจำสัปดาห์ ----------------
  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return '';
    const p = x => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function viewWeekly() {
    const W = S.weekly;
    const now = Date.now();
    const live = W.enabled && W.starts_at && W.ends_at && new Date(W.starts_at) <= now && now < new Date(W.ends_at);
    const list = allItems.filter(i => i.is_active !== false).map(it => `
      <label class="flex items-center gap-2 bg-white border rounded-xl p-2">
        <input type="checkbox" data-weekly="${it.id}" ${W.items.includes(it.id) ? 'checked' : ''} class="w-5 h-5 rounded">
        <span class="text-xl w-8 text-center">${isUrl(it.image_icon) ? `<img src="${esc(it.image_icon)}" class="w-8 h-8 object-contain inline">` : esc(it.image_icon || '🎁')}</span>
        <span class="flex-1 text-sm font-bold truncate">${esc(it.item_name)}</span>
        <span class="text-xs text-amber-600 font-bold">🪙${it.price_coins || 0}</span>
      </label>`).join('');
    return `<div class="p-3 rounded-2xl mb-3 text-sm font-bold ${live ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'}">
        ${live ? '🟢 กำลังลดราคาอยู่ตอนนี้' : W.auto ? '🔄 โหมดอัตโนมัติ: ถ้าไม่ได้ตั้งเวลา ระบบจะเลือกไอเทมลดราคาให้เองทุกสัปดาห์' : '⚪ ยังไม่อยู่ในช่วงลดราคา'}</div>
      <div class="grid md:grid-cols-3 gap-3">
        ${chk('w-enabled', 'เปิดไอเทมประจำสัปดาห์', W.enabled)}
        ${chk('w-auto', 'ตั้งค่าอัตโนมัติทุกสัปดาห์', W.auto, 'ใช้เมื่อไม่ได้ตั้งเวลา หรือหมดเวลาแล้ว')}
        ${num('w-discount', 'ส่วนลด (%)', W.discount, 1)}
        <label class="block bg-white rounded-2xl border p-3"><span class="block text-sm font-bold text-slate-700">เริ่ม</span>
          <input id="w-start" type="datetime-local" value="${toLocalInput(W.starts_at)}" class="mt-1 w-full px-3 py-2 border rounded-xl"></label>
        <label class="block bg-white rounded-2xl border p-3"><span class="block text-sm font-bold text-slate-700">สิ้นสุด</span>
          <input id="w-end" type="datetime-local" value="${toLocalInput(W.ends_at)}" class="mt-1 w-full px-3 py-2 border rounded-xl"></label>
        <div class="flex items-center"><button id="w-autoset" class="w-full py-3 rounded-2xl bg-violet-500 text-white font-bold shadow">✨ เซ็ตค่าอัตโนมัติ</button></div>
      </div>
      <h3 class="font-bold text-slate-700 mt-5 mb-2">เลือกไอเทมที่ลดราคา (${W.items.length})</h3>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2">${list || '<p class="text-slate-400 text-sm">ยังไม่มีไอเทม</p>'}</div>`;
  }
  function autoWeekly() {
    readForm();
    const d = new Date(); const day = (d.getDay() + 6) % 7; // จันทร์ = 0
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day, 0, 0, 0);
    const end = new Date(start.getTime() + 7 * 864e5);
    const pool = allItems.filter(i => i.is_active !== false && (Number(i.price_coins) || 0) > 0);
    const picks = pool.sort(() => Math.random() - 0.5).slice(0, 3).map(i => i.id);
    Object.assign(S.weekly, { enabled: true, items: picks, discount: S.weekly.discount || 20, starts_at: start.toISOString(), ends_at: end.toISOString() });
    render();
    toast('เลือก 3 ไอเทม ลดราคาตั้งแต่วันจันทร์นี้ถึงจันทร์หน้า — อย่าลืมกดบันทึก');
  }

  // ---------------- อ่านค่าจากฟอร์มของแท็บที่เปิดอยู่ ----------------
  function readForm() {
    if (!$('sqx-body')) return;
    if (activeTab === 'level' && $('lv-every')) {
      S.level = { tierEvery: Math.max(1, n('lv-every', 5)), maxTier: Math.max(0, n('lv-max', 4)), baseEnergy: Math.max(0, n('lv-energy', 5)),
        energyStep: n('lv-energy-step', 1), xpStep: n('lv-xp', 0.25), diffStep: n('lv-diff', 0.1),
        regenAmount: Math.max(1, n('lv-regen-amt', 2)), regenMinutes: Math.max(1, n('lv-regen-min', 5)) };
    }
    if (activeTab === 'coop' && $('co-max')) {
      S.coop = { enabled: c('co-enabled', true), sharedXp: c('co-shared', true), voice: c('co-voice', false), maxPlayers: Math.min(4, Math.max(2, n('co-max', 4))), roomHours: Math.max(1, n('co-hours', 3)),
        turnUrl: (val('co-turn-url') || '').trim(), turnUser: (val('co-turn-user') || '').trim(), turnPass: (val('co-turn-pass') || '').trim() };
      S.dungeon = { enabled: c('dg-enabled', true), bossHp: n('dg-hp', 300), hpPerPlayer: n('dg-hpp', 0.6), timeLimit: n('dg-time', 180), xpReward: n('dg-xp', 300), coinReward: n('dg-coin', 150), perPlayerBonus: n('dg-bonus', 0.25), bgUrl: (S.dungeon && S.dungeon.bgUrl) || '' };
    }
    if (activeTab === 'gacha' && $('g-enabled')) {
      S.gacha.enabled = c('g-enabled', true);
      S.gacha.boxes = S.gacha.boxes.map((b, i) => ({
        id: b.id, name: val(`gb-name-${i}`) || b.name, price: Math.max(0, n(`gb-price-${i}`, b.price)),
        odds: { common: n(`gb-common-${i}`, 0), rare: n(`gb-rare-${i}`, 0), epic: n(`gb-epic-${i}`, 0), legendary: n(`gb-legendary-${i}`, 0) }
      }));
    }
    if (activeTab === 'theme' && $('th-mode')) S.theme = Object.assign({}, S.theme || {}, { mode: $('th-mode').value });
    if (activeTab === 'weekly' && $('w-enabled')) {
      const s = val('w-start'), e = val('w-end');
      S.weekly = { enabled: c('w-enabled', true), auto: c('w-auto', true), discount: Math.min(90, Math.max(1, n('w-discount', 20))),
        starts_at: s ? new Date(s).toISOString() : '', ends_at: e ? new Date(e).toISOString() : '',
        items: [...document.querySelectorAll('[data-weekly]')].filter(x => x.checked).map(x => x.dataset.weekly) };
    }
    if (activeTab === 'ai' && $('ai-style')) {
      S.ai.style = val('ai-style');
      S.ai.transparent_items = c('ai-transparent', true);
      if ($('ai-model')) S.ai.model = ($('ai-model').value || '').trim() || 'gpt-image-2.5-flare';
    }
  }

  function bindTab() {
    if (activeTab === 'gacha') {
      $('g-addbox').onclick = () => { readForm(); S.gacha.boxes.push({ id: 'box' + Date.now(), name: 'กล่องใหม่', price: 500, odds: { common: 60, rare: 30, epic: 8, legendary: 2 } }); render(); };
      document.querySelectorAll('[data-delbox]').forEach(b => b.onclick = () => { readForm(); S.gacha.boxes.splice(+b.dataset.delbox, 1); render(); });
      document.querySelectorAll('[data-weight]').forEach(inp => inp.onchange = () => { readForm(); S.gacha.weights = S.gacha.weights || {}; S.gacha.weights[inp.dataset.weight] = Math.max(0, parseFloat(inp.value) || 0); render(); });
      document.querySelectorAll('[data-rarity]').forEach(sel => sel.onchange = async () => {
        const it = allItems.find(i => String(i.id) === sel.dataset.rarity); if (it) it.rarity = sel.value;
        const { error } = await db().from('items').update({ rarity: sel.value }).eq('id', sel.dataset.rarity);
        toast(error ? 'บันทึกระดับไม่ได้ — รัน sql/01_upgrade.sql ก่อน' : 'บันทึกระดับแล้ว', !error); if (!error) { readForm(); render(); }
      });
      ['common', 'rare', 'epic', 'legendary'].forEach(k => document.querySelectorAll(`[id^="gb-${k}-"]`).forEach(inp => inp.onchange = () => { readForm(); render(); }));
    }
    if (activeTab === 'weekly') $('w-autoset').onclick = autoWeekly;
    if (activeTab === 'theme') bindTheme();
    if (activeTab === 'level') document.querySelectorAll('#sqx-body input').forEach(i => i.onchange = () => { readForm(); render(); });
    if (activeTab === 'ai') bindAi();
  }

  // =================================================================
  // 🎨 สร้างรูปด้วย AI
  // =================================================================
  async function loadAiRows() {
    const [it, sk, gm] = await Promise.all([
      db().from('items').select('*').order('created_at', { ascending: false }),
      db().from('level_skins').select('*'),
      db().from('games').select('*')
    ]);
    allItems = (it.data || []);
    let versions = [];
    try {
      const v = await db().from('image_versions').select('*').order('created_at', { ascending: false }).limit(2000);
      if (!v.error) versions = v.data || [];
    } catch (e) { /* ยังไม่ได้รัน SQL */ }
    const vmap = {};
    versions.forEach(v => { (vmap[v.target_type + ':' + v.target_id] = vmap[v.target_type + ':' + v.target_id] || []).push(v); });

    const rows = [];
    allItems.forEach(i => rows.push({
      type: 'item', id: String(i.id), name: i.item_name, sub: i.item_type || '', image: i.image_icon,
      prompt: i.image_prompt || `${i.item_name}${i.description ? ' — ' + i.description : ''}`, raw: i
    }));
    (sk.data || []).forEach(s => rows.push({
      type: 'skin', id: `${s.character_class}|${s.level}`, name: `${s.title || 'ตัวละคร'} (Lv.${s.level})`, sub: s.character_class || '',
      image: s.skin_url, prompt: s.image_prompt || `${s.title || 'student hero character'}, ${s.character_class || ''} class, level ${s.level} outfit`, raw: s
    }));
    (gm.data || []).forEach(g => rows.push({
      type: 'game', id: String(g.id), name: g.game_name, sub: g.category || '', image: g.cover_image,
      prompt: `Game cover for "${g.game_name}"${g.description ? ' — ' + g.description : ''}`, raw: g, cover: coverPromptFor(g)
    }));
    rows.push({
      type: 'scene', id: 'dungeon_bg', name: 'ฉากพื้นหลังดันเจี้ยน', sub: 'ใช้ในหน้าดันเจี้ยน', image: (S.dungeon && S.dungeon.bgUrl) || '',
      prompt: 'Top-down view of a cartoon jungle clearing battle arena, bright green palm trees on both sides, dirt path in the middle, empty open space for a dragon boss at the top and four heroes at the bottom, no characters, no text, colorful game background', raw: null
    });
    rows.forEach(r => { r.versions = vmap[r.type + ':' + r.id] || []; r.checked = false; r.status = ''; });
    aiRows = rows;
  }

  const rowCat = r => r.type === 'item' ? (['pet', 'theme', 'avatar'].includes(r.sub) ? r.sub : 'item') : r.type;
  function aiVisible() {
    const q = aiSearch.trim().toLowerCase();
    return aiRows.filter(r => rowCat(r) === aiFilter && (!q || (r.name + ' ' + r.sub).toLowerCase().includes(q)));
  }

  const KNOWN_MODELS = [
    ['gpt-image-2.5-flare', 'gpt-image-2.5-flare — เร็ว คุณภาพดี (แนะนำ)'],
    ['gpt-image-2.5-sunburst', 'gpt-image-2.5-sunburst — แม่นยำที่สุด แพงกว่า'],
    ['gpt-image-2', 'gpt-image-2 — ตัดสีพื้นแทนโปร่งใส (ขอบอาจไม่เนียน)'],
    ['gpt-image-1', 'gpt-image-1 (รุ่นเก่า)'],
    ['dall-e-3', 'dall-e-3 — ไม่รองรับพื้นหลังโปร่งใส/รูปต้นฉบับ']
  ];
  function modelOptions(cur) {
    const seen = new Set(), out = [];
    const add = (id, label, tag) => { if (!id || seen.has(id)) return; seen.add(id); out.push(`<option value="${esc(id)}" ${id === cur ? 'selected' : ''}>${esc(label || id)}${tag || ''}</option>`); };
    KNOWN_MODELS.forEach(([id, l]) => add(id, l, aiModels.length ? (aiModels.includes(id) ? ' ✓ ใช้ได้' : ' ✗ บัญชีนี้ไม่มี') : ''));
    aiModels.forEach(m => add(m, m, ' ✓ ใช้ได้'));
    add(cur, cur);
    return out.join('');
  }

  function viewAi() {
    const A = S.ai;
    const vis = aiVisible();
    const sel = aiRows.filter(r => r.checked).length;
    const counts = { item: 0, pet: 0, theme: 0, avatar: 0, skin: 0, game: 0, scene: 0 }; aiRows.forEach(r => { const k = rowCat(r); counts[k] = (counts[k] || 0) + 1; });
    const card = r => {
      const idx = aiRows.indexOf(r);
      const wide = r.type === 'game' || r.type === 'scene' || rowCat(r) === 'theme';
      const chk = 'background-image:linear-gradient(45deg,#e2e8f0 25%,transparent 25%,transparent 75%,#e2e8f0 75%),linear-gradient(45deg,#e2e8f0 25%,transparent 25%,transparent 75%,#e2e8f0 75%);background-size:12px 12px;background-position:0 0,6px 6px';
      const imgCls = `w-full ${wide ? 'aspect-[4/3] object-cover' : 'aspect-square object-contain'} rounded-lg bg-slate-50 border`;
      const img = isUrl(r.image) ? `<img src="${esc(r.image)}" class="${imgCls}" loading="lazy" style="${chk}">` : `<div class="${wide ? 'aspect-[4/3]' : 'aspect-square'} w-full rounded-lg bg-slate-50 border flex items-center justify-center text-3xl text-slate-300">${esc(r.image || '❔')}</div>`;
      const vers = r.versions.length ? `<select data-ver="${idx}" class="w-full px-1 py-1 border rounded-lg text-[10px]"><option value="">↩ เวอร์ชันเก่า (${r.versions.length})</option>${r.versions.map((v, k) => `<option value="${k}">${new Date(v.created_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</option>`).join('')}</select>` : '';
      const has = r.versions.length || isUrl(r.image);
      const isRef = r.type === 'skin' && r.image && S.ai.skin_refs && S.ai.skin_refs[r.sub] === r.image;
      return `<div class="border rounded-xl p-2 bg-white flex flex-col gap-1.5 ${r.checked ? 'ring-2 ring-sky-400' : ''}">
        <div class="flex items-start gap-1.5"><input type="checkbox" data-chk="${idx}" ${r.checked ? 'checked' : ''} class="w-4 h-4 rounded mt-0.5 shrink-0"><div class="min-w-0"><div class="text-xs font-bold leading-tight line-clamp-2">${esc(r.name)}</div>${r.type === 'skin' ? '' : `<div class="text-[10px] text-slate-400 truncate">${esc(r.sub)}</div>`}${r.type === 'item' ? window.sqRarityBadge(r.raw) + ` <span class="inline-block text-[10px] font-bold px-1.5 rounded ${r.raw.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}">${r.raw.is_active ? '🟢 ขายอยู่' : '⚪ ปิดอยู่'}</span>` : ''}</div></div>
        ${img}
        <textarea data-prompt="${idx}" rows="2" class="w-full px-1.5 py-1 border rounded-lg text-[10px]">${esc(r.prompt)}</textarea>
        ${vers}
        <button data-gen="${idx}" class="py-1.5 rounded-lg text-xs font-bold text-white ${has ? 'bg-violet-500' : 'bg-sky-500'}">${has ? '🔄 สร้างใหม่' : '✨ สร้างด้วย AI'}</button>
        ${r.type === 'skin' && isUrl(r.image) ? `<button data-setref="${idx}" class="py-1 rounded-lg text-[10px] font-bold ${isRef ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${isRef ? '✅ เป็นต้นฉบับสายนี้' : '📌 ใช้เป็นต้นฉบับสาย'}</button>` : ''}
        <div class="text-[10px] ${/❌/.test(r.status) ? 'text-rose-500' : 'text-slate-500'} empty:hidden">${esc(r.status)}</div>
      </div>`;
    };
    const gridCls = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 p-2';
    let rows;
    if (aiFilter === 'skin') {
      const groups = {}; vis.forEach(r => (groups[r.sub || '-'] = groups[r.sub || '-'] || []).push(r));
      rows = Object.keys(groups).map(cls => {
        groups[cls].sort((x, y) => (+x.raw.level || 0) - (+y.raw.level || 0));
        const ref = skinRefFor(groups[cls][0]);
        return `<div class="mb-3"><div class="flex flex-wrap items-center gap-2 px-2 py-1.5 bg-slate-100 rounded-xl">
          <div class="text-sm font-bold">🧑 สาย ${esc(cls)} <span class="text-[11px] font-normal text-slate-500">(${groups[cls].length} เลเวล)</span></div>
          ${ref ? `<img src="${esc(ref)}" class="w-9 h-9 object-contain rounded bg-white border" title="รูปต้นฉบับที่ AI ใช้"><span class="text-[10px] text-slate-500">ต้นฉบับ</span>` : '<span class="text-[10px] text-rose-500">ยังไม่มีรูปต้นฉบับ (ใช้รูปต้นแบบกลางแทน)</span>'}
          <button data-sheet="${esc(cls)}" class="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-violet-500" ${aiBusy ? 'disabled' : ''}>🧩 สร้างทั้งสาย (ภาพเดียว แล้วตัดแบ่ง)</button>
        </div><div class="${gridCls}">${groups[cls].map(card).join('')}</div></div>`;
      }).join('');
    } else {
      rows = `<div class="${gridCls}">${vis.map(card).join('')}</div>`;
    }
    return `<div class="grid md:grid-cols-3 gap-3">
      <div class="md:col-span-2 bg-white rounded-2xl border p-3">
        <label class="text-sm font-bold text-slate-700">สไตล์กลาง (ใช้กับทุกรูป)</label>
        <textarea id="ai-style" rows="3" class="mt-1 w-full px-3 py-2 border rounded-xl text-sm">${esc(A.style)}</textarea>
        <label class="flex items-center gap-2 mt-2 text-sm"><input id="ai-transparent" type="checkbox" ${A.transparent_items ? 'checked' : ''} class="w-5 h-5 rounded"> ไอเทมและตัวละครพื้นหลังโปร่งใส</label>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <label class="text-sm font-bold text-slate-700">โมเดลสร้างรูป</label>
          <select id="ai-model" class="px-3 py-2 border rounded-xl text-sm w-72">${modelOptions(A.model)}</select>
          <button id="ai-getmodels" class="px-3 py-2 rounded-xl text-xs font-bold bg-white border">🔍 ดึงรายชื่อโมเดลที่ใช้ได้</button>
        </div>
        <p class="text-[11px] text-slate-400 mt-1">${aiModels.length ? 'ใช้ได้กับบัญชีนี้: ' + esc(aiModels.join(', ')) : 'เลือกโมเดลจากรายการ ถ้าขึ้นว่าโมเดลไม่มี กดปุ่มดึงรายชื่อเพื่อดูว่าบัญชีนี้ใช้ตัวไหนได้ (ติด ✓)'} · โมเดล dall-e ไม่รองรับพื้นหลังโปร่งใสและรูปต้นแบบ</p>
        <button id="ai-savestyle" class="mt-2 px-4 py-2 rounded-xl bg-slate-800 text-white text-sm font-bold">💾 บันทึกสไตล์</button>
      </div>
      <div class="bg-white rounded-2xl border p-3">
        <label class="text-sm font-bold text-slate-700">รูปต้นแบบ (1 รูป)</label>
        <div class="mt-2 flex items-center gap-3">
          ${A.reference_url ? `<img src="${esc(A.reference_url)}" class="w-20 h-20 object-cover rounded-xl border">` : '<div class="w-20 h-20 rounded-xl border-2 border-dashed flex items-center justify-center text-slate-300 text-2xl">🖼️</div>'}
          <div class="flex-1">
            <input id="ai-ref" type="file" accept="image/*" class="text-xs w-full">
            ${A.reference_url ? '<button id="ai-ref-clear" class="mt-1 text-xs text-rose-500">เอารูปต้นแบบออก</button>' : ''}
            <p class="text-[11px] text-slate-400 mt-1">ระบบจะพยายามทำทุกรูปให้สไตล์ใกล้รูปนี้</p>
          </div>
        </div>
      </div>
    </div>
    <div class="bg-white rounded-2xl border p-3 mt-3">
      <label class="text-sm font-bold text-slate-700">🔑 คีย์ OpenAI (สำหรับสร้างรูป)</label>
      <div class="mt-1 flex flex-wrap items-center gap-2">
        <input id="ai-key" type="password" autocomplete="off" placeholder="วางคีย์ที่ขึ้นต้น sk-... แล้วกดบันทึก" class="flex-1 min-w-[200px] px-3 py-2 border rounded-xl text-sm">
        <button id="ai-key-save" class="px-3 py-2 rounded-xl text-sm font-bold bg-slate-800 text-white">💾 บันทึกคีย์</button>
        <button id="ai-key-status" class="px-3 py-2 rounded-xl text-sm font-bold bg-white border">🔍 ตรวจสถานะ</button>
      </div>
      <p id="ai-key-msg" class="text-[11px] mt-1 text-slate-400">ระบบไม่แสดงคีย์กลับ · เก็บในตารางลับของฐานข้อมูล (ต้องรัน sql/05_openai_key.sql หนึ่งครั้ง) · ถ้าใส่ใน Vercel ไว้แล้ว จะใช้ของ Vercel ก่อน · ช่องว่าง + บันทึก = ลบคีย์</p>
    </div>
    <div class="flex flex-wrap items-center gap-2 mt-4 sticky top-0 bg-slate-50 py-2 z-10">
      ${[['item', '🎒 ไอเทม'], ['pet', '🐾 สัตว์เลี้ยง'], ['theme', '🌄 พื้นหลังร้าน'], ['avatar', '🧙 ตัวละครในร้าน'], ['skin', '🧑 ตัวละคร/สกิน'], ['game', '🎮 ปกเกม'], ['scene', '🐉 ฉากดันเจี้ยน']].map(([k, l]) => `<button data-filter="${k}" class="px-3 py-2 rounded-xl text-sm font-bold ${aiFilter === k ? 'bg-sky-500 text-white' : 'bg-white border text-slate-600'}">${l} (${counts[k]})</button>`).join('')}
      <input id="ai-search" value="${esc(aiSearch)}" placeholder="ค้นหา..." class="px-3 py-2 border rounded-xl text-sm flex-1 min-w-[120px]">
      <button id="ai-all" class="px-3 py-2 rounded-xl text-sm font-bold bg-white border">☑ เลือกทั้งหมด</button>
      <button id="ai-none" class="px-3 py-2 rounded-xl text-sm font-bold bg-white border">☐ ไม่เลือก</button>
      ${['item', 'pet', 'theme', 'avatar'].includes(aiFilter) ? '<button id="ai-on" class="px-3 py-2 rounded-xl text-sm font-bold bg-emerald-500 text-white">🟢 เปิดขายที่ติ๊ก</button><button id="ai-off" class="px-3 py-2 rounded-xl text-sm font-bold bg-white border text-slate-600">⚪ ปิดขายที่ติ๊ก</button>' : ''}
      ${aiFilter === 'avatar' ? '<button id="ai-copyskin" class="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-sky-500">🔁 ใช้รูปสกินเลเวลต่ำสุดเป็นรูปในร้าน</button>' : ''}
      ${aiFilter === 'game' ? '<button id="ai-coversheet" class="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-sky-500">🧩 สร้างรวมภาพเดียว (ติ๊ก 2-4 เกม)</button>' : ''}
      ${(aiFilter === 'item' || aiFilter === 'pet') ? '<button id="ai-itemsheet" class="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-sky-500">🧩 สร้างรวมภาพเดียว (ที่ติ๊ก)</button>' : ''}
      <button id="ai-seed" class="px-3 py-2 rounded-xl text-sm font-bold bg-amber-100 text-amber-800 border border-amber-300">📦 นำเข้าชุดเริ่มต้น</button>
      <button id="ai-run" class="px-4 py-2 rounded-xl text-sm font-bold text-white ${aiBusy ? 'bg-slate-400' : 'bg-gradient-to-r from-sky-500 to-violet-500'}" ${aiBusy ? 'disabled' : ''}>✨ สร้างรูปที่เลือก (${sel})</button>
      ${aiBusy ? '<button id="ai-stop" class="px-4 py-2 rounded-xl text-sm font-bold bg-rose-500 text-white">⏹ หยุด</button>' : ''}
    </div>
    <div class="mt-1">${vis.length ? rows : '<div class="p-6 text-center text-slate-400 text-sm bg-white rounded-2xl border">ไม่มีรายการ</div>'}</div>`;
  }

  function bindAi() {
    document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { readForm(); aiFilter = b.dataset.filter; render(); });
    const s = $('ai-search'); s.oninput = () => { aiSearch = s.value; const pos = s.selectionStart; render(); const s2 = $('ai-search'); s2.focus(); s2.setSelectionRange(pos, pos); };
    $('ai-all').onclick = () => { aiVisible().forEach(r => r.checked = true); render(); };
    $('ai-none').onclick = () => { aiRows.forEach(r => r.checked = false); render(); };
    $('ai-run').onclick = () => runBatch(aiRows.filter(r => r.checked));
    if ($('ai-stop')) $('ai-stop').onclick = () => { aiStop = true; toast('จะหยุดหลังรูปที่กำลังสร้างเสร็จ'); };
    $('ai-savestyle').onclick = saveSettings;
    $('ai-getmodels').onclick = async () => {
      const cred = getCred(); if (!cred) return;
      try {
        const resp = await fetch('/api/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: cred.u, password: cred.p, action: 'models' }) });
        const out = await resp.json().catch(() => ({ error: 'เซิร์ฟเวอร์ไม่ตอบ (' + resp.status + ')' }));
        if (!resp.ok) throw new Error(out.error || 'ดึงไม่ได้');
        readForm(); aiModels = out.models || [];
        if (aiModels.length && !aiModels.includes(S.ai.model)) S.ai.model = aiModels.find(m => /gpt-image-2\.5-flare/.test(m)) || aiModels.find(m => /gpt-image/.test(m)) || aiModels[0];
        toast(aiModels.length ? `พบ ${aiModels.length} โมเดล เลือกใช้ได้เลย` : 'ไม่พบโมเดลรูปภาพในบัญชีนี้', aiModels.length > 0);
        render();
      } catch (e) { toast('❌ ' + e.message, false); }
    };
    $('ai-ref').onchange = uploadReference;
    if ($('ai-ref-clear')) $('ai-ref-clear').onclick = () => { S.ai.reference_url = ''; saveSettings(); };
    document.querySelectorAll('[data-chk]').forEach(x => x.onchange = () => { aiRows[+x.dataset.chk].checked = x.checked; render(); });
    document.querySelectorAll('[data-prompt]').forEach(t => t.onchange = () => savePrompt(aiRows[+t.dataset.prompt], t.value));
    document.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => runBatch([aiRows[+b.dataset.gen]]));
    document.querySelectorAll('[data-setref]').forEach(b => b.onclick = async () => { const r = aiRows[+b.dataset.setref]; readForm(); S.ai.skin_refs = S.ai.skin_refs || {}; S.ai.skin_refs[r.sub] = r.image; await saveSettings(); });
    document.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => generateSheet(b.dataset.sheet));
    if ($('ai-itemsheet')) $('ai-itemsheet').onclick = generateItemSheet;
    if ($('ai-coversheet')) $('ai-coversheet').onclick = generateCoverSheet;
    if ($('ai-copyskin')) $('ai-copyskin').onclick = copySkinToShop;
    if ($('ai-on')) $('ai-on').onclick = () => bulkActive(true);
    if ($('ai-off')) $('ai-off').onclick = () => bulkActive(false);
    if ($('ai-key-save')) $('ai-key-save').onclick = saveOpenAiKey;
    if ($('ai-key-status')) $('ai-key-status').onclick = checkOpenAiKey;
    if ($('ai-seed')) $('ai-seed').onclick = importStarterPack;

    document.querySelectorAll('[data-ver]').forEach(sel => sel.onchange = () => {
      const r = aiRows[+sel.dataset.ver]; const v = r.versions[+sel.value];
      if (v && confirm('ใช้รูปเวอร์ชันนี้แทนรูปปัจจุบัน?')) applyImage(r, v.image_url).then(() => { toast('เปลี่ยนรูปแล้ว'); render(); });
    });
  }

  async function savePrompt(r, text) {
    r.prompt = text;
    try {
      if (r.type === 'item') await db().from('items').update({ image_prompt: text }).eq('id', r.id);
      if (r.type === 'skin') { const [cls, lv] = r.id.split('|'); await db().from('level_skins').update({ image_prompt: text }).eq('character_class', cls).eq('level', lv); }
    } catch (e) { /* ยังไม่มีคอลัมน์ ก็ใช้ในรอบนี้ได้ */ }
  }

  async function uploadReference() {
    const f = $('ai-ref').files[0]; if (!f) return;
    try {
      const name = `ai/reference_${Date.now()}.${(f.name.split('.').pop() || 'png').toLowerCase()}`;
      const { error } = await db().storage.from('items').upload(name, f, { contentType: f.type });
      if (error) throw error;
      S.ai.reference_url = db().storage.from('items').getPublicUrl(name).data.publicUrl;
      await saveSettings();
    } catch (e) { toast('อัปโหลดรูปต้นแบบไม่ได้: ' + e.message, false); }
  }

  // รหัสครูสำหรับเรียก API สร้างรูป (เก็บเฉพาะในแท็บนี้ ปิดแท็บแล้วหาย)
  function getCred() {
    try { const c = JSON.parse(localStorage.getItem('sq_admin_cred') || 'null'); if (c && c.u && c.p) return c; } catch (e) { }
    const u = prompt('ยืนยันตัวตนครูก่อนสร้างรูป\nUsername:'); if (!u) return null;
    const p = prompt('Password:'); if (!p) return null;
    const c = { u: u.trim(), p: p.trim() }; localStorage.setItem('sq_admin_cred', JSON.stringify(c)); return c;
  }

  // ===== พรอมต์ปกเกมแนว "ศึกร้อยละ" (จับคู่ด้วยชื่อไฟล์เกมใน games.game_url) =====
  const COVER_STYLE = 'Kids game cover art, isometric voxel / blocky 3D cartoon world, bright blue sky with clouds, trees, water and a small castle, cute blocky boy and girl heroes with fun poses holding the game symbol, a golden trophy or main symbol floating at the top, a big bold Thai game title in the center with thick outline and shadow, below it a dark rounded banner with three round icon badges with short Thai captions, saturated warm colors, wide 4:3 landscape, child-safe, no violence, no watermark, no extra logos. Thai text must be spelled exactly as given.';
  const COVER_PROMPTS = {
    percent_duel: ['ศึกร้อยละ', 'subtitle "คณิตศาสตร์"; two kids competing on percentages; trophy with a % sign, -30% sale sign, pie chart 50%/25%/25%, calculator, sign "75% ของ 200 = ?"; banner badges: "หาร้อยละ", "เศษส่วน/ทศนิยม", "ส่วนลด"'],
    angle_duel: ['ศึกมุม', 'two kids dueling with a giant protractor; right, acute and obtuse angles glowing on the ground; badges: "มุมฉาก", "มุมแหลม", "มุมป้าน"'],
    protractor_measure_duel: ['ศึกวัดมุม', 'two kids holding protractors measuring the angles of a blocky castle with laser lines showing degrees; badges: "วัดมุม", "องศา", "แข่ง 2 คน"'],
    protractor_read_duel: ['ศึกอ่านโปรแทรกเตอร์', 'a giant floating protractor with a pointer needle, two kids racing to read the angle; badges: "อ่านค่า", "องศา", "แข่ง 2 คน"'],
    mathduel: ['ศึกคณิตรวมมิตร', 'two kids on opposite sides, dice and numbers with plus minus times divide symbols floating in the middle, golden trophy; badges: "บวก ลบ", "คูณ หาร", "แข่ง 2 คน"'],
    'math game': ['ลูกโป่งรวมร้อย', 'colorful balloons with numbers floating in the sky, a kid aiming a pin to pop balloons that add up to 100; badges: "บวกเลข", "รวมให้ได้ 100", "ปักลูกโป่ง"'],
    zomcolor: ['ซอมสี', 'cute friendly green blocky cartoon zombies (not scary), kids in different colored shirts shooting magic bolts, rainbow item crates; badges: "ยิงซอมบี้", "ตอบโจทย์คูณ", "ชวนเพื่อน"'],
    multiply_shooter: ['ยานยิงคูณเลข', 'a blocky spaceship shooting lasers at rocks showing multiplication problems, colorful blocky planets and stars; badges: "ท่องสูตรคูณ", "ยิงให้ถูก", "เก็บคะแนน"'],
    little_bird_math_p5: ['นกน้อยนักคำนวณ', 'a cute blocky little bird flying between pipes and clouds with floating numbers; badges: "บินหลบ", "คิดเลข", "ป.5"'],
    magnet_fractions: ['เบ็ดแม่เหล็ก', 'a kid fishing with a red magnet fishing rod, blocky fish holding fractions 1/2 and 3/4 in a pond; badges: "เศษส่วน", "ตกปลา", "เปรียบเทียบ"'],
    jungle_run: ['วิ่งป่าตะลุยมาตรา', 'a kid running through a lush blocky jungle jumping over logs, giant ruler and weighing scale; badges: "ความยาว", "น้ำหนัก", "วิ่งหลบ"'],
    farm_jump_science: ['กระโดดข้ามท้องนา', 'green and golden blocky rice fields, a kid jumping across paddy ridges, buffalo, hut and sun; badges: "วิทยาศาสตร์", "กระโดดข้ามนา", "ป.6"'],
    heart_defender_game: ['พิทักษ์หัวใจ', 'a big glowing red heart in the center, a kid with a shield protecting it from cute tiny cartoon germs; badges: "ร่างกาย", "ป้องกันหัวใจ", "วิทยาศาสตร์"'],
    pixel_pet_clock: ['สัตว์เลี้ยงพิกเซล', 'cute blocky pets (cat, dog, rabbit) around a big clock; badges: "ดูนาฬิกา", "เลี้ยงสัตว์", "ตั้งเวลา"'],
    tactics: ['ศึกยุทธวิธี', 'a big blocky chess-like battle board with kid knights and a cute small dragon; badges: "วางแผน", "ตาละตัว", "ชวนเพื่อน"'],
    party: ['ดันเจี้ยนมังกร', 'a colorful cave, a big non-scary green blocky dragon, 3-4 kids with swords and shields cooperating, treasure chest; badges: "ตอบเลขโจมตี", "ผ่านด่าน", "เล่น 1-5 คน"'],
    dragon_dungeon: ['ดันเจี้ยนมังกร', 'a colorful cave, a big non-scary green blocky dragon, 3-4 kids with swords and shields cooperating, treasure chest; badges: "ตอบเลขโจมตี", "ผ่านด่าน", "เล่น 1-5 คน"']
  };
  function coverPromptFor(g) {
    const key = String((g && (g.game_url || '')) || '').split(/[?#]/)[0].split('/').pop().replace(/\.html?$/i, '');
    let k2 = key; try { k2 = decodeURIComponent(key); } catch (e) {}
    return COVER_PROMPTS[k2.toLowerCase()] || null;
  }

  // รูปต้นฉบับของสกินสายหนึ่ง: ที่ครูกดเลือกไว้ → รูปเลเวลต่ำสุดของสาย → รูปต้นแบบกลาง
  function skinRefFor(r) {
    const cls = r.sub;
    const pinned = S.ai.skin_refs && S.ai.skin_refs[cls];
    if (pinned) return pinned;
    const mine = aiRows.filter(x => x.type === 'skin' && x.sub === cls && isUrl(x.image)).sort((a, b) => (+a.raw.level || 0) - (+b.raw.level || 0));
    return (mine[0] && mine[0].image) || S.ai.reference_url || '';
  }

  function buildPrompt(r) {
    const A = S.ai;
    if (r.themeKey) return r.prompt;
    const rc = rowCat(r), tr = A.transparent_items ? ', transparent background' : ', simple soft background';
    const kind = rc === 'theme'
      ? 'Wide full-frame landscape game background scene that fills the whole image edge to edge, opaque, no characters, no people, no floating island or isolated object, no text, no watermark'
      : rc === 'pet'
        ? 'A single cute pet, one animal only, full body, front 3/4 view, face and big expressive eyes clearly visible, centered, whole body visible, no scene, no ground, no text, no watermark' + tr
        : rc === 'avatar'
          ? 'A single full-body character, front 3/4 view, centered, no text, no watermark' + tr
          : r.type === 'item'
      ? 'A single game item icon: exactly ONE object, centered, whole object visible, no characters, no people, no hands, no scene, no pedestal, no base, no floating island or diorama, no text, no watermark' + tr
      : r.type === 'skin'
        ? 'A single full-body character, front 3/4 view, centered, no text, no watermark' + (A.transparent_items ? ', transparent background' : ', simple soft background')
        : r.type === 'scene'
          ? 'Wide landscape game background scene, no characters, no text, no watermark'
          : 'Game cover illustration, wide landscape composition, colorful scene with cute characters, large bold game title text';
    if (r.type === 'game' && r.cover) {
      const refc = A.reference_url ? ' Match the art style, proportions, colors and rendering of the reference image exactly, but draw a NEW subject.' : '';
      return `${A.style}${refc}\n${COVER_STYLE}\nTitle text (Thai, spell exactly): "${r.cover[0]}". Scene: ${r.cover[1]}.`;
    }
    if (r.type === 'skin' && skinRefFor(r)) {
      return `${A.style}\nRedraw the SAME character shown in the reference image: identical face, hair, skin tone, body proportions, pose and art style. Only change the outfit, equipment and effects to match this level. ${kind}.\nLevel outfit: ${r.prompt}`;
    }
    const ref = A.reference_url ? ' Match the art style, proportions, colors and rendering of the reference image exactly, but draw a NEW subject.' : '';
    return `${A.style}${ref}\n${kind}.\nSubject: ${r.prompt}`;
  }

  async function b64ToBlob(b64, type) { const res = await fetch(`data:${type};base64,${b64}`); return await res.blob(); }
  // ตัดพื้นสีม่วงชมพู (#FF00FF) ให้โปร่งใส (ใช้กับโมเดลที่ไม่รองรับพื้นโปร่งใส)
  async function removeChroma(blob) {
    const im = await loadImg(blob); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, cv.width, cv.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const dist = Math.sqrt((255 - r) ** 2 + g * g + (255 - b) ** 2); // ห่างจากม่วงชมพูล้วนแค่ไหน
      if (dist < 90) px[i + 3] = 0;
      else if (dist < 150) { px[i + 3] = Math.round(255 * (dist - 90) / 60); // ขอบนุ่ม + ลดสีม่วงที่ติดขอบ
        const m = (r + b) / 2; if (g < m) { px[i] = Math.min(r, g + (m - g) * 0.2); px[i + 2] = Math.min(b, g + (m - g) * 0.2); } }
    }
    cx.putImageData(d, 0, 0);
    return await new Promise(ok => cv.toBlob(ok, 'image/png'));
  }

  async function applyImage(r, url) {
    let q;
    if (r.type === 'item') q = db().from('items').update({ image_icon: url }).eq('id', r.id);
    else if (r.themeKey) { await themeSaveUrl(r.themeKey, url); r.image = url; return; }
    else if (r.type === 'scene') { S.dungeon = Object.assign({}, S.dungeon, { bgUrl: url }); await saveSettings(); r.image = url; return; }
    else if (r.type === 'game') q = db().from('games').update({ cover_image: url }).eq('id', r.id);
    else { const [cls, lv] = r.id.split('|'); q = db().from('level_skins').update({ skin_url: url }).eq('character_class', cls).eq('level', lv); }
    const { error } = await q; if (error) throw error;
    r.image = url;
  }

  async function generateOne(r, cred, onStatus) {
    r.status = '⏳ กำลังสร้าง...'; if (!r.themeKey) render();
    const wide = r.type === 'game' || r.type === 'scene';
    const transparent = !wide && S.ai.transparent_items;
    const resp = await fetch('/api/generate-image', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: cred.u, password: cred.p, prompt: buildPrompt(r), referenceUrl: (r.type === 'skin' ? skinRefFor(r) : S.ai.reference_url) || '', model: S.ai.model || 'gpt-image-2.5-flare', transparent, size: r.portrait ? '1024x1536' : (wide ? '1536x1024' : '1024x1024') })
    });
    const out = await resp.json().catch(() => ({ error: 'เซิร์ฟเวอร์ไม่ตอบ (' + resp.status + ')' }));
    if (resp.status === 401) localStorage.removeItem('sq_admin_cred');
    if (!resp.ok) throw new Error(out.error || 'สร้างไม่สำเร็จ');
    const type = out.format === 'png' ? 'image/png' : 'image/webp';
    let blob = await b64ToBlob(out.b64, type);
    if (out.chroma) blob = await removeChroma(blob);
    const path = `ai/${r.type}_${r.id.replace(/[^\w-]/g, '_')}_${Date.now()}.${out.format}`;
    const up = await db().storage.from('items').upload(path, blob, { contentType: type });
    if (up.error) throw up.error;
    const url = db().storage.from('items').getPublicUrl(path).data.publicUrl;
    await applyImage(r, url);
    try {
      const { data } = await db().from('image_versions').insert([{ target_type: r.type, target_id: r.id, image_url: url, prompt: r.prompt }]).select().single();
      if (data) r.versions.unshift(data);
    } catch (e) { /* ยังไม่ได้รัน SQL: ไม่มีประวัติ แต่รูปใช้ได้แล้ว */ }
    r.status = '✅ เสร็จ';
  }

  // ---- คีย์ OpenAI: บันทึก/ตรวจสถานะ (ไม่แสดงตัวคีย์กลับ) ----
  function keyMsg(t, bad) { const m = $('ai-key-msg'); if (m) { m.textContent = t; m.className = 'text-[11px] mt-1 ' + (bad ? 'text-rose-500 font-bold' : 'text-emerald-600 font-bold'); } }
  async function saveOpenAiKey() {
    const cred = getCred(); if (!cred) return;
    const k = ($('ai-key').value || '').trim();
    if (k && !/^sk-/.test(k) && !confirm('คีย์นี้ไม่ได้ขึ้นต้นด้วย sk- ต้องการบันทึกต่อไหม?')) return;
    if (!k && !confirm('ช่องว่างจะเป็นการลบคีย์ที่เก็บในฐานข้อมูล ต้องการลบไหม?')) return;
    try {
      const { data, error } = await db().rpc('sq_set_openai_key', { p_user: cred.u, p_pass: cred.p, p_key: k });
      if (error) throw error;
      if (data !== true) { localStorage.removeItem('sq_admin_cred'); throw new Error('รหัสครูไม่ถูกต้อง'); }
      $('ai-key').value = '';
      keyMsg(k ? '✅ บันทึกคีย์แล้ว กด "ตรวจสถานะ" เพื่อยืนยัน' : '✅ ลบคีย์แล้ว');
    } catch (e) {
      keyMsg('❌ ' + (/function|schema cache|does not exist/i.test(e.message || '') ? 'ยังไม่ได้รัน sql/05_openai_key.sql ใน Supabase' : e.message), true);
    }
  }
  async function checkOpenAiKey() {
    const cred = getCred(); if (!cred) return;
    try {
      const resp = await fetch('/api/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: cred.u, password: cred.p, action: 'keystatus' }) });
      const out = await resp.json().catch(() => ({ error: 'เซิร์ฟเวอร์ไม่ตอบ (' + resp.status + ')' }));
      if (resp.status === 401) localStorage.removeItem('sq_admin_cred');
      if (!resp.ok) throw new Error(out.error || 'ตรวจไม่ได้');
      if (out.env) keyMsg('✅ มีคีย์ใน Vercel แล้ว พร้อมสร้างรูป');
      else if (out.db) keyMsg('✅ มีคีย์ในฐานข้อมูลแล้ว พร้อมสร้างรูป');
      else keyMsg('❌ ยังไม่มีคีย์ — วางคีย์ในช่องด้านบนแล้วกดบันทึก', true);
    } catch (e) { keyMsg('❌ ' + e.message, true); }
  }

  // ---- นำเข้าชุดตัวละคร/ไอเทม/สัตว์เลี้ยง/พื้นหลัง/กล่องสุ่มเริ่มต้น (เพิ่มอย่างเดียว ไม่แก้ของเดิม) ----
  async function insertWithFallback(table, rows, dropOrder) {
    let cur = rows.map(r => Object.assign({}, r));
    for (let i = 0; i <= dropOrder.length; i++) {
      const { error } = await db().from(table).insert(cur);
      if (!error) return null;
      if (i === dropOrder.length) return error;
      cur = cur.map(r => { const c = Object.assign({}, r); dropOrder[i].forEach(k => delete c[k]); return c; });
    }
  }
  async function importStarterPack() {
    if (aiBusy) return;
    const P = window.SQ_SEED; if (!P) { toast('ไม่พบไฟล์ seed-data.js', false); return; }
    if (!confirm(`นำเข้าชุดเริ่มต้น:\n• ตัวละครสายใหม่ ${P.items.filter(i => i.item_type === 'avatar').length} สาย + สกิน/ฉายา ${P.skins.length} แถว\n• ไอเทม สัตว์เลี้ยง พื้นหลัง ${P.items.filter(i => i.item_type !== 'avatar').length} ชิ้น\n\nระบบจะ "เพิ่มอย่างเดียว" ข้ามรายการที่มีอยู่แล้ว ของใหม่จะ "ปิดอยู่" ก่อน ฐานข้อมูลนี้ใช้ร่วมกับเว็บจริง ต้องการทำต่อไหม?`)) return;
    try {
      const [ex, sk] = await Promise.all([db().from('items').select('item_name'), db().from('level_skins').select('character_class, level')]);
      if (ex.error) throw ex.error; if (sk.error) throw sk.error;
      const haveItems = new Set((ex.data || []).map(x => x.item_name));
      const haveSkins = new Set((sk.data || []).map(x => x.character_class + '|' + x.level));
      const newItems = P.items.filter(i => !haveItems.has(i.item_name)).map(i => Object.assign({ is_active: false, price_diamonds: 0 }, i));
      const newSkins = P.skins.filter(k => !haveSkins.has(k.character_class + '|' + k.level)).map(k => Object.assign({ skin_url: '' }, k));
      let e1 = null, e2 = null;
      if (newItems.length) e1 = await insertWithFallback('items', newItems, [['rarity'], ['image_prompt']]);
      if (e1) throw new Error('เพิ่มไอเทมไม่ได้: ' + e1.message);
      if (newSkins.length) e2 = await insertWithFallback('level_skins', newSkins, [['image_prompt'], ['skin_url']]);
      if (e2) throw new Error('เพิ่มสกินไม่ได้: ' + e2.message);
      let boxMsg = '';
      if (confirm('ให้ตั้งกล่องสุ่มเป็น 4 กล่องใหม่ด้วยไหม? (กล่องธรรมดา / หายาก / มหากาพย์ / ตำนาน)\nกด ยกเลิก = ไม่แตะกล่องสุ่มเดิม')) {
        readForm(); S.gacha.boxes = clone(P.boxes); await saveSettings(); boxMsg = ' · ตั้งกล่องสุ่มใหม่แล้ว';
      }
      await loadAiRows(); render();
      toast(`นำเข้าแล้ว: ไอเทมใหม่ ${newItems.length} · สกินใหม่ ${newSkins.length}${boxMsg} — ของใหม่ปิดอยู่ ไปกดสร้างรูป แล้วเปิดในร้านค้า`);
    } catch (e) { toast('❌ ' + e.message, false); }
  }

  // ---- สร้างทั้งสายเป็นภาพเดียว แล้วตัดแบ่งใส่แต่ละเลเวล ----
  function loadImg(blob) { return new Promise((ok, no) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = no; im.src = u; }); }
  function runsOf(arr, minGap, minLen) {
    const out = []; let st = -1, last = -1;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i]) { if (st < 0) st = i; last = i; }
      else if (st >= 0 && i - last > minGap) { if (last - st + 1 >= minLen) out.push([st, last]); st = -1; }
    }
    if (st >= 0 && last - st + 1 >= minLen) out.push([st, last]);
    return out;
  }
  // ตัดตามชิ้นส่วนที่เชื่อมกัน (connected components): ตัวละคร = ก้อนใหญ่ N ก้อน, เศษปีก/เปลวไฟ/ประกายเล็กๆ ไปอยู่กับก้อนที่ใกล้สุด
  // ทำให้เอฟเฟกต์ของตัวข้างเคียงไม่ติดเข้ามาในรูป ถ้าก้อนใหญ่ไม่ครบ N (ตัวชนกัน) คืน null เพื่อใช้วิธีตัดตามช่อง
  function splitByComponents(px, W, H, rowCounts) {
    const N = rowCounts.reduce((a, b) => a + b, 0), R = rowCounts.length;
    const lab = new Int32Array(W * H), comps = []; // comps: {n, minX,maxX,minY,maxY, sx, sy}
    const stack = new Int32Array(W * H);
    for (let y0 = 0; y0 < H; y0++) for (let x0 = 0; x0 < W; x0++) {
      const i0 = y0 * W + x0;
      if (lab[i0] || px[i0 * 4 + 3] <= 24) continue;
      const id = comps.length + 1, c = { id, n: 0, minX: x0, maxX: x0, minY: y0, maxY: y0, sx: 0, sy: 0 };
      let sp = 0; stack[sp++] = i0; lab[i0] = id;
      while (sp) {
        const i = stack[--sp], x = i % W, y = (i - x) / W;
        c.n++; c.sx += x; c.sy += y;
        if (x < c.minX) c.minX = x; if (x > c.maxX) c.maxX = x; if (y < c.minY) c.minY = y; if (y > c.maxY) c.maxY = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx; if (!lab[j] && px[j * 4 + 3] > 24) { lab[j] = id; stack[sp++] = j; }
        }
      }
      comps.push(c);
    }
    if (comps.length < N) return null;
    const sorted = comps.slice().sort((a, b) => b.n - a.n);
    const bodies = sorted.slice(0, N), minBody = bodies[N - 1].n;
    // ก้อนที่ N กับ N+1 ต้องต่างกันชัด (ตัวละครจริง ไม่ใช่เศษ) ไม่งั้นแยกไม่ออก
    if (minBody < W * H * 0.004) return null;
    if (sorted[N] && sorted[N].n > minBody * 0.35) return null;
    const owner = new Int32Array(comps.length + 1);
    bodies.forEach((b, k) => owner[b.id] = k + 1);
    const cen = c => [c.sx / c.n, c.sy / c.n];
    for (const c of comps) {
      if (owner[c.id]) continue;
      let best = 0, bd = Infinity;
      bodies.forEach((b, k) => { // ระยะระหว่างกรอบสี่เหลี่ยมของเศษ กับของตัวละคร
        const dx = Math.max(b.minX - c.maxX, c.minX - b.maxX, 0), dy = Math.max(b.minY - c.maxY, c.minY - b.maxY, 0);
        const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k + 1; }
      });
      owner[c.id] = best;
    }
    // เรียงตัวละครเป็นแถวๆ ตามตำแหน่ง
    const order = bodies.map((b, k) => ({ k: k + 1, cx: cen(b)[0], cy: cen(b)[1] })).sort((a, b) => a.cy - b.cy);
    const seq = []; let p = 0;
    for (let r = 0; r < R; r++) { seq.push(...order.slice(p, p + rowCounts[r]).sort((a, b) => a.cx - b.cx).map(o => o.k)); p += rowCounts[r]; }
    return { lab, owner, seq };
  }

  // ตัดภาพตามจำนวนแถว/จำนวนตัวในแต่ละแถว (rowCounts เช่น [5,5]) ตามตำแหน่งตัวละครจริง (ถ้าแยกไม่ได้ จะตัดเท่าๆ กัน)
  async function cropSheet(blob, rowCounts) {
    const R = rowCounts.length;
    const im = await loadImg(blob); const W = im.width, H = im.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    const px = cx.getImageData(0, 0, W, H).data;
    const solid = (x, y) => px[(y * W + x) * 4 + 3] > 24;
    const cc = splitByComponents(px, W, H, rowCounts);
    if (cc) {
      const S2 = 512, pad = 24, outs = [];
      for (const k of cc.seq) {
        let minX = W, maxX = 0, minY = H, maxY = 0;
        for (let i = 0; i < W * H; i++) { const l = cc.lab[i]; if (l && cc.owner[l] === k) { const x = i % W, y = (i - x) / W; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } }
        const w = maxX - minX + 1, h = maxY - minY + 1;
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        const tx = tmp.getContext('2d'), id = tx.createImageData(w, h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (minY + y) * W + (minX + x), l = cc.lab[i]; if (l && cc.owner[l] === k) { const o = (y * w + x) * 4; id.data[o] = px[i * 4]; id.data[o + 1] = px[i * 4 + 1]; id.data[o + 2] = px[i * 4 + 2]; id.data[o + 3] = px[i * 4 + 3]; } }
        tx.putImageData(id, 0, 0);
        const sc = Math.min((S2 - pad * 2) / w, (S2 - pad * 2) / h);
        const o = document.createElement('canvas'); o.width = S2; o.height = S2;
        const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high';
        ox.drawImage(tmp, 0, 0, w, h, (S2 - w * sc) / 2, S2 - pad - h * sc, w * sc, h * sc);
        outs.push(await new Promise(ok => o.toBlob(ok, 'image/png')));
      }
      return outs;
    }
    const rowHas = new Array(H).fill(false);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) if (solid(x, y)) { rowHas[y] = true; break; }
    let bands = runsOf(rowHas, 6, Math.round(H * 0.05));
    if (bands.length !== R) bands = Array.from({ length: R }, (_, i) => [Math.round(i * H / R), Math.round((i + 1) * H / R) - 1]);
    const cells = [];
    bands.forEach(([y0, y1], bi) => {
      const C = rowCounts[bi];
      const colHas = new Array(W).fill(false);
      for (let x = 0; x < W; x++) for (let y = y0; y <= y1; y += 2) if (solid(x, y)) { colHas[x] = true; break; }
      let cols = runsOf(colHas, 6, Math.round(W * 0.03));
      if (cols.length !== C) cols = Array.from({ length: C }, (_, i) => [Math.round(i * W / C), Math.round((i + 1) * W / C) - 1]);
      for (const [x0, x1] of cols) cells.push([x0, y0, x1, y1]);
    });
    const outs = [];
    for (const [x0, y0, x1, y1] of cells) {
      let minX = x1, maxX = x0, minY = y1, maxY = y0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (solid(x, y)) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      if (maxX < minX) { outs.push(null); continue; }
      const w = maxX - minX + 1, h = maxY - minY + 1, S2 = 512, pad = 24, sc = Math.min((S2 - pad * 2) / w, (S2 - pad * 2) / h);
      const o = document.createElement('canvas'); o.width = S2; o.height = S2;
      const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high';
      ox.drawImage(cv, minX, minY, w, h, (S2 - w * sc) / 2, S2 - pad - h * sc, w * sc, h * sc);
      outs.push(await new Promise(ok => o.toBlob(ok, 'image/png')));
    }
    return outs;
  }

  function splitRows(n, R) { const out = []; let left = n; for (let i = 0; i < R; i++) { const c = Math.ceil(left / (R - i)); out.push(c); left -= c; } return out; }

  // แกนกลาง: สร้างภาพเดียวที่มีหลายชิ้น → ตัดแบ่ง → ใส่ให้แต่ละรายการ
  async function sheetCore(list, ref, makePrompt, opts) {
    opts = opts || {};
    const cred = getCred(); if (!cred) return;
    const n = list.length, rowCounts = splitRows(n, n > 5 ? (n > 10 ? 3 : 2) : 1);
    const prompt = makePrompt(rowCounts);
    aiBusy = true; list.forEach(r => r.status = '⏳ รอภาพรวม...'); render();
    try {
      const resp = await fetch('/api/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: cred.u, password: cred.p, prompt, referenceUrl: ref || '', model: S.ai.model || 'gpt-image-2.5-flare', transparent: !opts.grid, size: '1536x1024' }) });
      const out = await resp.json().catch(() => ({ error: 'เซิร์ฟเวอร์ไม่ตอบ (' + resp.status + ')' }));
      if (resp.status === 401) localStorage.removeItem('sq_admin_cred');
      if (!resp.ok) throw new Error(out.error || 'สร้างไม่สำเร็จ');
      let sheet = await b64ToBlob(out.b64, out.format === 'png' ? 'image/png' : 'image/webp');
      if (out.chroma && !opts.grid) sheet = await removeChroma(sheet);
      const pieces = opts.grid ? await gridCrop(sheet, 2, 2) : await cropSheet(sheet, rowCounts);
      let okN = 0;
      for (let i = 0; i < list.length; i++) {
        const r = list[i], blob = pieces[i];
        if (!blob) { r.status = '❌ ตัดไม่ได้ (ช่องนี้ว่าง)'; continue; }
        const path = `ai/${r.type}_${r.id.replace(/[^\w-]/g, '_')}_${Date.now()}.png`;
        const up = await db().storage.from('items').upload(path, blob, { contentType: 'image/png' });
        if (up.error) { r.status = '❌ ' + up.error.message; continue; }
        const url = db().storage.from('items').getPublicUrl(path).data.publicUrl;
        await applyImage(r, url);
        try { const { data } = await db().from('image_versions').insert([{ target_type: r.type, target_id: r.id, image_url: url, prompt: r.prompt }]).select().single(); if (data) r.versions.unshift(data); } catch (e) { }
        r.status = '✅ เสร็จ'; okN++;
      }
      toast(`ตัดใส่แล้ว ${okN}/${list.length} รูป`, okN === list.length);
    } catch (e) { list.forEach(r => r.status = '❌ ' + e.message); toast('❌ ' + e.message, false); }
    aiBusy = false; render();
  }
  // ตัดภาพตารางเท่าๆ กัน (ใช้กับปกเกมที่เป็นภาพเต็มช่อง ไม่โปร่งใส) ตัดขอบเข้า 2% กันเส้นกั้น
  async function gridCrop(blob, cols, rows) {
    const im = await loadImg(blob), cw = im.width / cols, ch = im.height / rows, mx = Math.round(cw * 0.02), my = Math.round(ch * 0.02), out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cv = document.createElement('canvas'), w = Math.round(cw) - mx * 2, h = Math.round(ch) - my * 2; cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(im, Math.round(c * cw) + mx, Math.round(r * ch) + my, w, h, 0, 0, w, h);
      out.push(await new Promise(ok => cv.toBlob(ok, 'image/png')));
    }
    return out;
  }
  const rowsText = rc => rc.length === 1 ? `one row of ${rc[0]}` : `${rc.length} rows with ${rc.join(', ')} figures (rows centered)`;

  async function generateSheet(cls) {
    if (aiBusy) return;
    readForm();
    const list = aiRows.filter(r => r.type === 'skin' && r.sub === cls).sort((a, b) => (+a.raw.level || 0) - (+b.raw.level || 0));
    if (!list.length) return;
    const ref = skinRefFor(list[0]);
    if (!ref && !confirm('สายนี้ยังไม่มีรูปต้นฉบับ AI จะวาดตัวละครใหม่เอง และแต่ละเลเวลอาจไม่เหมือนกัน ต้องการทำต่อไหม?')) return;
    if (!confirm(`สร้างภาพเดียว ${list.length} เลเวลของสาย "${cls}" แล้วตัดใส่ทุกเลเวล (คิดค่าใช้จ่าย 1 รูป) รูปเดิมจะอยู่ในเวอร์ชันเก่าให้ย้อนกลับได้ ต้องการเริ่มไหม?`)) return;
    const order = list.map((r, i) => `#${i + 1} Lv.${r.raw.level}: ${r.prompt}`).join('; ');
    const refTxt = ref ? 'Use the reference image as the base: every figure must be the SAME character (identical face, hair, skin tone, body proportions, art style); only the outfit, armor, weapons and magic effects change, getting more impressive with each level. ' : '';
    await sheetCore(list, ref, rc => `${S.ai.style}\n${refTxt}A character sprite sheet: ${list.length} full-body figures of the same character in ${rowsText(rc)}, ordered left to right then top to bottom. Every figure is the same size, front 3/4 view, fully visible, separated from the others by a very wide empty gap (at least one third of a figure's width); keep wings, auras, flames and magic effects close to the body so they never reach neighbouring figures, none touching or overlapping. Transparent background, no text, no numbers, no labels, no frames, no ground shadows. Figures in order: ${order}.`);
  }

  // เปิด/ปิดขายไอเทมที่ติ๊ก (ตัวละคร/สัตว์เลี้ยง/ไอเทม/พื้นหลังร้าน)
  async function bulkActive(on) {
    if (aiBusy) return;
    const list = aiRows.filter(r => r.type === 'item' && r.checked && r.raw && !!r.raw.is_active !== on);
    if (!list.length) { toast(aiRows.some(r => r.type === 'item' && r.checked) ? 'ที่ติ๊กไว้เป็นสถานะนี้อยู่แล้ว' : 'ยังไม่ได้ติ๊กรายการ', false); return; }
    const noImg = list.filter(r => !isUrl(r.image));
    if (!confirm(`${on ? 'เปิดขาย' : 'ปิดขาย'} ${list.length} รายการ (มีผลกับนักเรียนทันที)\n${list.map(r => r.name).join(', ')}${on && noImg.length ? `\n\n⚠️ ${noImg.length} รายการยังไม่มีรูป (จะโชว์เป็นอีโมจิ): ${noImg.map(r => r.name).join(', ')}` : ''}\n\nต้องการทำต่อไหม?`)) return;
    const { error } = await db().from('items').update({ is_active: on }).in('id', list.map(r => r.id));
    if (error) { toast('❌ ' + error.message, false); return; }
    list.forEach(r => { r.raw.is_active = on; r.checked = false; });
    render(); toast(`${on ? 'เปิดขาย' : 'ปิดขาย'}แล้ว ${list.length} รายการ`, true);
  }

  // คัดลอกรูปสกินเลเวลต่ำสุดของแต่ละคลาส มาเป็นรูปตัวละครในร้าน (ไม่เสียค่าสร้างรูป)
  async function copySkinToShop() {
    if (aiBusy) return;
    const pairs = [];
    aiRows.filter(r => r.type === 'item' && rowCat(r) === 'avatar').forEach(r => {
      const sk = aiRows.filter(x => x.type === 'skin' && x.sub === r.name && isUrl(x.image)).sort((a, b) => (+a.raw.level || 0) - (+b.raw.level || 0))[0];
      if (sk) pairs.push([r, sk]);
    });
    if (!pairs.length) { toast('ยังไม่มีรูปสกินของตัวละครในร้านเลย สร้างสกินก่อน', false); return; }
    if (!confirm(`ใช้รูปสกินเลเวลต่ำสุดเป็นรูปในร้านให้ ${pairs.length} ตัวละคร (${pairs.map(p => p[0].name).join(', ')}) รูปเดิมในร้านจะถูกแทนที่ ต้องการทำต่อไหม?`)) return;
    let ok = 0;
    for (const [r, sk] of pairs) {
      try { await applyImage(r, sk.image); r.status = '✅ ใช้รูปสกินแล้ว'; ok++; } catch (e) { r.status = '❌ ' + e.message; }
    }
    render(); toast(`ใช้รูปสกินเป็นรูปในร้านแล้ว ${ok}/${pairs.length} ตัว`, ok === pairs.length);
  }

  // สร้างปกเกมรวมภาพเดียว (2-4 เกม ตาราง 2x2)
  async function generateCoverSheet() {
    if (aiBusy) return;
    readForm();
    const list = aiRows.filter(r => r.type === 'game' && r.checked && r.cover);
    if (list.length < 2) { toast('ติ๊กเลือกปกเกมอย่างน้อย 2 เกม', false); return; }
    if (list.length > 4) { toast('เลือกได้ครั้งละไม่เกิน 4 เกม', false); return; }
    if (!confirm(`สร้างภาพเดียวรวมปก ${list.length} เกม แล้วตัดใส่แต่ละเกม (คิดค่าใช้จ่าย 1 รูป) ชื่อภาษาไทยอาจสะกดเพี้ยนกว่าสร้างทีละใบ รูปเดิมจะอยู่ในเวอร์ชันเก่า ต้องการเริ่มไหม?`)) return;
    const ref = S.ai.reference_url || '';
    const pos = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
    const order = list.map((r, i) => `Panel ${pos[i]}: title text (Thai, spell exactly) "${r.cover[0]}". Scene: ${r.cover[1]}.`).join(' ');
    const refTxt = ref ? 'Match the art style, proportions, colors and rendering of the reference image exactly, but draw NEW subjects. ' : '';
    await sheetCore(list, ref, () => `${S.ai.style}\n${refTxt}${COVER_STYLE}\nOne image divided into a 2x2 grid of 4 equal rectangular panels (2 columns, 2 rows), each panel is a separate complete full-bleed game cover with its own title, separated by a thin straight white line, nothing crossing between panels. ${order}${list.length < 4 ? ' Leave any unused panel plain solid white.' : ''}`, { grid: true });
  }

  // สร้างรวมภาพเดียวสำหรับไอเทม/สัตว์เลี้ยงที่ติ๊กเลือก (2-12 ชิ้น)
  async function generateItemSheet() {
    if (aiBusy) return;
    readForm();
    const list = aiRows.filter(r => r.type === 'item' && r.checked && ['item', 'pet'].includes(rowCat(r)));
    if (list.length < 2) { toast('ติ๊กเลือกไอเทมอย่างน้อย 2 ชิ้น', false); return; }
    if (list.length > 12) { toast('เลือกได้ครั้งละไม่เกิน 12 ชิ้น', false); return; }
    if (!confirm(`สร้างภาพเดียวรวม ${list.length} ชิ้น แล้วตัดใส่แต่ละชิ้น (คิดค่าใช้จ่าย 1 รูป) รูปเดิมจะอยู่ในเวอร์ชันเก่า ต้องการเริ่มไหม?`)) return;
    const ref = S.ai.reference_url || '';
    const order = list.map((r, i) => `#${i + 1} ${r.name}: ${r.prompt}`).join('; ');
    const refTxt = ref ? 'Match the art style, proportions, colors and rendering of the reference image exactly, but draw NEW subjects. ' : '';
    await sheetCore(list, ref, rc => `${S.ai.style}\n${refTxt}A game item sprite sheet: ${list.length} different game icons (items or pets), each a single centered object or creature, in ${rowsText(rc)}, ordered left to right then top to bottom. All icons the same size and same art style, fully visible, clearly separated with empty space between them, none touching or overlapping. Transparent background, no text, no numbers, no labels, no frames, no ground shadows. Icons in order: ${order}.`);
  }

  async function runBatch(list) {
    if (aiBusy) return;
    readForm();
    if (!list.length) { toast('ยังไม่ได้เลือกรายการ', false); return; }
    if (list.length > 1 && !confirm(`สร้างรูป ${list.length} รูป (คิดค่าใช้จ่ายตามจำนวนรูป) ต้องการเริ่มไหม?`)) return;
    const cred = getCred(); if (!cred) return;
    aiBusy = true; aiStop = false; render();
    let ok = 0, fail = 0;
    for (const r of list) {
      if (aiStop) { r.status = '⏹ หยุดแล้ว'; continue; }
      try { await generateOne(r, cred); ok++; r.checked = false; }
      catch (e) { r.status = '❌ ' + e.message; fail++; if (/รหัสครู/.test(e.message)) { aiStop = true; } }
      render();
    }
    aiBusy = false; render();
    toast(`สร้างเสร็จ ${ok} รูป${fail ? ` · ไม่สำเร็จ ${fail}` : ''}`, fail === 0);
  }

  // ---------------------------------------------------------------
  // ปุ่มเข้าในหน้าแอดมิน
  // ---------------------------------------------------------------
  function addButtons() {
    const grid = document.querySelector('#admin-dashboard section .grid.grid-cols-2');
    if (!grid || $('sqx-btn-settings')) return;
    const mk = (id, icon, title, sub, color, tab) => {
      const b = document.createElement('button');
      b.id = id;
      b.className = 'bg-white rounded-xl p-3 flex items-center gap-2.5 shadow-sm border-2 border-violet-200 hover:border-violet-400 transition-colors text-left';
      b.innerHTML = `<div class="w-8 h-8 rounded-full ${color} flex items-center justify-center shrink-0 text-lg">${icon}</div><div><p class="text-xs font-bold text-slate-700 leading-tight">${title}</p><p class="text-[9px] text-slate-400">${sub}</p></div>`;
      b.onclick = () => openPanel(tab);
      grid.prepend(b);
    };
    mk('sqx-btn-ai', '🎨', 'สร้างรูปด้วย AI', 'ไอเทม ตัวละคร ปกเกม', 'bg-violet-50', 'ai');
    mk('sqx-btn-settings', '⚙️', 'ศูนย์ตั้งค่าระบบ', 'เลเวล กล่องสุ่ม ดันเจี้ยน', 'bg-sky-50', 'level');
  }

  window.openSystemSettings = openPanel;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons); else addButtons();
})();
