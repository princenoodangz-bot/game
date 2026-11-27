// items.js — ระบบไอเทมกลางสำหรับทุกเกม
// วิธีใช้ในเกม: applyItems(gameId, { ชื่อเอฟเฟกต์: () => ทำอะไรกับตัวแปรของเกม })
// เรียกครั้งเดียวตอนเริ่มเกม (และตอนเริ่มใหม่) หลังตั้งค่าตัวแปรเริ่มต้นแล้ว
function applyItems(gameId, effects) {
    let student = null;
    try {
        student = JSON.parse(localStorage.getItem('schoolquest_student'));
    } catch (e) { return; }

    const items = (student && student.equipped_items) || [];
    items.forEach(item => {
        // target_game ว่าง = ใช้ได้ทุกเกม
        if (item.target_game !== '' && item.target_game !== gameId) return;
        const run = effects[item.effect];
        if (typeof run === 'function') {
            run();
            console.log('✨ ไอเทมทำงาน:', item.effect);
        }
    });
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
