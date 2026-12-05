/* ไอเท็มพิกเซลของดันเจี้ยน: ใช้ทั้งในฉาก 3D (ก้อนสี่เหลี่ยม) และไอคอนในเมนู (SVG) */
window.DG_ITEMS = {
  bolt: {
    name: 'โจมตีแรง ×2', desc: 'ข้อถัดไปที่ตอบถูก โจมตีแรง 2 เท่า', color: 0xf5c518,
    map: { X: '#f5c518', W: '#fff8dc', O: '#b38600' },
    rows: ['....XX.', '...XXW.', '..XXX..', '.XXXXXO', '...XXO.', '..XXO..', '.XXO...', '.XO....']
  },
  bomb: {
    name: 'ระเบิด', desc: 'ลดเลือดบอสทันที 12%', color: 0xe8691a,
    map: { D: '#2b313a', W: '#a3acba', O: '#8b5a2b', Y: '#ffe066' },
    rows: ['.....Y.', '....OY.', '....O..', '..DDDD.', '.DWDDDD', '.DWDDDD', '.DDDDDD', '..DDDD.']
  },
  heart: {
    name: 'ฟื้นพลังทีม', desc: 'เพิ่มพลังทีม 25', color: 0xe03545,
    map: { X: '#e03545', W: '#ffc9cc', D: '#7a1620' },
    rows: ['.XX.XX.', 'XWXXXXX', 'XXXXXXX', 'XXXXXXD', '.XXXXD.', '..XXD..', '...D...']
  },
  shield: {
    name: 'โล่กันบอส', desc: 'กันการโจมตีของบอส 1 ครั้ง', color: 0x2a85d6,
    map: { X: '#2a85d6', W: '#ffffff', D: '#123a6b' },
    rows: ['DDDDDDD', 'XXXWXXX', 'XWWWWWX', 'XXXWXXX', '.XXWXXD', '..XXXD.', '...D...']
  },
  ice: {
    name: 'แช่แข็งบอส', desc: 'ยืดเวลาก่อนบอสโจมตี 6 วินาที', color: 0x5fd9cf,
    map: { W: '#9ad4ff', C: '#e6f7ff', T: '#5fd9cf' },
    rows: ['...C...', '.T.W.T.', '..TWT..', 'CWWCWWC', '..TWT..', '.T.W.T.', '...C...']
  }
};
window.DG_ITEM_TYPES = Object.keys(window.DG_ITEMS);
// ไอคอนพิกเซลแบบ SVG (ใช้ในเมนู/ข้อความ)
window.dgItemSvg = function (type, px) {
  const d = window.DG_ITEMS[type]; if (!d) return '';
  const h = d.rows.length, w = d.rows[0].length; let r = '';
  d.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${d.map[ch]}"/>`; }));
  return `<svg width="${px || 28}" height="${(px || 28) * h / w}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="vertical-align:middle">${r}</svg>`;
};
