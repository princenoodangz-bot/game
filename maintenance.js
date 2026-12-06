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
  function overlay(msg, sub) {
    var o = document.getElementById('sq-maint');
    if (!o) {
      o = document.createElement('div'); o.id = 'sq-maint';
      o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:linear-gradient(160deg,#1e293b,#312e81);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:inherit';
      document.documentElement.appendChild(o);
    }
    o.innerHTML = '<div style="font-size:72px;line-height:1">🛠️</div><div style="font-size:26px;font-weight:800;margin:14px 0 8px"></div><div style="opacity:.85;font-size:16px"></div>';
    o.children[1].textContent = msg || DEFAULT_MSG;
    o.children[2].textContent = sub || 'กรุณากลับมาใหม่ภายหลังนะ';
  }
  function clearOverlay() { var o = document.getElementById('sq-maint'); if (o) o.remove(); }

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

  var maintOn = false, maintMsg = '', patch = null;

  function render() {
    var now = Date.now(), ph = phase(patch, now);
    var inPatchMaint = ph.n === 'maint';
    if (maintOn || inPatchMaint) {
      try { localStorage.removeItem('schoolquest_student'); } catch (e) { }
      if (isLogin) {
        if (inPatchMaint) overlay('กำลังอัปเดตแพตช์' + (patch.version ? ' ' + patch.version : ''), 'เปิดให้เล่นอีกครั้งประมาณ ' + hhmm(ph.live) + ' (อีก ' + cd(ph.live - now) + ')');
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
