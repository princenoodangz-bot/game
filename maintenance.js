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
  // โหมดทดสอบ: เปิดลิงก์ที่ต่อท้าย ?preview=1 = เครื่องนี้ข้ามหน้าปิดปรับปรุง, ?preview=0 = กลับเป็นปกติ
  try {
    var pv = /[?&]preview=([01])/.exec(location.search);
    if (pv) { if (pv[1] === '1') localStorage.setItem('sq_preview', '1'); else localStorage.removeItem('sq_preview'); }
  } catch (e) { }
  function isPreview() { try { return localStorage.getItem('sq_preview') === '1'; } catch (e) { return false; } }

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
  // ---------- ฉากการ์ตูนพิกเซลต่อสู้ (เปลี่ยนทุก 10 วิ) ----------
  var SCENES = ['sword', 'bow', 'laser', 'magic', 'box', 'cat'];
  var CHIBI = ['.hhhhh.', 'hsksksh', '.sssss.', '.bbbbb.', 'sbbbbbs', '.bbbbb.', '.l...l.', '.l...l.'];
  var PALS = [
    [{ h: '#3b2314', s: '#fcd7b0', b: '#3b82f6', l: '#1e3a8a' }, { h: '#7f1d1d', s: '#fcd7b0', b: '#ef4444', l: '#7f1d1d' }],
    [{ h: '#facc15', s: '#fde0c2', b: '#10b981', l: '#065f46' }, { h: '#111827', s: '#fcd7b0', b: '#a855f7', l: '#581c87' }],
    [{ h: '#f472b6', s: '#fde0c2', b: '#f59e0b', l: '#92400e' }, { h: '#38bdf8', s: '#fcd7b0', b: '#64748b', l: '#1e293b' }]
  ];
  var CAT = [['.......c.c', 't......ccc', 'tccccccckc', '.ccccccccc', '.c.c...c.c', '.c.c...c.c'], ['.......c.c', 't......ccc', 'tccccccckc', '.ccccccccc', 'c.c...c.c.', 'c.c...c.c.']];
  var MOUSE = [['....m.', 'pmmmmk', '.mmmmm', '.m..m.'], ['....m.', 'pmmmmk', '.mmmmm', 'm..m..']];
  var HEART = ['.r.r.', 'rrrrr', '.rrr.', '..r..'];
  function spr(c, cell, g, x, y, flip, pal, tint) {
    for (var r = 0; r < g.length; r++) for (var q = 0; q < g[r].length; q++) {
      var ch = g[r][flip ? g[r].length - 1 - q : q]; if (ch === '.') continue;
      c.fillStyle = tint || (ch === 'k' ? '#111827' : pal[ch] || '#fff');
      c.fillRect(Math.round(x + q) * cell, Math.round(y + r) * cell, cell, cell);
    }
  }
  function cr(c, cell, x, y, col, w, h) { c.fillStyle = col; c.fillRect(Math.round(x) * cell, Math.round(y) * cell, (w || 1) * cell, (h || 1) * cell); }
  function burst(c, cell, cx, cy, a, cols) {
    var prev = c.globalAlpha; c.globalAlpha = prev * Math.max(0, 1 - a * 0.9);
    var D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]], r = 1 + a * 4;
    D.forEach(function (d, i) { cr(c, cell, cx + d[0] * r, cy + d[1] * r, cols[i % cols.length]); });
    if (a < 0.45) { cr(c, cell, cx - 1, cy, '#fff', 3, 1); cr(c, cell, cx, cy - 1, '#fff', 1, 3); }
    c.globalAlpha = prev;
  }
  function weapon(c, cell, k, x, dir, strike, shotArrow) {
    var hx = dir > 0 ? x + 7 : x - 1, hy = 9, j;
    if (k === 'sword') {
      if (strike) { for (j = 1; j <= 4; j++) cr(c, cell, hx + dir * j, hy, '#e2e8f0'); cr(c, cell, hx + dir * 4, hy, '#fff'); cr(c, cell, hx, hy - 1, '#f59e0b', 1, 3); }
      else { for (j = 1; j <= 4; j++) cr(c, cell, hx, hy - j, '#e2e8f0'); cr(c, cell, hx - 1, hy, '#f59e0b', 3, 1); }
    } else if (k === 'box') {
      var gx = hx + (strike ? dir * 2 : 0); cr(c, cell, dir > 0 ? gx : gx - 1, hy - 1, '#ef4444', 2, 2);
      cr(c, cell, dir > 0 ? x - 2 : x + 7, hy, '#ef4444', 2, 2);
    } else if (k === 'bow') {
      cr(c, cell, hx + dir * 2, hy - 2, '#a16207'); cr(c, cell, hx + dir, hy - 1, '#a16207'); cr(c, cell, hx, hy, '#a16207');
      cr(c, cell, hx + dir, hy + 1, '#a16207'); cr(c, cell, hx + dir * 2, hy + 2, '#a16207');
      cr(c, cell, hx + dir * 2, hy - 1, '#e5e7eb', 1, 3);
      if (shotArrow) { cr(c, cell, hx - (dir < 0 ? 0 : 0), hy, '#92400e'); cr(c, cell, hx + dir, hy, '#92400e'); cr(c, cell, hx + dir * 2, hy, '#fff'); }
    } else if (k === 'laser') {
      for (j = 0; j < 3; j++) cr(c, cell, hx + dir * j, hy, '#94a3b8'); cr(c, cell, hx, hy + 1, '#64748b');
      if (strike) cr(c, cell, hx + dir * 3, hy, '#67e8f9');
    } else if (k === 'magic') {
      for (j = -4; j <= 3; j++) cr(c, cell, hx, hy + j, '#92400e');
      cr(c, cell, hx - 1, hy - 6, strike ? '#fbbf24' : '#c084fc', 3, 2);
    }
  }
  function drawFight(c, cell, k, tl, pal) {
    var i = Math.floor(tl / 1.5), p = (tl % 1.5) / 1.5, aL = i % 2 === 0, dir = aL ? 1 : -1;
    var melee = k === 'sword' || k === 'box', STR = 6, off, hs = melee ? 0.45 : 0.7, he = melee ? 0.72 : 0.95;
    if (melee) off = p < 0.3 ? -p / 0.3 : p < 0.45 ? -1 + (p - 0.3) / 0.15 * (1 + STR) : p < 0.8 ? STR * (1 - (p - 0.45) / 0.35) : 0;
    else off = p < 0.3 ? -p / 0.3 : p < 0.4 ? -1 + (p - 0.3) / 0.1 : 0;
    var hit = p >= hs && p < he, rc = hit ? (p < hs + 0.08 ? 2 : 1) : 0;
    var xL, xR;
    // ผู้โจมตีขยับเข้าหาคู่ต่อสู้ ผู้ป้องกันถูกผลักถอยหลัง
    if (aL) { xL = 6 + Math.round(off); xR = 26 + rc; } else { xR = 26 - Math.round(off); xL = 6 - rc; }
    var strikeNow = melee ? (p >= 0.3 && p < 0.8) : (p >= 0.3 && p < 0.4), blink = hit && Math.floor(tl * 14) % 2 === 0;
    var shotArrow = (k === 'bow') && p < 0.3;
    spr(c, cell, CHIBI, xL, 5, false, pal[0], (!aL && blink) ? '#fff' : null);
    spr(c, cell, CHIBI, xR, 5, true, pal[1], (aL && blink) ? '#fff' : null);
    weapon(c, cell, k, xL, 1, aL && strikeNow, aL && shotArrow); weapon(c, cell, k, xR, -1, !aL && strikeNow, !aL && shotArrow);
    // กระสุน
    if (!melee && p >= 0.3 && p < 0.7) {
      var f = (p - 0.3) / 0.4, hx = dir > 0 ? xL + 10 : xR - 4, ex = dir > 0 ? 25 : 13, bx = hx + (ex - hx) * f, j;
      if (k === 'bow') { for (j = 0; j < 3; j++) cr(c, cell, bx + dir * j, 9, j === 2 ? '#fff' : '#92400e'); }
      else if (k === 'laser') { cr(c, cell, bx - dir * 2, 9, '#0e7490'); cr(c, cell, bx - dir, 9, '#22d3ee'); cr(c, cell, bx, 9, '#fff'); cr(c, cell, bx + dir, 9, '#22d3ee'); }
      else { cr(c, cell, bx, 8, '#fb923c', 2, 2); cr(c, cell, bx + (dir > 0 ? 0 : 0) + 0.5, 8.5, '#fde047'); cr(c, cell, bx - dir * 2, 9, '#ef4444'); cr(c, cell, bx - dir * 3, 9, '#7f1d1d'); }
    }
    if (hit) {
      var a = (p - hs) / (he - hs), cx = melee ? (dir > 0 ? 25 : 13) : (dir > 0 ? 26 : 12);
      burst(c, cell, cx, 9, a, k === 'laser' ? ['#22d3ee', '#fff'] : k === 'magic' ? ['#fb923c', '#fde047', '#ef4444'] : ['#fde047', '#fff', '#fb923c']);
      var dx = aL ? xR : xL; // ดาวหมุนเหนือหัวผู้โดน
      cr(c, cell, dx + 3 + Math.round(2 * Math.cos(tl * 12)), 3 + Math.round(Math.sin(tl * 12)), '#fde047');
      cr(c, cell, dx + 3 - Math.round(2 * Math.cos(tl * 12)), 3 - Math.round(Math.sin(tl * 12)), '#fff');
    }
  }
  function drawCat(c, cell, tl) {
    var span = 39 + 22, mx = (tl * 10) % span - 6, fr = Math.floor(tl / 0.12) % 2;
    var cx = mx - 12 - Math.round(2 * Math.sin(tl * 3)), hopM = -Math.abs(Math.round(1.5 * Math.sin(tl * 14))), hopC = -Math.abs(Math.round(1.5 * Math.sin(tl * 14 + 1.2)));
    spr(c, cell, MOUSE[fr], mx, 9 + hopM, false, { m: '#cbd5e1', p: '#f9a8d4' });
    spr(c, cell, CAT[fr], cx, 7 + hopC, false, { c: '#fb923c', t: '#f97316' });
    if (fr) { cr(c, cell, cx - 2, 12, '#94a3b8'); cr(c, cell, cx - 4, 11, 'rgba(148,163,184,.6)'); }
    var hp = (tl % 1.6) / 1.6, pa = c.globalAlpha; c.globalAlpha = pa * (1 - hp);
    spr(c, cell, HEART, cx + 6, 3 - Math.round(hp * 3), false, { r: '#f472b6' }); c.globalAlpha = pa;
  }
  function pxScene(now) {
    var P = px; if (!P || !P.sc) return;
    var c = P.sc.getContext('2d'), cell = P.scell, slot = Math.floor(now / 10000), n;
    if (P.slot !== slot) { P.slot = slot; do { n = Math.floor(Math.random() * SCENES.length); } while (n === P.scene); P.scene = n; P.pal = PALS[Math.floor(Math.random() * PALS.length)]; }
    var tl = (now - slot * 10000) / 1000, k = SCENES[P.scene];
    c.clearRect(0, 0, P.sc.width, P.sc.height);
    c.globalAlpha = 1;
    cr(c, cell, 0, 13, '#4f46e5', P.cols, 1); cr(c, cell, 0, 14, '#312e81', P.cols, 1);
    for (var g = 0; g < P.cols; g += 4) cr(c, cell, ((g - Math.floor(tl * (k === 'cat' ? 10 : 0))) % P.cols + P.cols) % P.cols, 14, '#6366f1');
    c.globalAlpha = Math.max(0, Math.min(1, tl / 0.25, (10 - tl) / 0.25));
    if (k === 'cat') drawCat(c, cell, tl); else drawFight(c, cell, k, tl, P.pal);
    c.globalAlpha = 1;
  }
  var px = null; // สถานะแอนิเมชันพิกเซล
  function pxStop() { if (px && px.raf) cancelAnimationFrame(px.raf); px = null; }
  function pxBuild(host) {
    var W = Math.min(window.innerWidth * 0.92, 560), cols = 39, cell = Math.max(4, Math.floor(W / cols));
    var cw = cell * cols, ch = cell * 12;
    var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    cv.style.cssText = 'width:' + cw + 'px;height:' + ch + 'px;image-rendering:pixelated;max-width:100%';
    host.appendChild(cv);
    var scell = Math.max(2, Math.floor(cell / 2)); var sc = document.createElement('canvas'); sc.width = cols * scell; sc.height = scell * 15;
    sc.style.cssText = 'width:' + (cols * scell) + 'px;height:' + (scell * 15) + 'px;image-rendering:pixelated;max-width:100%;display:block;margin:8px auto 0';
    host.appendChild(sc);
    var stars = []; for (var i = 0; i < 30; i++) stars.push({ x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * 12), ph: Math.random() * 6.28, sp: 1 + Math.random() * 2 });
    px = { sc: sc, scell: scell, slot: -1, scene: -1, pal: PALS[0], cv: cv, ctx: cv.getContext('2d'), cell: cell, cols: cols, chars: [], lit: {}, parts: [], end: 0, start: 0, stars: stars, raf: 0, last: 0 };
    var loop = function (t) { if (!px) return; pxDraw(t); pxScene(Date.now()); px.raf = requestAnimationFrame(loop); };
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
    if ((maintActive || inPatchMaint) && isPreview()) { clearOverlay(); banner('🧪 โหมดทดสอบ: ระบบปิดอยู่ แต่เครื่องนี้ข้ามได้ (ปิดโหมด: ต่อท้ายลิงก์ด้วย ?preview=0)', '#7c3aed'); return; }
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
