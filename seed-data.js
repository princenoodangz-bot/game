// seed-data.js — ชุดตัวละคร ไอเทม สัตว์เลี้ยง พื้นหลัง และกล่องสุ่มเริ่มต้น (ใช้กับปุ่ม "นำเข้าชุดเริ่มต้น" ในแอดมิน)
// ผลของสายตัวละครอยู่ใน items.js (SQ_CLASSES) — ถ้าแก้ตัวเลขโบนัสให้แก้ทั้งสองที่
(function () {
  const LEVELS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45];
  // ระดับความอัปเกรดของชุดตามขั้น (ใช้กับทุกสาย)
  const TIER = [
    'simple beginner outfit, no accessories',
    'basic gear with a small badge',
    'improved gear with colored trim and a short cape',
    'stronger gear with glowing accents',
    'elite gear with a bright aura around the body',
    'heroic gear with a flowing cape and glowing patterns',
    'master gear with shining gold details and floating light particles',
    'champion gear with a big glowing emblem and energy swirling around',
    'legendary gear with small wings of light and a strong aura',
    'mythic ultimate gear, golden crown, large wings of light, brilliant aura, the most impressive look'
  ];
  const CLASSES = [
    { name: 'นักรบ', look: 'brave warrior kid with sword and shield, red and silver armor',
      titles: ['ทหารฝึกหัด', 'พลดาบน้อย', 'อัศวินหนุ่ม', 'อัศวินเกราะเหล็ก', 'ผู้พิทักษ์', 'จอมทัพ', 'วีรบุรุษ', 'ราชาอัศวิน', 'เทพสงคราม', 'จอมทัพผู้ไร้พ่าย'] },
    { name: 'หมอสมุนไพร', look: 'kind herbalist healer kid with a leaf staff, green robes and a herb pouch',
      titles: ['เด็กเก็บสมุนไพร', 'ผู้ช่วยหมอ', 'หมอยาน้อย', 'หมอสมุนไพร', 'ผู้เยียวยา', 'หมอหลวง', 'นักบุญแห่งป่า', 'ผู้ปลุกชีวิต', 'เทพฟื้นฟู', 'หมอเทวา'] },
    { name: 'นักเวลา', look: 'time keeper kid holding a glowing hourglass, blue and silver clock-themed outfit',
      titles: ['เด็กนาฬิกา', 'ผู้เฝ้าเวลา', 'นักจับเวลา', 'ผู้บิดเวลา', 'จอมเวลา', 'ผู้หยุดเวลา', 'เจ้าแห่งนาที', 'ผู้ควบคุมกาล', 'ผู้พิทักษ์กาลเวลา', 'เจ้าแห่งกาลเวลา'] },
    { name: 'นักล่าสมบัติ', look: 'treasure hunter kid with a gold coin bag, explorer hat, brown leather outfit and a map',
      titles: ['เด็กหาเหรียญ', 'นักสำรวจน้อย', 'นักขุดสมบัติ', 'นักล่าสมบัติ', 'จอมสำรวจ', 'เศรษฐีผจญภัย', 'ราชาสมบัติ', 'เจ้าขุมทรัพย์', 'จอมโจรผู้ใจดี', 'ราชาแห่งขุมทรัพย์'] },
    { name: 'จอมเวท', look: 'young wizard kid with a magic staff and pointed hat, purple starry robes',
      titles: ['เด็กฝึกเวท', 'ศิษย์พ่อมด', 'จอมเวทน้อย', 'จอมเวท', 'จอมเวทดารา', 'อาจารย์เวท', 'จอมเวทอาวุโส', 'มหาจอมเวท', 'เทพเวท', 'จอมเวทผู้ยิ่งใหญ่'] },
    { name: 'นักธนู', look: 'agile archer kid with a bow and quiver, green hood and light leather outfit',
      titles: ['เด็กหัดยิง', 'พลธนูน้อย', 'นักธนูป่า', 'นักธนูแม่นยำ', 'ผู้พิชิตเป้า', 'จอมธนู', 'ธนูเหยี่ยว', 'เจ้าแห่งธนู', 'ธนูเทพ', 'จอมธนูแห่งดวงดาว'] },
    { name: 'นักประดิษฐ์', look: 'inventor kid with goggles, a wrench and a small gadget backpack, orange and steel outfit',
      titles: ['เด็กช่างคิด', 'ผู้ช่วยช่าง', 'ช่างประดิษฐ์น้อย', 'นักประดิษฐ์', 'วิศวกรน้อย', 'จอมกลไก', 'ช่างเอกแห่งยุค', 'อัจฉริยะนักประดิษฐ์', 'เจ้าแห่งเครื่องกล', 'มหาอัจฉริยะ'] },
    { name: 'จอมยุทธ์มังกร', look: 'legendary dragon martial artist kid, golden and red dragon-scale outfit, small dragon horns and a dragon-head fist glove',
      titles: ['ศิษย์สำนักมังกร', 'ลูกมังกรน้อย', 'นักสู้เกล็ดมังกร', 'จอมยุทธ์หนุ่ม', 'จอมยุทธ์มังกรเขียว', 'จอมยุทธ์มังกรแดง', 'ผู้ขี่มังกร', 'ราชามังกร', 'เทพมังกร', 'จอมยุทธ์มังกรสวรรค์'] }
  ];
  const skins = [];
  CLASSES.forEach(c => LEVELS.forEach((lv, k) => skins.push({
    character_class: c.name, level: lv, title: c.titles[k],
    image_prompt: `${c.look}; ${TIER[k]}; level ${lv}`
  })));

  // type: item=ไอเทมช่วย, pet=สัตว์เลี้ยง, theme=พื้นหลัง, avatar=ตัวละคร
  const I = (name, type, rarity, price, effect, desc, prompt, icon) => ({ item_name: name, item_type: type, rarity, price_coins: price, item_effect: effect, description: desc, image_prompt: prompt, image_icon: icon || '🎁' });
  const items = [
    // ตัวละคร (ชื่อต้องตรงกับชื่อสายใน SQ_CLASSES)
    I('หมอสมุนไพร', 'avatar', 'common', 2000, '', 'สายหมอ ได้โล่ตั้งแต่ Lv.5 และ EXP เพิ่มตามเลเวล', 'kind herbalist healer kid with a leaf staff, green robes, herb pouch', '🌿'),
    I('นักเวลา', 'avatar', 'rare', 2500, '', 'สายนักเวลา ได้เวลาเพิ่มตั้งแต่ Lv.10 และเหรียญเพิ่มตามเลเวล', 'time keeper kid holding a glowing hourglass, blue and silver outfit', '⏱️'),
    I('นักล่าสมบัติ', 'avatar', 'rare', 3500, '', 'สายนักล่าสมบัติ เหรียญเพิ่มตามเลเวล', 'treasure hunter kid with gold coin bag, explorer hat, brown leather outfit', '💰'),
    I('จอมเวท', 'avatar', 'epic', 4500, '', 'สายจอมเวท EXP เพิ่มตามเลเวล', 'young wizard kid with magic staff and pointed hat, purple starry robes', '🔮'),
    I('นักธนู', 'avatar', 'epic', 6000, '', 'สายนักธนู EXP และเหรียญเพิ่มตามเลเวล', 'agile archer kid with a bow and quiver, green hood', '🏹'),
    I('นักประดิษฐ์', 'avatar', 'epic', 7000, '', 'สายนักประดิษฐ์ เวลาเพิ่มตั้งแต่ Lv.5 และโล่ตั้งแต่ Lv.20', 'inventor kid with goggles, wrench and gadget backpack, orange outfit', '🔧'),
    I('จอมยุทธ์มังกร', 'avatar', 'legendary', 15000, '', 'สายตำนาน EXP และเหรียญเพิ่ม มีโล่ Lv.10 และเวลาเพิ่ม Lv.20', 'legendary dragon martial artist kid, golden and red dragon-scale outfit', '🐉'),
    // ไอเทมช่วย
    I('นาฬิกาทราย', 'item', 'common', 600, 'TIME_20', 'ได้เวลาเพิ่มในเกมที่มีจับเวลา', 'a golden hourglass with glowing sand', '⏳'),
    I('โล่ไม้', 'item', 'common', 600, 'HP_50', 'ได้โล่กันพลาดในเกมที่มีหัวใจ/เลือด', 'a sturdy round wooden shield', '🛡️'),
    I('หนังสือเก่า', 'item', 'common', 800, 'EXP_BONUS:5', 'EXP +5%', 'an old brown leather book with a ribbon', '📖'),
    I('กระปุกออมสิน', 'item', 'common', 800, 'COIN_BONUS:5', 'เหรียญ +5%', 'a cute pink piggy bank with coins', '🐷'),
    I('หนังสือวิเศษ', 'item', 'rare', 2000, 'EXP_BONUS:10', 'EXP +10%', 'a glowing blue magic book with sparkles', '📘'),
    I('ถุงเหรียญทอง', 'item', 'rare', 2000, 'COIN_BONUS:10', 'เหรียญ +10%', 'a bulging sack of gold coins tied with a ribbon', '💰'),
    I('ปากกาทองคำ', 'item', 'rare', 3000, 'EXP_BONUS:15', 'EXP +15%', 'a shining golden fountain pen', '🖋️'),
    I('กระเป๋าเงินหนัง', 'item', 'rare', 3000, 'COIN_BONUS:15', 'เหรียญ +15%', 'a fancy leather wallet overflowing with gold coins', '👛'),
    I('แว่นนักปราชญ์', 'item', 'epic', 6000, 'EXP_BONUS:20', 'EXP +20%', 'wise scholar glasses with glowing lenses', '👓'),
    I('กระเป๋าสมบัติ', 'item', 'epic', 6000, 'COIN_BONUS:20', 'เหรียญ +20%', 'an ornate treasure chest bag full of jewels', '🧰'),
    I('มงกุฎปราชญ์', 'item', 'legendary', 18000, 'EXP_BONUS:30', 'EXP +30%', 'a golden sage crown with glowing blue gems and rays of light', '👑'),
    I('เหรียญมังกรทอง', 'item', 'legendary', 18000, 'COIN_BONUS:30', 'เหรียญ +30%', 'a giant golden dragon coin with a dragon engraved, glowing', '🪙'),
    // สัตว์เลี้ยง
    I('ลูกแมว', 'pet', 'common', 1200, 'EXP_BONUS:5', 'EXP +5%', 'a cute fluffy kitten sitting', '🐱'),
    I('ลูกหมา', 'pet', 'common', 1200, 'COIN_BONUS:5', 'เหรียญ +5%', 'a cute happy puppy sitting', '🐶'),
    I('กระต่าย', 'pet', 'common', 1200, 'EXP_BONUS:5', 'EXP +5%', 'a cute white bunny with long ears', '🐰'),
    I('นกฮูก', 'pet', 'rare', 3500, 'EXP_BONUS:10', 'EXP +10%', 'a wise little owl with big round eyes', '🦉'),
    I('แพนด้าน้อย', 'pet', 'rare', 3500, 'COIN_BONUS:10', 'เหรียญ +10%', 'a chubby baby panda holding a bamboo', '🐼'),
    I('มังกรน้อย', 'pet', 'epic', 8000, 'COIN_BONUS:15', 'เหรียญ +15%', 'a cute friendly baby dragon with small wings', '🐲'),
    I('จิ้งจอกเก้าหาง', 'pet', 'epic', 10000, 'EXP_BONUS:20', 'EXP +20%', 'a magical nine-tailed fox with glowing tails', '🦊'),
    I('ยูนิคอร์น', 'pet', 'epic', 12000, 'COIN_BONUS:20', 'เหรียญ +20%', 'a magical unicorn with a rainbow mane and golden horn', '🦄'),
    I('ฟีนิกซ์', 'pet', 'legendary', 30000, 'EXP_BONUS:30', 'EXP +30%', 'a majestic phoenix bird made of golden fire', '🔥'),
    I('เต่ามังกรทอง', 'pet', 'legendary', 30000, 'COIN_BONUS:30', 'เหรียญ +30%', 'a golden dragon turtle with a jeweled shell', '🐢'),
    // ไอเทมช่วยเพิ่มเติม (สวมใส่ / อาวุธ / ของช่วย / ของสะสม)
    I('รองเท้าวิ่ง', 'item', 'common', 700, 'TIME_20', 'ได้เวลาเพิ่มในเกมที่มีจับเวลา', 'a pair of cute red running sneakers with wings on the sides', '👟'),
    I('หมวกนักเรียน', 'item', 'common', 700, 'HP_50', 'ได้โล่กันพลาดในเกมที่มีหัวใจ/เลือด', 'a neat blue student cap with a small badge', '🎓'),
    I('ดินสอสีทอง', 'item', 'common', 900, 'EXP_BONUS:5', 'EXP +5%', 'a shiny golden pencil with a star on top', '✏️'),
    I('เหรียญนำโชค', 'item', 'common', 900, 'COIN_BONUS:5', 'เหรียญ +5%', 'a lucky four-leaf clover coin, green and gold', '🍀'),
    I('แหวนปัญญา', 'item', 'rare', 2500, 'EXP_BONUS:10', 'EXP +10%', 'a silver ring with a glowing blue gem', '💍'),
    I('กำไลทองนำโชค', 'item', 'rare', 2500, 'COIN_BONUS:10', 'เหรียญ +10%', 'a golden bracelet with small coin charms', '📿'),
    I('ดาบไม้เวทย์', 'item', 'rare', 2800, 'HP_50', 'ได้โล่กันพลาดในเกมที่มีหัวใจ/เลือด', 'a wooden training sword with glowing blue runes', '🗡️'),
    I('นาฬิกาพกโบราณ', 'item', 'rare', 2800, 'TIME_20', 'ได้เวลาเพิ่มในเกมที่มีจับเวลา', 'an antique golden pocket watch with a chain', '⌚'),
    I('แผนที่สมบัติ', 'item', 'rare', 3200, 'COIN_BONUS:15', 'เหรียญ +15%', 'an old treasure map scroll with a red X', '🗺️'),
    I('โคมไฟวิเศษ', 'item', 'rare', 3200, 'EXP_BONUS:15', 'EXP +15%', 'a magic genie oil lamp with blue smoke', '🪔'),
    I('สร้อยคริสตัล', 'item', 'epic', 6500, 'EXP_BONUS:20', 'EXP +20%', 'a necklace with a large glowing purple crystal pendant', '🔮'),
    I('เกราะอัศวิน', 'item', 'epic', 6500, 'HP_50', 'ได้โล่กันพลาดในเกมที่มีหัวใจ/เลือด', 'a shiny knight chest armor with a red plume', '🛡️'),
    I('ธนูทองคำ', 'item', 'epic', 7500, 'COIN_BONUS:25', 'เหรียญ +25%', 'a golden longbow with gem decorations', '🏹'),
    I('หมวกจอมเวท', 'item', 'epic', 8000, 'EXP_BONUS:25', 'EXP +25%', 'a tall purple wizard hat with stars and a moon', '🧙'),
    I('ถ้วยรางวัลทอง', 'item', 'epic', 9000, 'COIN_BONUS:25', 'เหรียญ +25%', 'a big golden champion trophy cup with a star', '🏆'),
    I('ดาบมังกรเพลิง', 'item', 'legendary', 22000, 'EXP_BONUS:35', 'EXP +35%', 'a legendary sword with a dragon-shaped hilt wrapped in flames', '⚔️'),
    I('มงกุฎเพชรจักรพรรดิ', 'item', 'legendary', 25000, 'COIN_BONUS:35', 'เหรียญ +35%', 'an emperor crown covered in diamonds and rubies', '💎'),
    I('คทาจักรวาล', 'item', 'legendary', 30000, 'EXP_BONUS:40', 'EXP +40%', 'a cosmic magic scepter with a swirling galaxy orb', '🪄'),
    I('ไข่มังกรทอง', 'item', 'legendary', 35000, 'COIN_BONUS:40', 'เหรียญ +40%', 'a giant golden dragon egg with glowing cracks', '🥚'),
    // สัตว์เลี้ยงเพิ่มเติม
    I('แฮมสเตอร์', 'pet', 'common', 1200, 'COIN_BONUS:5', 'เหรียญ +5%', 'a tiny cute hamster holding a seed', '🐹'),
    I('ลูกเป็ดเหลือง', 'pet', 'common', 1500, 'EXP_BONUS:5', 'EXP +5%', 'a fluffy yellow duckling', '🦆'),
    I('หมาป่าน้อย', 'pet', 'rare', 4000, 'EXP_BONUS:10', 'EXP +10%', 'a cute baby wolf with silver fur', '🐺'),
    I('เพนกวินจักรพรรดิ', 'pet', 'rare', 4500, 'COIN_BONUS:10', 'เหรียญ +10%', 'a cute baby emperor penguin with a scarf', '🐧'),
    I('เสือขาวเวทมนตร์', 'pet', 'epic', 14000, 'EXP_BONUS:25', 'EXP +25%', 'a magical white tiger cub with glowing blue stripes', '🐯'),
    I('มังกรสายฟ้า', 'pet', 'legendary', 40000, 'COIN_BONUS:35', 'เหรียญ +35%', 'a majestic lightning dragon crackling with golden electricity', '⚡'),
    // ไอเทมผลหลากหลาย (พลังงาน / โชค / ส่วนลด)
    I('แบตเตอรี่สำรอง', 'item', 'common', 800, 'ENERGY_SAVE:5', 'ใช้พลังงานต่อเกมน้อยลง 5%', 'a small yellow battery with a lightning bolt', '🔋'),
    I('ชาสมุนไพรชูกำลัง', 'item', 'common', 900, 'ENERGY_REGEN:10', 'พลังงานฟื้นเร็วขึ้น 10%', 'a cute steaming herbal tea cup with green leaves', '🍵'),
    I('คูปองร้านค้า', 'item', 'common', 1000, 'SHOP_DISC:3', 'ของในร้านถูกลง 3%', 'a small paper discount coupon with a percent sign', '🎫'),
    I('ลูกเต๋าโชคดี', 'item', 'rare', 2800, 'LUCK_COIN:8', 'มีโอกาส 8% ที่เหรียญจากเกมคูณ 2', 'a pair of golden lucky dice with clovers', '🎲'),
    I('ตาแห่งโชค', 'item', 'rare', 3000, 'GACHA_LUCK:10', 'เพิ่มโอกาสได้ของระดับสูงจากกล่องสุ่ม 10%', 'a mystical blue evil-eye charm amulet glowing', '🧿'),
    I('คูปองกล่องสุ่ม', 'item', 'rare', 2600, 'GACHA_DISC:5', 'กล่องสุ่มถูกลง 5%', 'a golden ticket coupon for a gift box with a percent mark', '🎟️'),
    I('เครื่องชาร์จพลังงาน', 'item', 'rare', 3200, 'ENERGY_SAVE:10', 'ใช้พลังงานต่อเกมน้อยลง 10%', 'a cute portable charger gadget with lightning', '🔌'),
    I('สมุดแต้มร้านค้า', 'item', 'rare', 3500, 'SHOP_DISC:6', 'ของในร้านถูกลง 6%', 'a stamp card booklet with gold stars and a shop emblem', '📒'),
    I('ดาวนำโชค', 'item', 'epic', 7500, 'LUCK_EXP:15', 'มีโอกาส 15% ที่ EXP จากเกมคูณ 2', 'a glowing shooting star charm with sparkles', '🌠'),
    I('เกือกม้าทองคำ', 'item', 'epic', 8000, 'LUCK_COIN:15', 'มีโอกาส 15% ที่เหรียญจากเกมคูณ 2', 'a shiny golden horseshoe with gems', '🧲'),
    I('เข็มทิศมหาสมบัติ', 'item', 'epic', 8500, 'GACHA_LUCK:20', 'เพิ่มโอกาสได้ของระดับสูงจากกล่องสุ่ม 20%', 'an ornate golden compass with a glowing needle', '🧭'),
    I('แกนพลังงานเอเทอร์', 'item', 'epic', 9000, 'ENERGY_SAVE:20', 'ใช้พลังงานต่อเกมน้อยลง 20%', 'a floating blue energy core crystal with rings', '⚛️'),
    I('บัตรสมาชิกวีไอพี', 'item', 'epic', 9500, 'SHOP_DISC:12', 'ของในร้านถูกลง 12%', 'a shiny gold VIP membership card with a crown', '💳'),
    I('ใบโคลเวอร์ทองคำ', 'item', 'legendary', 26000, 'LUCK_COIN:30', 'มีโอกาส 30% ที่เหรียญจากเกมคูณ 2', 'a giant four-leaf clover made of pure gold with sparkles', '☘️'),
    I('ลูกบอลสุดยอดโชค', 'item', 'legendary', 28000, 'GACHA_LUCK:35', 'เพิ่มโอกาสได้ของระดับสูงจากกล่องสุ่ม 35%', 'a rainbow fortune crystal ball with golden stars inside', '🎱'),
    I('นาฬิกาพลังไม่รู้จบ', 'item', 'legendary', 24000, 'ENERGY_REGEN:60', 'พลังงานฟื้นเร็วขึ้น 60%', 'an infinity-symbol golden clock with glowing gears', '♾️'),
    I('แมวกวักนำโชค', 'pet', 'rare', 4200, 'LUCK_COIN:10', 'มีโอกาส 10% ที่เหรียญจากเกมคูณ 2', 'a cute white lucky beckoning cat with a golden coin', '😺'),
    I('กบทองคำ', 'pet', 'epic', 11000, 'SHOP_DISC:8', 'ของในร้านถูกลง 8%', 'a cute golden frog sitting on a coin', '🐸'),
    I('หิ่งห้อยเรืองแสง', 'pet', 'epic', 11000, 'ENERGY_REGEN:30', 'พลังงานฟื้นเร็วขึ้น 30%', 'a cute glowing firefly with a warm yellow light', '🪲'),
    // พื้นหลัง (ตกแต่ง)
    I('ท้องฟ้ายามเย็น', 'theme', 'rare', 2000, '', 'พื้นหลังตกแต่ง', 'sunset sky background with orange and purple clouds, no characters', '🌇'),
    I('ห้องเรียนอวกาศ', 'theme', 'rare', 3000, '', 'พื้นหลังตกแต่ง', 'a classroom floating in outer space with planets and stars, no characters', '🚀'),
    I('ปราสาทลอยฟ้า', 'theme', 'epic', 7000, '', 'พื้นหลังตกแต่ง', 'a fantasy castle floating on clouds with rainbows, no characters', '🏰'),
    I('ใต้ทะเลเรืองแสง', 'theme', 'epic', 7000, '', 'พื้นหลังตกแต่ง', 'a glowing underwater coral reef with bioluminescent fish, no characters', '🐠')
  ];
  const boxes = [
    { id: 'box_normal', name: 'กล่องธรรมดา', price: 800, odds: { common: 100, rare: 0, epic: 0, legendary: 0 } },
    { id: 'box_rare', name: 'กล่องหายาก', price: 2500, odds: { common: 75, rare: 25, epic: 0, legendary: 0 } },
    { id: 'box_epic', name: 'กล่องมหากาพย์', price: 7000, odds: { common: 15, rare: 55, epic: 30, legendary: 0 } },
    { id: 'box_legend', name: 'กล่องตำนาน', price: 20000, odds: { common: 0, rare: 30, epic: 55, legendary: 15 } }
  ];
  window.SQ_SEED = { skins, items, boxes };
})();
