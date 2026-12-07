// maintenance.js — โหมดปิดระบบ + ระบบแพตช์ตั้งเวลา (ตั้งค่าที่หน้าแอดมิน)
// 1) maintenance: แอดมินกดปิด/เปิดเอง  2) patch: ตั้งเวลาอัปเดต -> เตือนล่วงหน้า -> ปิดปรับปรุงอัตโนมัติ -> เปิด + แพตช์โน้ต + โบนัส EXP
(function () {
  'use strict';
  var URL = 'https://gtcjixepijvcgvyfpqws.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0Y2ppeGVwaWp2Y2d2eWZwcXdzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU3MjU5NDYsImV4cCI6MjEwMTMwMTk0Nn0.FyEIl4r_LXhLeUxIzHusKzpnp7EdMvjADCdiLEMS-G8';
  var DEFAULT_MSG = 'ขณะนี้อยู่ในช่วงพัฒนาระบบ';
  var path = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  if (path === 'admin.html') return;
  var isLogin = path === 'index.html' || path === '';
  var MIN = 60000;

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function cd(ms) { ms = Math.max(0, Math.round(ms / 1000)); var h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); }

  // ---------- เฟสของแพตช์ ----------
  function phase(p, now) {
    if (!p || p.on === false || !p.at) return { n: 'none' };
    var at = +new Date(p.at), warn = (p.warnMin == null ? 30 : p.warnMin) * MIN, dur = (p.durMin == null ? 20 : p.durMin) * MIN;
    var bon = (p.bonusMin == null ? 60 : p.bonusMin) * MIN, live = at + dur;
    if (now < at - warn) return { n: 'none', at: at, live: live };
    if (now < at) return { n: 'warn', at: at, live: live };
    if (now < live) return { n: 'maint', at: at, live: live };
    if (p.bonusPct && now < live + bon) return { n: 'bonus', at: at, live: live, bonusEnd: live + bon };
    return { n: 'done', at: at, live: live };
  }
  // ให้หน้าอื่นเรียกใช้: ซ่อนเกม/ไอเทมที่ยังไม่ถึงเวลาเปิดแพตช์
  window.sqPatchFilter = function (kind, rows) {
    try {
      var p = lsGet('sq_patch'); if (!p || p.on === false) return rows;
      var ph = phase(p, Date.now());
      if (ph.n === 'bonus' || ph.n === 'done') return rows;
      var ids = (kind === 'games' ? p.hideGames : p.hideItems) || [];
      if (!ids.length) return rows;
      return rows.filter(function (r) { return ids.indexOf(r.id) < 0; });
    } catch (e) { return rows; }
  };

  // ---------- UI ----------
  // ฟอนต์พิกเซล 5x7 สำหรับตัวนับถอยหลัง
  var FONT = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ':': ['0', '1', '0', '0', '0', '1', '0']
  };
  var px = null; // สถานะแอนิเมชันพิกเซล
  function pxStop() { if (px && px.raf) cancelAnimationFrame(px.raf); px = null; }
  function pxBuild(host) {
    var W = Math.min(window.innerWidth * 0.92, 560), cols = 39, cell = Math.max(4, Math.floor(W / cols));
    var cw = cell * cols, ch = cell * 12;
    var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    cv.style.cssText = 'width:' + cw + 'px;height:' + ch + 'px;image-rendering:pixelated;max-width:100%';
    host.appendChild(cv);
    var stars = []; for (var i = 0; i < 30; i++) stars.push({ x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * 12), ph: Math.random() * 6.28, sp: 1 + Math.random() * 2 });
    px = { cv: cv, ctx: cv.getContext('2d'), cell: cell, cols: cols, chars: [], lit: {}, parts: [], end: 0, start: 0, stars: stars, raf: 0, last: 0 };
    var loop = function (t) { if (!px) return; pxDraw(t); px.raf = requestAnimationFrame(loop); };
    px.raf = requestAnimationFrame(loop);
  }
  function pxOffsets(chars) { var o = [], x = 0; chars.forEach(function (c) { o.push(x); x += FONT[c][0].length + 1; }); return o; }
  function pxSet(text, now) {
    var old = px.chars, nw = text.split(''), offO = pxOffsets(old), offN = pxOffsets(nw);
    var oldLit = px.lit, lit = {};
    nw.forEach(function (c, i) {
      var g = FONT[c];
      for (var r = 0; r < 7; r++) for (var q = 0; q < g[r].length; q++) if (g[r][q] === '1') {
        var key = i + ':' + q + ':' + r, was = oldLit[key] && old[i] === c;
        lit[key] = { x: offN[i] + q, y: r, born: was ? oldLit[key].born : now };
      }
    });
    // พิกเซลของตัวเลขเก่าที่เปลี่ยนไป แตกกระจายตกลงมา
    old.forEach(function (c, i) {
      if (nw[i] === c) return;
      var g = FONT[c];
      for (var r = 0; r < 7; r++) for (var q = 0; q < g[r].length; q++) if (g[r][q] === '1')
        px.parts.push({ x: offO[i] + q, y: r, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 6, born: now, life: 700 + Math.random() * 400 });
    });
    px.chars = nw; px.lit = lit;
  }
  function pxDraw(t) {
    var P = px, c = P.ctx, cell = P.cell, now = Date.now();
    c.clearRect(0, 0, P.cv.width, P.cv.height);
    // ดาวระยิบ
    P.stars.forEach(function (s) { var a = 0.25 + 0.5 * Math.abs(Math.sin(t / 1000 * s.sp + s.ph)); c.fillStyle = 'rgba(199,210,254,' + a.toFixed(2) + ')'; c.fillRect(s.x * cell, s.y * cell, cell, cell); });
    var total = P.cols, textCols = 0; pxOffsets(P.chars).forEach(function (o, i) { textCols = o + FONT[P.chars[i]][0].length; });
    var ox = Math.floor((total - textCols) / 2), oy = 1;
    // ตัวเลข (เงาเข้ม + สีทอง)
    Object.keys(P.lit).forEach(function (k) {
      var p = P.lit[k], sc = Math.min(1, (now - p.born) / 260), size = cell * (0.35 + 0.65 * sc), off = (cell - size) / 2;
      c.fillStyle = '#92400e'; c.fillRect((ox + p.x) * cell + off + cell * 0.18, (oy + p.y) * cell + off + cell * 0.18, size, size);
      c.fillStyle = p.y < 3 ? '#fde68a' : '#fbbf24'; c.fillRect((ox + p.x) * cell + off, (oy + p.y) * cell + off, size, size);
    });
    // เศษพิกเซลที่แตกกระจาย
    P.parts = P.parts.filter(function (q) {
      var age = (now - q.born) / 1000; if (age * 1000 > q.life) return false;
      var a = 1 - age * 1000 / q.life, x = (ox + q.x + q.vx * age) * cell, y = (oy + q.y + q.vy * age + 14 * age * age) * cell;
      c.fillStyle = 'rgba(251,191,36,' + a.toFixed(2) + ')'; c.fillRect(x, y, cell * 0.8, cell * 0.8); return true;
    });
    // แถบพิกเซลที่ค่อยๆ หมดลง
    var segs = 24, gap = Math.max(1, Math.floor(cell / 4)), sw = Math.floor((P.cv.width - gap * (segs - 1)) / segs), y0 = cell * 10;
    var total2 = Math.max(1000, P.end - P.start), left = Math.max(0, P.end - now), filled = Math.ceil(segs * left / total2);
    for (var i = 0; i < segs; i++) {
      var on = i < filled, x = i * (sw + gap);
      if (on) { c.fillStyle = i === filled - 1 && Math.floor(t / 400) % 2 ? '#bbf7d0' : (i / segs < 0.25 ? '#ef4444' : i / segs < 0.5 ? '#f59e0b' : '#22c55e'); }
      else c.fillStyle = 'rgba(148,163,184,.22)';
      c.fillRect(x, y0, sw, cell * 0.9);
    }
  }
  function pxTick(endMs, startMs) {
    if (!px) return;
    var now = Date.now(), sec = Math.max(0, Math.ceil((endMs - now) / 1000));
    var h = Math.min(99, Math.floor(sec / 3600)), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var text = pad(h) + ':' + pad(m) + ':' + pad(s);
    px.end = endMs; px.start = startMs || px.start || now; // ไม่รู้เวลาเริ่ม = นับจากตอนเปิดหน้านี้
    if (text !== px.chars.join('')) pxSet(text, now);
  }

  function overlay(msg, sub, endMs, startMs) {
    var o = document.getElementById('sq-maint'), mode = endMs ? 'px' : 'plain';
    if (o && o.getAttribute('data-mode') !== mode) { pxStop(); o.remove(); o = null; }
    if (!o) {
      o = document.createElement('div'); o.id = 'sq-maint'; o.setAttribute('data-mode', mode);
      o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:linear-gradient(160deg,#1e293b,#312e81);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:inherit';
      document.documentElement.appendChild(o);
    }
    if (mode === 'plain') {
      o.innerHTML = '<div style="font-size:72px;line-height:1">🛠️</div><div style="font-size:26px;font-weight:800;margin:14px 0 8px"></div><div style="opacity:.85;font-size:16px"></div>';
      o.children[1].textContent = msg || DEFAULT_MSG;
      o.children[2].textContent = sub || 'กรุณากลับมาใหม่ภายหลังนะ';
      return;
    }
    if (!px || !o.firstChild) {
      o.innerHTML = '<div style="font-size:44px;line-height:1">🛠️</div><div class="t" style="font-size:24px;font-weight:800;margin:10px 0 14px"></div><div class="c"></div><div class="s" style="opacity:.85;font-size:15px;margin-top:12px"></div>';
      pxBuild(o.querySelector('.c'));
    }
    o.querySelector('.t').textContent = msg || DEFAULT_MSG;
    o.querySelector('.s').textContent = sub || 'เปิดให้เล่นอีกครั้งตามเวลาที่นับถอยหลัง';
    pxTick(endMs, startMs);
  }
  function clearOverlay() { pxStop(); var o = document.getElementById('sq-maint'); if (o) o.remove(); }

  function banner(text, color) {
    var b = document.getElementById('sq-pbanner');
    if (!text) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'sq-pbanner';
      b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483000;text-align:center;font-weight:700;font-size:13px;line-height:1.3;padding:5px 8px;color:#fff;pointer-events:none';
      document.documentElement.appendChild(b);
    }
    b.style.background = color; b.textContent = text;
  }
  function popup(title, body, btn) {
    if (document.getElementById('sq-ppop')) return;
    var o = document.createElement('div'); o.id = 'sq-ppop';
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483500;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:18px';
    var c = document.createElement('div');
    c.style.cssText = 'background:#fff;color:#1e293b;border-radius:22px;max-width:380px;width:100%;padding:20px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.4);max-height:85vh;overflow:auto';
    var h = document.createElement('div'); h.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:8px'; h.textContent = title;
    var t = document.createElement('div'); t.style.cssText = 'font-size:15px;line-height:1.5;white-space:pre-wrap;text-align:left'; t.textContent = body;
    var b = document.createElement('button'); b.textContent = btn || 'รับทราบ';
    b.style.cssText = 'margin-top:14px;width:100%;padding:12px;border:0;border-radius:14px;background:#4f46e5;color:#fff;font-weight:700;font-size:16px;cursor:pointer';
    b.onclick = function () { o.remove(); };
    c.appendChild(h); c.appendChild(t); c.appendChild(b); o.appendChild(c); document.documentElement.appendChild(o);
  }

  var maintOn = false, maintMsg = '', maintUntil = 0, maintSet = 0, patch = null;

  function render() {
    var now = Date.now(), ph = phase(patch, now);
    var inPatchMaint = ph.n === 'maint';
    // ตั้งเวลาเปิดไว้และครบเวลาแล้ว = เปิดระบบเองอัตโนมัติ
    var maintActive = maintOn && !(maintUntil && now >= maintUntil);
    if (maintActive || inPatchMaint) {
      try { localStorage.removeItem('schoolquest_student'); } catch (e) { }
      if (isLogin) {
        if (inPatchMaint) overlay('กำลังอัปเดตแพตช์' + (patch.version ? ' ' + patch.version : ''), 'เปิดให้เล่นอีกครั้งประมาณ ' + hhmm(ph.live) + ' น.', ph.live, ph.at);
        else if (maintUntil) overlay(maintMsg, 'เปิดให้เล่นอีกครั้งประมาณ ' + hhmm(maintUntil) + ' น.', maintUntil, maintSet || 0);
        else overlay(maintMsg);
      } else location.replace('index.html');
      banner('');
      return;
    }
    if (isLogin) clearOverlay();
    if (ph.n === 'warn') {
      banner('🛠️ จะอัปเดตแพตช์เวลา ' + hhmm(ph.at) + ' (อีก ' + cd(ph.at - now) + ') ช่วงอัปเดตประมาณ ' + (patch.durMin == null ? 20 : patch.durMin) + ' นาที', '#e11d48');
      var seenW = 'sq_pwarn_' + patch.id;
      if (!localStorage.getItem(seenW)) {
        try { localStorage.setItem(seenW, '1'); } catch (e) { }
        popup('📢 แจ้งอัปเดตแพตช์ ' + (patch.version || ''), 'เวลา ' + hhmm(ph.at) + ' น. จะมีการอัปเดตแพตช์ ระบบจะปิดปรับปรุงประมาณ ' + (patch.durMin == null ? 20 : patch.durMin) + ' นาที\nกรุณาเซฟงานและเลิกเล่นก่อนเวลานั้นนะ\n\nหลังอัปเดต ผู้เล่นที่เข้าเล่นจะได้โบนัส EXP +' + (patch.bonusPct || 0) + '% เป็นเวลา ' + (patch.bonusMin == null ? 60 : patch.bonusMin) + ' นาที!');
      }
    } else if (ph.n === 'bonus') {
      banner('🎉 โบนัส EXP +' + patch.bonusPct + '% เหลืออีก ' + cd(ph.bonusEnd - now), '#16a34a');
    } else banner('');
    if ((ph.n === 'bonus' || ph.n === 'done') && !isLogin) {
      var seen = 'sq_pseen_' + patch.id;
      if (!localStorage.getItem(seen)) {
        try { localStorage.setItem(seen, '1'); } catch (e) { }
        popup('🆕 อัปเดตแพตช์ ' + (patch.version || '') + (patch.title ? ' — ' + patch.title : ''), (patch.notes || 'มีการปรับปรุงระบบ') + (ph.n === 'bonus' ? '\n\n🎉 โบนัส EXP +' + patch.bonusPct + '% เหลืออีก ' + cd(ph.bonusEnd - now) : ''), 'เริ่มเล่น!');
      }
    }
  }

  function check() {
    fetch(URL + '/rest/v1/app_settings?key=in.(maintenance,patch)&select=key,value', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var m = null, p = null;
        (rows || []).forEach(function (r) { if (r.key === 'maintenance') m = r.value; else if (r.key === 'patch') p = r.value; });
        maintOn = !!(m && m.on); maintMsg = (m && m.msg) || '';
        maintUntil = (m && m.until) ? +new Date(m.until) || 0 : 0; maintSet = (m && m.setAt) ? +new Date(m.setAt) || 0 : 0;
        patch = p;
        try { if (p) localStorage.setItem('sq_patch', JSON.stringify(p)); else localStorage.removeItem('sq_patch'); } catch (e) { }
        render();
      })
      .catch(function () { });
  }
  patch = lsGet('sq_patch');
  check();
  setInterval(check, 20000);
  setInterval(render, 1000);
})();
