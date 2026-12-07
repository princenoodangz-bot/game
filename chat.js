// chat.js — แชทหน้าแดชบอร์ด: ห้องรวม + คุยส่วนตัว + รายชื่อคนออนไลน์
// ส่งสดผ่าน Supabase Realtime (broadcast/presence) และเก็บย้อนหลัง 1 ชั่วโมงในตาราง chat_messages
(function () {
  'use strict';
  const HOUR = 3600e3, MAXLEN = 200;
  const BAD = ['ควย', 'เหี้ย', 'สัส', 'สัด', 'เย็ด', 'แม่ง', 'มึง', 'กู', 'ไอ้สัตว์', 'ดอกทอง', 'หี', 'fuck', 'shit'];
  let ch = null, me = null, online = {}, msgs = [], view = 'all', unread = {}, lastSend = 0, isOpen = false;

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = (t) => BAD.reduce((s, w) => s.split(w).join('*'.repeat(w.length)), String(t));
  const dmRoom = (a, b) => 'dm:' + [String(a), String(b)].sort().join(':');
  const $ = (id) => document.getElementById(id);
  const db = () => window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
  const myName = () => (me.first_name || 'นักเรียน').slice(0, 14);
  const avatar = (v) => /^(https?:|data:|\/)/.test(String(v || '')) ? `<img src="${esc(v)}" class="w-full h-full object-cover">` : esc(v || '🧒');

  function css() {
    const s = document.createElement('style');
    s.textContent = `
#sq-chat-btn{position:fixed;right:12px;bottom:154px;z-index:60;width:42px;height:42px;border-radius:12px;border:2px solid rgba(255,255,255,.85);background:rgba(15,12,41,.55);backdrop-filter:blur(8px);font-size:21px;line-height:1;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.35)}
#sq-chat-btn:active{transform:translateY(2px);box-shadow:none}
#sq-chat-btn .dot{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#ef4444;color:#fff;font-size:11px;font-weight:800;display:none;align-items:center;justify-content:center;border:2px solid #fff}
#sq-chat{position:fixed;inset:0;z-index:1400;background:#0f172a;color:#e2e8f0;display:none;flex-direction:column;font-family:inherit}
#sq-chat.open{display:flex}
#sq-chat .hd{display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));background:linear-gradient(90deg,#0ea5e9,#8b5cf6);color:#fff}
#sq-chat .tabs{display:flex;gap:6px;padding:8px 10px;background:#111827;overflow-x:auto}
#sq-chat .tab{flex:0 0 auto;padding:6px 12px;border-radius:999px;background:#1f2937;color:#cbd5e1;font-size:13px;font-weight:700;border:0;position:relative}
#sq-chat .tab.on{background:#38bdf8;color:#0f172a}
#sq-chat .tab i{position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#ef4444}
#sq-chat .body{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
#sq-chat .m{max-width:80%;padding:7px 10px;border-radius:14px;background:#1e293b;font-size:14px;word-break:break-word;align-self:flex-start}
#sq-chat .m.me{background:#0ea5e9;color:#fff;align-self:flex-end}
#sq-chat .m b{display:block;font-size:11px;opacity:.75}
#sq-chat .m small{display:block;font-size:10px;opacity:.6;text-align:right}
#sq-chat .who{display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;background:#1e293b;border:0;color:inherit;text-align:left;width:100%}
#sq-chat .who .av{width:36px;height:36px;border-radius:50%;overflow:hidden;background:#334155;display:flex;align-items:center;justify-content:center;font-size:20px;position:relative}
#sq-chat .who .g{width:10px;height:10px;border-radius:50%;background:#22c55e;flex:0 0 auto}
#sq-chat .ft{display:flex;gap:8px;padding:8px 10px;padding-bottom:max(8px,env(safe-area-inset-bottom));background:#111827}
#sq-chat .ft input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:0;background:#1f2937;color:#fff;font-size:16px}
#sq-chat .ft button{padding:0 16px;border-radius:12px;border:0;background:#22c55e;color:#fff;font-weight:800}
#sq-chat .note{text-align:center;font-size:12px;opacity:.6;padding:6px}`;
    document.head.appendChild(s);
  }

  function ui() {
    const b = document.createElement('button');
    b.id = 'sq-chat-btn'; b.type = 'button'; b.title = 'แชท';
    b.innerHTML = '💬<span class="dot"></span>';
    b.onclick = open;
    document.body.appendChild(b);
    const p = document.createElement('div');
    p.id = 'sq-chat';
    p.innerHTML = `<div class="hd"><span style="font-size:22px">💬</span><div style="flex:1"><div style="font-weight:800">แชท</div><div style="font-size:11px;opacity:.85">ข้อความจะหายไปเองหลัง 1 ชั่วโมง • สุภาพกับเพื่อนนะ</div></div>
      <button id="sqc-close" type="button" style="width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.25);color:#fff;font-size:22px">×</button></div>
      <div class="tabs" id="sqc-tabs"></div><div class="body" id="sqc-body"></div>
      <form class="ft" id="sqc-form"><input id="sqc-in" maxlength="${MAXLEN}" placeholder="พิมพ์ข้อความ..." autocomplete="off"><button type="submit">ส่ง</button></form>`;
    document.body.appendChild(p);
    $('sqc-close').onclick = () => { isOpen = false; p.classList.remove('open'); };
    $('sqc-form').onsubmit = (e) => { e.preventDefault(); sendMsg(); };
  }

  function open() { isOpen = true; $('sq-chat').classList.add('open'); if (view === 'online') view = 'all'; render(); }

  function onlineList() { return Object.values(online).filter((p) => String(p.id) !== String(me.id)).sort((a, b) => String(a.name).localeCompare(b.name)); }

  function render() {
    // ป้ายจำนวนข้อความใหม่บนปุ่ม
    const total = Object.values(unread).reduce((a, b) => a + b, 0);
    const dot = document.querySelector('#sq-chat-btn .dot');
    dot.style.display = total ? 'flex' : 'none'; dot.textContent = total > 9 ? '9+' : total;
    if (!isOpen) return;
    if (view !== 'online') unread[view] = 0;
    const dms = [...new Set(msgs.filter((m) => m.room !== 'all').map((m) => m.room))];
    if (view.startsWith('dm:') && !dms.includes(view)) dms.push(view);
    const tabs = [['all', '🌏 ห้องรวม'], ['online', `🟢 ออนไลน์ (${onlineList().length})`]]
      .concat(dms.map((r) => [r, '👤 ' + esc(otherName(r))]));
    $('sqc-tabs').innerHTML = tabs.map(([k, t]) => `<button type="button" class="tab${k === view ? ' on' : ''}" data-k="${esc(k)}">${t}${unread[k] ? '<i></i>' : ''}</button>`).join('');
    $('sqc-tabs').querySelectorAll('.tab').forEach((t) => t.onclick = () => { view = t.dataset.k; render(); });
    const body = $('sqc-body');
    $('sqc-form').style.display = view === 'online' ? 'none' : 'flex';
    if (view === 'online') {
      const list = onlineList();
      body.innerHTML = list.length ? list.map((p) => `<button type="button" class="who" data-id="${esc(p.id)}"><span class="av">${avatar(p.avatar)}</span><span style="flex:1"><b>${esc(p.name)}</b><br><small style="opacity:.75">${esc(p.at || '🟢 ออนไลน์')} • แตะเพื่อคุย</small></span><span class="g"></span></button>`).join('')
        : '<div class="note">ยังไม่มีเพื่อนออนไลน์</div>';
      body.querySelectorAll('.who').forEach((w) => w.onclick = () => { const p = online[w.dataset.id]; names[w.dataset.id] = p ? p.name : ''; view = dmRoom(me.id, w.dataset.id); render(); });
      return;
    }
    const now = Date.now();
    const list = msgs.filter((m) => m.room === view && now - m.t < HOUR);
    body.innerHTML = (list.length ? '' : '<div class="note">ยังไม่มีข้อความ เริ่มทักทายได้เลย 👋</div>') + list.map((m) => {
      const mine = String(m.sid) === String(me.id);
      const tm = new Date(m.t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      return `<div class="m${mine ? ' me' : ''}">${mine || view !== 'all' ? '' : `<b>${esc(m.name)}</b>`}${esc(m.body)}<small>${tm}</small></div>`;
    }).join('');
    body.scrollTop = body.scrollHeight;
  }

  const names = {};
  function otherName(room) {
    const ids = room.slice(3).split(':'); const other = ids.find((x) => x !== String(me.id)) || ids[0];
    if (online[other]) return online[other].name;
    if (names[other]) return names[other];
    const m = msgs.find((x) => x.room === room && String(x.sid) === other);
    return m ? m.name : 'เพื่อน';
  }
  function mine(room) { return room === 'all' || room.slice(3).split(':').includes(String(me.id)); }

  function addMsg(m) {
    if (!m || !m.body || !mine(m.room) || msgs.some((x) => x.k === m.k)) return;
    msgs.push(m); msgs = msgs.filter((x) => Date.now() - x.t < HOUR).slice(-400);
    if (String(m.sid) !== String(me.id) && !(isOpen && view === m.room)) unread[m.room] = (unread[m.room] || 0) + 1;
    render();
  }

  async function sendMsg() {
    const inp = $('sqc-in'); const text = clean(inp.value.trim()).slice(0, MAXLEN);
    if (!text || view === 'online') return;
    if (Date.now() - lastSend < 1500) return; lastSend = Date.now();
    inp.value = '';
    const m = { k: me.id + '-' + Date.now(), room: view, sid: String(me.id), name: myName(), body: text, t: Date.now() };
    addMsg(m);
    try { ch.send({ type: 'broadcast', event: 'msg', payload: m }); } catch (e) { }
    try { await db().from('chat_messages').insert([{ room: m.room, sender_id: m.sid, sender_name: m.name, body: m.body }]); } catch (e) { }
  }

  async function loadHistory() {
    try {
      const since = new Date(Date.now() - HOUR).toISOString();
      const { data, error } = await db().from('chat_messages').select('*').gte('created_at', since).order('created_at').limit(400);
      if (error) throw error;
      (data || []).forEach((r) => {
        const t = new Date(r.created_at).getTime();
        // ข้อความของตัวเองที่เพิ่งส่ง (มีอยู่แล้วจาก broadcast) ไม่ต้องซ้ำ
        if (msgs.some((x) => x.room === r.room && x.sid === r.sender_id && x.body === r.body && Math.abs(x.t - t) < 15000)) return;
        if (!mine(r.room)) return;
        msgs.push({ k: 'db' + r.id, room: r.room, sid: String(r.sender_id), name: r.sender_name, body: r.body, t });
      });
      msgs.sort((a, b) => a.t - b.t);
      render();
      db().from('chat_messages').delete().lt('created_at', since).then(() => { }, () => { });
    } catch (e) { /* ยังไม่ได้รัน sql/04_chat.sql — ใช้แชทสดอย่างเดียว */ }
  }


  // ป้ายไฟวิ่ง: ประกาศคนเข้าเกม/เข้าระบบ
  let tq = [], tbusy = false;
  function ticker(text) {
    if (!text) return;
    tq.push(String(text).slice(0, 80)); if (tq.length > 6) tq.shift();
    if (!tbusy) nextTick();
  }
  function nextTick() {
    let bar = $('sq-ticker');
    if (!bar) {
      const s = document.createElement('style');
      s.textContent = '#sq-ticker{position:fixed;left:0;right:0;top:0;z-index:1300;height:28px;overflow:hidden;background:linear-gradient(90deg,#1e1b4b,#4c1d95);color:#fde68a;font-weight:800;font-size:14px;line-height:28px;white-space:nowrap;border-bottom:2px solid #fbbf24;display:none}#sq-ticker span{display:inline-block;padding-left:100%;animation:sqtick var(--d,10s) linear forwards;text-shadow:0 0 6px rgba(251,191,36,.7)}@keyframes sqtick{to{transform:translateX(-100%)}}';
      document.head.appendChild(s);
      bar = document.createElement('div'); bar.id = 'sq-ticker'; document.body.appendChild(bar);
    }
    const t = tq.shift();
    if (!t) { tbusy = false; bar.style.display = 'none'; return; }
    tbusy = true; bar.style.display = 'block';
    const dur = Math.max(7, Math.min(16, 6 + t.length * .22));
    bar.innerHTML = '<span></span>'; const sp = bar.firstChild; sp.textContent = '📢 ' + t; sp.style.setProperty('--d', dur + 's');
    setTimeout(nextTick, dur * 1000 + 200);
  }

  function connect() {
    ch = db().channel('sq-chat-main', { config: { broadcast: { self: false }, presence: { key: String(me.id) } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(); online = {};
      Object.keys(st).forEach((k) => { const a = st[k]; const p = a && a[a.length - 1]; if (p) online[k] = p; });
      render();
    });
    ch.on('broadcast', { event: 'msg' }, ({ payload }) => addMsg(payload));
    ch.on('broadcast', { event: 'announce' }, ({ payload }) => ticker(payload && payload.text));
    ch.subscribe(async (s) => {
      if (s === 'SUBSCRIBED') {
        await ch.track({ id: String(me.id), name: myName(), avatar: me.avatar_image || '🧒', cls: me.class_room || '', at: '🏠 หน้าหลัก' });
        try { if (!sessionStorage.getItem('sq_login_ann')) { sessionStorage.setItem('sq_login_ann', '1'); ch.send({ type: 'broadcast', event: 'announce', payload: { text: '👋 ' + myName() + ' เข้าสู่ระบบ' } }); } } catch (e) { }
      }
      try { if (!sessionStorage.getItem('sq_login_ann')) { sessionStorage.setItem('sq_login_ann', '1'); ch.send({ type: 'broadcast', event: 'announce', payload: { text: '👋 ' + myName() + ' เข้าสู่ระบบ' } }); } } catch (e) { }
    });
  }

  function start() {
    let st = null;
    try { st = (typeof currentStudent !== 'undefined' && currentStudent) || JSON.parse(localStorage.getItem('schoolquest_student')); } catch (e) { }
    if (!st || !st.id || !db()) return setTimeout(start, 800);
    me = st; css(); ui(); connect(); loadHistory(); render();
    setInterval(render, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 300)); else setTimeout(start, 300);
})();
