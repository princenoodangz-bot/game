// items.js — ระบบไอเทมกลางสำหรับทุกเกม
// วิธีใช้ในเกม: applyItems(gameId, { ชื่อเอฟเฟกต์: () => ทำอะไรกับตัวแปรของเกม })
// เรียกครั้งเดียวตอนเริ่มเกม (และตอนเริ่มใหม่) หลังตั้งค่าตัวแปรเริ่มต้นแล้ว
// รูปแบบเอฟเฟกต์ที่เก็บในช่อง item_effect:  รหัส[:ค่า][@ไฟล์เกม1,ไฟล์เกม2]
//   เช่น "TIME_20@multiply_shooter.html,Math Game.html"  หรือ  "EXP_BONUS:10"  (ไม่มี @ = ทุกเกม)
// รหัสที่รองรับ: TIME_20 (ช่วยเรื่องเวลา) · HP_50 (ช่วยชีวิต/โล่) · EXP_BONUS:N (โบนัส EXP +N%) · COIN_BONUS:N (โบนัสเหรียญ +N%)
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
// ---------------------------------------------------------------
// โบนัสจากสายตัวละคร × เลเวล (ตัวละคร = ชื่อสินค้าอวตารที่นักเรียนเลือกใช้)
// 10 ขั้นตามเลเวล: 1,5,10,15,20,25,30,35,40,45 → ขั้นที่ 1..10
// exp/coin = % ต่อขั้น | shield/time = เลเวลที่เริ่มได้โล่ / เวลาเพิ่ม
// ---------------------------------------------------------------
const SQ_CLASS_LEVELS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45];
const SQ_BONUS_CAP = 80; // โบนัส EXP / เหรียญ รวมจากสาย + ไอเทม ไม่เกิน +80%
// ผลแบบใหม่ (ใช้ได้ทุกเกม/ทุกหน้า ไม่ผูกกับเกมใดเกมหนึ่ง) cap = เพดานรวมจากสาย + ไอเทม (%)
const SQ_FX = {
    ENERGY_SAVE: { cap: 50, icon: '⚡', th: 'ประหยัดพลังงาน', txt: v => 'ใช้พลังงานต่อเกมน้อยลง ' + v + '%' },
    ENERGY_REGEN: { cap: 100, icon: '🔋', th: 'ฟื้นพลังงานเร็ว', txt: v => 'พลังงานฟื้นเร็วขึ้น ' + v + '%' },
    LUCK_COIN: { cap: 50, icon: '🍀', th: 'โชคลาภ', txt: v => 'มีโอกาส ' + v + '% ที่เหรียญจากเกมคูณ 2' },
    LUCK_EXP: { cap: 50, icon: '✨', th: 'โชค EXP', txt: v => 'มีโอกาส ' + v + '% ที่ EXP จากเกมคูณ 2' },
    GACHA_LUCK: { cap: 60, icon: '🎰', th: 'โชคกล่องสุ่ม', txt: v => 'เพิ่มโอกาสได้ของระดับสูงจากกล่องสุ่ม ' + v + '%' },
    GACHA_DISC: { cap: 40, icon: '🏷️', th: 'ส่วนลดกล่องสุ่ม', txt: v => 'กล่องสุ่มถูกลง ' + v + '%' },
    SHOP_DISC: { cap: 30, icon: '🛒', th: 'ส่วนลดร้านค้า', txt: v => 'ของในร้านถูกลง ' + v + '%' }
};
// คำอธิบายผลของไอเทมเป็นภาษาไทย (ใช้โชว์ในร้านค้า)
function sqFxText(raw) {
    const p = sqParseEffect(raw), f = SQ_FX[p.code];
    if (f && p.value > 0) return f.icon + ' ' + f.txt(p.value);
    return '';
}
// เปอร์เซ็นต์รวมของผลหนึ่งอย่าง = ไอเทมที่สวมใส่ + โบนัสสายตัวละคร (ไม่เกินเพดาน)
function sqBonusPct(code, st) {
    let pct = 0;
    try {
        st = st || JSON.parse(localStorage.getItem('schoolquest_student'));
        pct += (sqClassBonus(st).fx || {})[code] || 0;
        ((st && st.equipped_items) || []).forEach(it => {
            const p = sqParseEffect(it.effect);
            if (p.code === code && p.value > 0 && sqItemApplies(it)) pct += p.value;
        });
    } catch (e) { }
    const cap = (SQ_FX[code] && SQ_FX[code].cap) || 100;
    return Math.max(0, Math.min(cap, pct));
}
const SQ_CLASSES = {
    'นักรบ': { exp: 2, shield: 10, ENERGY_SAVE: 2 },
    'หมอสมุนไพร': { exp: 2, shield: 5, ENERGY_REGEN: 5 },
    'นักเวลา': { coin: 2, time: 10, ENERGY_REGEN: 4 },
    'นักล่าสมบัติ': { coin: 3, LUCK_COIN: 2, GACHA_LUCK: 3 },
    'จอมเวท': { exp: 3, LUCK_EXP: 2.5 },
    'นักธนู': { exp: 1.5, coin: 1.5, SHOP_DISC: 1.5 },
    'นักประดิษฐ์': { exp: 1, time: 5, shield: 20, ENERGY_SAVE: 3 },
    'จอมยุทธ์มังกร': { exp: 2.5, coin: 2.5, shield: 10, time: 20, ENERGY_SAVE: 1.5, LUCK_COIN: 1.5, GACHA_LUCK: 2, SHOP_DISC: 1 }
};
function sqClassBonus(st) {
    const out = { exp: 0, coin: 0, shield: false, time: false, tier: 0, cls: '', fx: {} };
    try {
        st = st || JSON.parse(localStorage.getItem('schoolquest_student'));
        const cls = st && st.character_class, def = SQ_CLASSES[cls];
        if (!def) return out;
        const lv = sqLevelFromXp(st.xp || 0);
        const tier = SQ_CLASS_LEVELS.filter(x => lv >= x).length; // 1..10
        out.cls = cls; out.tier = tier;
        out.exp = (def.exp || 0) * tier; out.coin = (def.coin || 0) * tier;
        out.shield = !!def.shield && lv >= def.shield;
        out.time = !!def.time && lv >= def.time;
        Object.keys(SQ_FX).forEach(k => { if (def[k]) out.fx[k] = def[k] * tier; });
    } catch (e) { }
    return out;
}
// โบนัสเหรียญ (ไอเทม COIN_BONUS:N + สายตัวละคร) เป็นตัวคูณ เช่น 1.25
function sqCoinMul() {
    let pct = sqClassBonus().coin;
    try {
        const st = JSON.parse(localStorage.getItem('schoolquest_student'));
        ((st && st.equipped_items) || []).forEach(it => {
            const p = sqParseEffect(it.effect);
            if (p.code === 'COIN_BONUS' && p.value > 0 && sqItemApplies(it)) pct += p.value;
        });
    } catch (e) { }
    let mul = 1 + Math.min(SQ_BONUS_CAP, pct) / 100;
    // โชคลาภ: มีโอกาสที่เหรียญคูณ 2
    window.sqLuckyCoin = Math.random() * 100 < sqBonusPct('LUCK_COIN');
    if (window.sqLuckyCoin) mul *= 2;
    return mul;
}
function applyItems(gameId, effects) {
    let student = null;
    try {
        student = JSON.parse(localStorage.getItem('schoolquest_student'));
    } catch (e) { return; }

    const items = (student && student.equipped_items) || [];
    const ran = {};
    items.forEach(item => {
        if (!sqItemApplies(item, gameId)) return;
        const p = sqParseEffect(item.effect);
        const run = effects[p.code];
        if (typeof run === 'function') {
            run(p.value);
            ran[p.code] = true;
            console.log('✨ ไอเทมทำงาน:', p.code);
        }
    });
    // โบนัสจากสายตัวละคร (ถ้าไอเทมยังไม่ได้ให้ผลเดียวกัน)
    const cb = sqClassBonus(student);
    if (cb.time && !ran.TIME_20 && typeof effects.TIME_20 === 'function') { effects.TIME_20(0); console.log('✨ สาย ' + cb.cls + ': เวลาเพิ่ม'); }
    if (cb.shield && !ran.HP_50 && typeof effects.HP_50 === 'function') { effects.HP_50(0); console.log('✨ สาย ' + cb.cls + ': โล่'); }
}
// โบนัส EXP จากไอเทมที่สวมใส่ (EXP_BONUS:N) + สายตัวละคร สำหรับเกมหน้านี้
function sqItemExpMul() {
    let pct = sqClassBonus().exp;
    try {
        const st = JSON.parse(localStorage.getItem('schoolquest_student'));
        ((st && st.equipped_items) || []).forEach(it => {
            const p = sqParseEffect(it.effect);
            if (p.code === 'EXP_BONUS' && p.value > 0 && sqItemApplies(it)) pct += p.value;
        });
    } catch (e) { }
    return 1 + Math.min(SQ_BONUS_CAP, pct) / 100;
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
    const luckyXp = Math.random() * 100 < sqBonusPct('LUCK_EXP');
    const earnedXP = Math.round((Number(score) || 0) * xpMultiplier * sqLevelInfo().xpMul * (luckyXp ? 2 : 1));
    const earnedCoins = Math.floor((Number(score) || 0) / coinDivisor * sqCoinMul());
    const luckyCoin = !!window.sqLuckyCoin;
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
    return { xp: earnedXP, coins: earnedCoins, luckyXp, luckyCoin };
}
