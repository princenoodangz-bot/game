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
