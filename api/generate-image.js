// api/generate-image.js — สร้างรูปด้วย OpenAI (ทำงานบนเซิร์ฟเวอร์ Vercel)
// คีย์อยู่ใน Vercel → Environment Variables: OPENAI_API_KEY (หน้าเว็บมองไม่เห็นคีย์)
// เรียกได้เฉพาะครูที่ใส่ username/password ถูก (ตรวจกับตาราง teachers)

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gtcjixepijvcgvyfpqws.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0Y2ppeGVwaWp2Y2d2eWZwcXdzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU3MjU5NDYsImV4cCI6MjEwMTMwMTk0Nn0.FyEIl4r_LXhLeUxIzHusKzpnp7EdMvjADCdiLEMS-G8';

async function isTeacher(username, password) {
  if (!username || !password) return false;
  const url = `${SUPABASE_URL}/rest/v1/teachers?select=id&username=eq.${encodeURIComponent(username)}&password=eq.${encodeURIComponent(password)}&limit=1`;
  const r = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!r.ok) return false;
  const rows = await r.json();
  return Array.isArray(rows) && rows.length > 0;
}

// อ่านคีย์ OpenAI จากตารางลับใน Supabase (ตั้งจากหน้าแอดมิน) ผ่านฟังก์ชันที่ตรวจรหัสครู
async function dbKey(username, password) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/sq_get_openai_key`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user: username, p_pass: password })
    });
    if (!r.ok) return '';
    const v = await r.json().catch(() => '');
    return typeof v === 'string' ? v.trim() : '';
  } catch (e) { return ''; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'ใช้ POST เท่านั้น' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const { username, password, prompt, referenceUrl, transparent, size, model, action } = body || {};

  try {
    if (!(await isTeacher(username, password))) return res.status(401).json({ error: 'รหัสครูไม่ถูกต้อง' });
    const envKey = (process.env.OPENAI_API_KEY || '').trim();
    // ตรวจสถานะคีย์ (ไม่ส่งตัวคีย์กลับ)
    if (action === 'keystatus') return res.status(200).json({ env: !!envKey, db: !!(await dbKey(username, password)) });
    const key = envKey || await dbKey(username, password);
    if (!key) return res.status(500).json({ error: 'ยังไม่ได้ตั้งคีย์ OpenAI — ใส่ในช่อง "คีย์ OpenAI" ของแท็บสร้างรูป AI' });
    // ดึงรายชื่อโมเดลรูปภาพที่บัญชี OpenAI นี้ใช้ได้
    if (action === 'models') {
      const mr = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      const md = await mr.json().catch(() => ({}));
      if (!mr.ok) return res.status(mr.status).json({ error: (md.error && md.error.message) || 'ดึงรายชื่อโมเดลไม่ได้' });
      const list = (md.data || []).map(m => m.id).filter(id => /image|dall-e/i.test(id)).sort();
      return res.status(200).json({ models: list });
    }
    if (!prompt || String(prompt).trim().length < 3) return res.status(400).json({ error: 'ไม่มีคำอธิบายรูป' });

    const modelName = String(model || process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-flare').trim().slice(0, 80);
    // gpt-image-2 (ตัวเก่า) ไม่รองรับพื้นหลังโปร่งใส → ให้ AI วาดบนพื้นสีม่วงชมพูล้วน แล้วหน้าเว็บตัดสีพื้นออกเป็นโปร่งใส
    const noAlpha = /^gpt-image-2$/i.test(modelName);
    const chroma = !!transparent && noAlpha;
    const isDalle = /^dall-e/i.test(modelName); // dall-e ไม่รองรับพื้นหลังโปร่งใส/รูปต้นแบบ
    const common = isDalle ? {
      model: modelName,
      prompt: String(prompt).slice(0, modelName === 'dall-e-3' ? 3800 : 900),
      size: size === '1536x1024' ? (modelName === 'dall-e-3' ? '1792x1024' : '1024x1024') : '1024x1024',
      response_format: 'b64_json'
    } : {
      model: modelName,
      prompt: String(prompt).slice(0, 3600) + (chroma ? '\nBackground: one single flat solid pure magenta color (#FF00FF) filling the entire background, no gradient, no shadow, no texture, and no magenta anywhere on the subject.' : ''),
      size: ['1024x1024', '1536x1024', '1024x1536'].includes(size) ? size : '1024x1024',
      quality: process.env.OPENAI_IMAGE_QUALITY || 'medium',
      background: (transparent && !noAlpha) ? 'transparent' : 'auto',
      output_format: transparent ? 'png' : 'webp'
    };

    let r;
    if (referenceUrl && !isDalle) {
      // มีรูปต้นแบบ → ใช้ endpoint edits เพื่อให้สไตล์ใกล้รูปต้นแบบ
      const ref = await fetch(referenceUrl);
      if (!ref.ok) return res.status(400).json({ error: 'โหลดรูปต้นแบบไม่ได้' });
      const type = ref.headers.get('content-type') || 'image/png';
      const blob = new Blob([await ref.arrayBuffer()], { type });
      const fd = new FormData();
      Object.entries(common).forEach(([k, v]) => fd.append(k, String(v)));
      fd.append('image[]', blob, 'reference.' + (type.split('/')[1] || 'png'));
      r = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd
      });
    } else {
      r = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(common)
      });
    }

    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status).json({ error: ((data.error && data.error.message) || 'OpenAI ตอบกลับผิดพลาด') + ` (โมเดล: ${modelName})` });
    const b64 = data.data && data.data[0] && data.data[0].b64_json;
    if (!b64) return res.status(502).json({ error: 'ไม่ได้รับรูปจาก OpenAI' });
    return res.status(200).json({ b64, format: isDalle ? 'png' : common.output_format, chroma });
  } catch (e) {
    return res.status(500).json({ error: e.message || 'เกิดข้อผิดพลาด' });
  }
};
