/* รายชื่อเกมทั้งหมด — แก้ที่ไฟล์นี้ที่เดียว หน้า games.html และ classroom.html จะอัปเดตเอง
   เพิ่มเกมใหม่: copy 1 บรรทัดด้านล่าง แล้วแก้ค่า
   - title   ชื่อเกม            - desc    คำอธิบายสั้นๆ
   - subject คณิตศาสตร์ | วิทยาศาสตร์ | ภาษาไทย | ทั่วไป
   - grade   เช่น 'ป.5'          - players 1 = เล่นคนเดียว, 2 = แข่งกันได้ 2–4 คน (เกม _duel)
   - url     ชื่อไฟล์เกมในรีโปนี้  - cover   ไฟล์ภาพใน covers/ (ไม่มีใช้ covers/default.svg)
   - score   true = เกมบันทึกคะแนนลง SchoolQuest (ต้องเข้าผ่านหน้าล็อกอิน) */
const GAMES = [
  { title:'ศึกร้อยละ', desc:'แข่งกันตอบโจทย์ร้อยละ: หาร้อยละ เศษส่วน/ทศนิยม ส่วนลด',
    subject:'คณิตศาสตร์', grade:'ป.5–ป.6', players:2, url:'percent_duel.html', cover:'covers/percent_duel.svg', score:false },
  { title:'ศึกมุม', desc:'แข่งกันรู้จักชนิดของมุม ประมาณมุม และคำนวณหามุม',
    subject:'คณิตศาสตร์', grade:'ป.5–ป.6', players:2, url:'angle_duel.html', cover:'covers/angle_duel.svg', score:false },
  { title:'ศึกอ่านไม้โปรแทรกเตอร์', desc:'แข่งกันอ่านค่ามุมจากไม้โปรแทรกเตอร์ ดูให้ถูกว่านับจากด้านไหน',
    subject:'คณิตศาสตร์', grade:'ป.5–ป.6', players:2, url:'protractor_read_duel.html', cover:'covers/protractor_read_duel.svg', score:false },
  { title:'ศึกวัดมุม', desc:'แข่งกันลากเส้นให้ได้มุมตามโจทย์ด้วยไม้โปรแทรกเตอร์',
    subject:'คณิตศาสตร์', grade:'ป.5–ป.6', players:2, url:'protractor_measure_duel.html', cover:'covers/protractor_measure_duel.svg', score:false },
  { title:'ศึกคณิตศาสตร์ รวมมิตร', desc:'รวมร้อยละ มุม และไม้โปรแทรกเตอร์ในเกมเดียว',
    subject:'คณิตศาสตร์', grade:'ป.5–ป.6', players:2, url:'mathduel.html', cover:'covers/mathduel.svg', score:false },
  { title:'ลูกโป่งรวมร้อย', desc:'เกมคณิตศาสตร์ ป.5 (Math Game)',
    subject:'คณิตศาสตร์', grade:'ป.5', players:1, url:'Math Game.html', cover:'covers/math.svg', score:true },
  { title:'นกน้อยนักคำนวณ', desc:'ช่วยนกน้อยบินผ่านด่านด้วยการคำนวณ',
    subject:'คณิตศาสตร์', grade:'ป.5', players:1, url:'little_bird_math_p5.html', cover:'covers/bird.svg', score:true },
  { title:'เบ็ดแม่เหล็กจอมพลัง', desc:'เศษส่วนกับเบ็ดแม่เหล็ก',
    subject:'คณิตศาสตร์', grade:'ป.5', players:1, url:'magnet_fractions.html', cover:'covers/magnet.svg', score:false },
  { title:'ยานยิงคูณเลข', desc:'ยิงคำตอบการคูณให้ถูกต้อง',
    subject:'คณิตศาสตร์', grade:'', players:1, url:'multiply_shooter.html', cover:'covers/shooter.svg', score:true },
  { title:'สัตว์เลี้ยงพิกเซลตั้งเวลา', desc:'ตั้งนาฬิกาให้ตรงเวลาให้น้องโมจิ',
    subject:'คณิตศาสตร์', grade:'', players:1, url:'pixel_pet_clock.html', cover:'covers/clock.svg', score:true },
  { title:'กระโดดข้ามท้องนา 3 มิติ', desc:'เกมวิทยาศาสตร์ ป.6',
    subject:'วิทยาศาสตร์', grade:'ป.6', players:1, url:'farm_jump_science.html', cover:'covers/farm.svg', score:false },
  { title:'ลูกแก้วกลิ้งเขาวงกตเอียง 3 มิติ', desc:'เกมวิทยาศาสตร์ ป.5',
    subject:'วิทยาศาสตร์', grade:'ป.5', players:1, url:'ลูกแก้วกลิ้งเขาวงกตเอียง 3 มิติ.html', cover:'covers/maze.svg', score:false },
  { title:'วิ่งตะลุยด่านสะกดคำ 3 มิติ', desc:'วิ่งเก็บตัวอักษรสะกดคำ',
    subject:'ภาษาไทย', grade:'ป.5', players:1, url:'วิ่งตะลุยด่านสะกดคำ 3 มิติ.html', cover:'covers/runner.svg', score:true },
  { title:'Heart Defender: ภารกิจพิทักษ์หัวใจ', desc:'ป้องกันหัวใจจากศัตรู',
    subject:'ทั่วไป', grade:'', players:1, url:'heart_defender_game.html', cover:'covers/heart.svg', score:true },
  { title:'ซอมสี', desc:'เกมยิงพิกเซลคณิต ป.5',
    subject:'คณิตศาสตร์', grade:'ป.5', players:1, url:'zomcolor.html', cover:'covers/default.svg', score:true },
  { title:'ตลาดนัดจัดให้พอดี', desc:'ซื้อของให้ครบพอดีงบ สู้บอท / 2 คนออนไลน์',
    subject:'คณิตศาสตร์', grade:'ป.5', players:1, url:'market_shopping.html', cover:'covers/default.svg', score:true },
];
