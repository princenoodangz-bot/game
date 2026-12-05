// maintenance.js — โหมดปิดระบบเพื่อพัฒนา (แอดมินเปิด/ปิดที่หน้าแอดมิน)
// ถ้าเปิดอยู่: นักเรียนที่กำลังใช้งานจะถูกล็อกเอาท์แล้วเด้งไปหน้าล็อกอิน และหน้าล็อกอินล็อกการเข้าใช้
(function () {
  'use strict';
  var URL = 'https://gtcjixepijvcgvyfpqws.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0Y2ppeGVwaWp2Y2d2eWZwcXdzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU3MjU5NDYsImV4cCI6MjEwMTMwMTk0Nn0.FyEIl4r_LXhLeUxIzHusKzpnp7EdMvjADCdiLEMS-G8';
  var DEFAULT_MSG = 'ขณะนี้อยู่ในช่วงพัฒนาระบบ';
  var path = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  if (path === 'admin.html') return;
  var isLogin = path === 'index.html' || path === '';

  function overlay(msg) {
    var o = document.getElementById('sq-maint');
    if (!o) {
      o = document.createElement('div'); o.id = 'sq-maint';
      o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:linear-gradient(160deg,#1e293b,#312e81);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:inherit';
      document.documentElement.appendChild(o);
    }
    o.innerHTML = '<div style="font-size:72px;line-height:1">🛠️</div><div style="font-size:26px;font-weight:800;margin:14px 0 8px"></div><div style="opacity:.8;font-size:15px">กรุณากลับมาใหม่ภายหลังนะ</div>';
    o.children[1].textContent = msg || DEFAULT_MSG;
  }
  function clearOverlay() { var o = document.getElementById('sq-maint'); if (o) o.remove(); }

  function check() {
    fetch(URL + '/rest/v1/app_settings?key=eq.maintenance&select=value', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var v = rows && rows[0] && rows[0].value;
        if (v && v.on) {
          try { localStorage.removeItem('schoolquest_student'); } catch (e) { }
          if (isLogin) overlay(v.msg);
          else location.replace('index.html');
        } else if (isLogin) clearOverlay();
      })
      .catch(function () { });
  }
  check();
  setInterval(check, 20000);
})();
