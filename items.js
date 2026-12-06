// items.js — ระบบไอเทมกลางสำหรับทุกเกม
// วิธีใช้ในเกม: applyItems(gameId, { ชื่อเอฟเฟกต์: () => ทำอะไรกับตัวแปรของเกม })
// เรียกครั้งเดียวตอนเริ่มเกม (และตอนเริ่มใหม่) หลังตั้งค่าตัวแปรเริ่มต้นแล้ว
// รูปแบบเอฟเฟกต์ที่เก็บในช่อง item_effect:  รหัส[:ค่า][@ไฟล์เกม1,ไฟล์เกม2]
//   เช่น "TIME_20@multiply_shooter.html,Math Game.html"  หรือ  "EXP_BONUS:10"  (ไม่มี @ = ทุกเกม)
// รหัสที่รองรับ: TIME_20 (ช่วยเรื่องเวลา) · HP_50 (ช่วยชีวิต/โล่) · EXP_BONUS:N (โบนัส EXP +N%)
function sqParseEffect(raw) {
    raw = String(raw || '');
    const at = raw.indexOf('@');
    const head = at >= 0 ? raw.slice(0, at) : raw;
    const games = at >= 0 ? raw.slice(at + 1).split(',').map(s => s.trim()).filter(Boolean) : [];
    const c = head.indexOf(':');
    let code = (c >= 0 ? head.slice(0, c) : head).trim();
    if (code === 'TIME') code = 'TIME_20'; else if (code === 'HP') code = 'HP_50'; // ชื่อย่อที่ครูอาจพิมพ์เอง
    return { code, value: c >= 0 ? Number(head.slice(c + 1)) || 0 : 0, games };
}
// ไอเทมชิ้นนี้มีผลกับเกมหน้านี้ไหม (เทียบด้วยชื่อไฟล์เกม; รองรับของเก่าที่เลือกเกมเดียวด้วย uuid)
function sqItemApplies(item, gameId) {
    const file = decodeURIComponent(location.pathname.split('/').pop() || '');
    const p = sqParseEffect(item.effect);
    let targets = p.games.slice();
    if (item.target_game) {
        targets.push(item.target_game);
        try { const m = JSON.parse(localStorage.getItem('sq_games_map') || '{}'); if (m[item.target_game]) targets.push(m[item.target_game]); } catch (e) { }
    }
    if (!targets.length) return true; // ว่าง = ใช้ได้ทุกเกม
    return targets.some(x => x === file || x === file.replace(/\.html$/i, '') || x === gameId);
}
function applyItems(gameId, effects) {
    let student = null;
    try {
        student = JSON.parse(localStorage.getItem('schoolquest_student'));
    } catch (e) { return; }

    const items = (student && student.equipped_items) || [];
    items.forEach(item => {
        if (!sqItemApplies(item, gameId)) return;
        const p = sqParseEffect(item.effect);
        const run = effects[p.code];
        if (typeof run === 'function') {
            run(p.value);
            console.log('✨ ไอเทมทำงาน:', p.code);
        }
    });
}
// โบนัส EXP จากไอเทมที่สวมใส่ (EXP_BONUS:N) สำหรับเกมหน้านี้
function sqItemExpMul() {
    let mul = 1;
    try {
        const st = JSON.parse(localStorage.getItem('schoolquest_student'));
        ((st && st.equipped_items) || []).forEach(it => {
            const p = sqParseEffect(it.effect);
            if (p.code === 'EXP_BONUS' && p.value > 0 && sqItemApplies(it)) mul += p.value / 100;
        });
    } catch (e) { }
    return mul;
}


// ---------------------------------------------------------------
// resolveGameId: หา id (uuid) ของเกมนี้ในตาราง games
// หน้าศูนย์รวมเกมส่งมาแค่ ?student_id=... ไม่ได้ส่ง game_id มาด้วย
// เกมจึงต้องหา id เองจากชื่อไฟล์ ไม่งั้นบันทึกคะแนนลงตาราง scores ไม่ได้
// (คอลัมน์ game_id เป็น uuid และอ้างอิงตาราง games)
// ---------------------------------------------------------------
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveGameId(client, urlGameId) {
    if (urlGameId && UUID_PATTERN.test(urlGameId)) return urlGameId;
    try {
        const file = decodeURIComponent(location.pathname.split('/').pop() || '');
        const name = file.replace(/\.html$/i, '');
        const { data, error } = await client
            .from('games')
            .select('id')
            .in('game_url', [file, name, file + '.html'])
            .limit(1);
        if (error) throw error;
        if (data && data.length) return data[0].id;
    } catch (e) {
        console.error('หา id ของเกมไม่สำเร็จ:', e);
    }
    return null;
}


