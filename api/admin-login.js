// api/admin-login.js — ตรวจรหัสครูบนเซิร์ฟเวอร์ (ตาราง teachers ถูกปิดจากหน้าเว็บด้วย RLS)
// ต้องมี Vercel Environment Variable: SUPABASE_SERVICE_ROLE_KEY (คีย์ลับ ห้ามใส่ในโค้ดหน้าเว็บ)
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gtcjixepijvcgvyfpqws.supabase.co';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'ใช้ POST เท่านั้น' });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return res.status(501).json({ error: 'no_service_key' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const { username, password } = body || {};
  if (!username || !password) return res.status(400).json({ error: 'กรุณากรอก Username และ Password' });
  try {
    const url = `${SUPABASE_URL}/rest/v1/teachers?select=full_name&username=eq.${encodeURIComponent(username)}&password=eq.${encodeURIComponent(password)}&limit=1`;
    const r = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const rows = await r.json().catch(() => []);
    if (!r.ok) return res.status(500).json({ error: 'ตรวจสอบไม่ได้' });
    if (!Array.isArray(rows) || !rows.length) return res.status(401).json({ error: 'ชื่อผู้ใช้ หรือ รหัสผ่านไม่ถูกต้อง!' });
    return res.status(200).json({ ok: true, full_name: rows[0].full_name });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
