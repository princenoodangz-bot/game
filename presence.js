// presence.js — บอกสถานะ "กำลังเล่นเกมอะไร" เข้าห้องออนไลน์เดียวกับแชท (sq-chat-main) + ประกาศป้ายไฟวิ่งที่หน้าแดชบอร์ด
(function () {
  'use strict';
  var name = decodeURIComponent(location.pathname.split('/').pop() || '');
  if (/^(index|dashboard|games|admin|classroom)\.html$/i.test(name) || name === '') return;
  var URL = 'https://gtcjixepijvcgvyfpqws.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0Y2ppeGVwaWp2Y2d2eWZwcXdzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU3MjU5NDYsImV4cCI6MjEwMTMwMTk0Nn0.FyEIl4r_LXhLeUxIzHusKzpnp7EdMvjADCdiLEMS-G8';
  var tries = 0;
  function go() {
    var st = null; try { st = JSON.parse(localStorage.getItem('schoolquest_student')); } catch (e) { }
    if (!st || !st.id) return;
    if (!window.supabase || !window.supabase.createClient) { if (tries++ < 40) setTimeout(go, 500); return; }
    try {
      var title = (document.title || name.replace(/\.html$/i, '')).replace(/\s+/g, ' ').trim().slice(0, 40);
      var nm = (st.first_name || 'นักเรียน').slice(0, 14);
      var cl = window.supabase.createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      var ch = cl.channel('sq-chat-main', { config: { broadcast: { self: false }, presence: { key: String(st.id) } } });
      ch.subscribe(function (s) {
        if (s !== 'SUBSCRIBED') return;
        ch.track({ id: String(st.id), name: nm, avatar: st.avatar_image || '🧒', cls: st.class_room || '', at: '🎮 กำลังเล่น ' + title });
        ch.send({ type: 'broadcast', event: 'announce', payload: { text: '🎮 ' + nm + ' เข้าเล่น ' + title } });
      });
      addEventListener('pagehide', function () { try { cl.removeChannel(ch); } catch (e) { } });
    } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