// ---------------------------------------------------------------
// ระบบเลเวล → ความยาก / EXP / สายฟ้า (ใช้ร่วมกันทุกเกมและหน้าแดชบอร์ด)
// เลเวล 1-4 = ขั้น 0 | 5-9 = ขั้น 1 | 10-14 = ขั้น 2 | 15-19 = ขั้น 3 | 20+ = ขั้น 4
// สายฟ้าต่อเกม 5,6,7,8,9 | EXP คูณ 1.0,1.25,1.5,1.75,2.0 | ความเร็ว/ความยาก คูณ 1.0,1.1,1.2,1.3,1.4
// ---------------------------------------------------------------
function sqLevelFromXp(totalXp) {
    let xp = Number(totalXp) || 0, level = 1, need = 500, acc = 0;
    while (xp >= acc + need) { acc += need; level++; need = Math.floor(need * 1.2); }
    return level;
}
function sqLevelInfo(totalXp) {
    if (totalXp === undefined) {
        try { totalXp = (JSON.parse(localStorage.getItem('schoolquest_student')) || {}).xp; } catch (e) { totalXp = 0; }
    }
    // ค่าจากศูนย์ตั้งค่าระบบในหน้าแอดมิน (หน้า dashboard เก็บสำเนาไว้ใน sq_settings)
    let L = { tierEvery: 5, baseEnergy: 5, energyStep: 1, maxTier: 4, xpStep: 0.25, diffStep: 0.1 };
    try { L = Object.assign(L, (JSON.parse(localStorage.getItem('sq_settings') || '{}') || {}).level || {}); } catch (e) { }
    const level = sqLevelFromXp(totalXp);
    const tier = Math.min(L.maxTier, Math.floor((level - 1) / Math.max(1, L.tierEvery)));
    // โบนัส EXP จากแพตช์ (ตั้งในแอดมิน): ช่วงหลังอัปเดตเสร็จ
    let bonus = 1;
    try {
        const P = JSON.parse(localStorage.getItem('sq_patch') || 'null');
        if (P && P.on !== false && P.at && P.bonusPct) {
            const live = +new Date(P.at) + (P.durMin == null ? 20 : P.durMin) * 60000, now = Date.now();
            if (now >= live && now < live + (P.bonusMin == null ? 60 : P.bonusMin) * 60000) bonus = 1 + P.bonusPct / 100;
        }
    } catch (e) { }
    return {
        level, tier,
        energyCost: Math.round(L.baseEnergy + L.energyStep * tier),
        xpMul: (1 + L.xpStep * tier) * bonus * sqItemExpMul(),
        diff: 1 + L.diffStep * tier
    };
}


// ---------------------------------------------------------------
// sqAwardRewards: ให้ EXP และเหรียญหลังจบเกม (ใช้สูตรเดียวกับเกมอื่น)
// EXP = คะแนน × ตัวคูณของเกม × โบนัสเลเวล, เหรียญ = คะแนน ÷ ตัวหารของเกม
// subjectField เช่น 'xp_math', 'xp_health' (เว้นว่างได้)
// ---------------------------------------------------------------
async function sqAwardRewards(client, studentId, realGameId, score, subjectField) {
    if (!client || !studentId) return null;
    let xpMultiplier = 1, coinDivisor = 10;
    try {
        const { data: g } = await client.from('games').select('reward_xp_multiplier, reward_coin_divisor').eq('id', realGameId).maybeSingle();
        if (g) { xpMultiplier = Number(g.reward_xp_multiplier) || 1; coinDivisor = Number(g.reward_coin_divisor) || 10; }
    } catch (e) { }
    const earnedXP = Math.round((Number(score) || 0) * xpMultiplier * sqLevelInfo().xpMul);
    const earnedCoins = Math.floor((Number(score) || 0) / coinDivisor);
    const { data: st, error } = await client.from('students').select('*').eq('id', studentId).single();
    if (error) throw error;
    const upd = { xp: (st.xp || 0) + earnedXP, coins: (st.coins || 0) + earnedCoins };
    if (subjectField && subjectField in st) upd[subjectField] = (st[subjectField] || 0) + earnedXP;
    const { error: e2 } = await client.from('students').update(upd).eq('id', studentId);
    if (e2) throw e2;
    try {
        const local = JSON.parse(localStorage.getItem('schoolquest_student') || 'null');
        if (local && local.id === studentId) localStorage.setItem('schoolquest_student', JSON.stringify(Object.assign(local, upd)));
    } catch (e) { }
    return { xp: earnedXP, coins: earnedCoins };
}
