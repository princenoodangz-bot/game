/* ฉาก 3D พิกเซลของดันเจี้ยน (three.js) มุมมองจากด้านบน: มังกรก้อนสี่เหลี่ยมอยู่บน นักเรียนอยู่ล่างยิงลูกเวทใส่
   - วาดฉากเป็นภาพเล็ก (NearestFilter) แล้วจับสีเข้าจานสี 64 สี (OKLab) + เส้นขอบจากความลึก แล้วขยายคมชัด
   - ปุ่มสลับ "พิกเซล / 3D ปกติ" ได้ (จำค่าไว้ใน localStorage: sq_pixel)
   เป็นส่วนเสริม: ถ้า 3D ใช้ไม่ได้/เครื่องช้า จะเรียก failCb ให้หน้าเกมกลับไปใช้อีโมจิเดิม */
window.Dungeon3D = (function () {
  // ถ้าโหลด three.js ไม่ได้ (ออฟไลน์/ถูกบล็อก) ให้เป็นตัวเปล่าที่แจ้งกลับไปใช้บอสอีโมจิเดิม
  if (!window.THREE) return { ready: false, pixel: false, start: (el, cb) => { if (el) el.classList.add('hidden'); if (cb) cb(); return false; }, update() {}, setPixel() {} };
  const D = { ready: false, pixel: true };
  let R, scene, cam, dragon, head, jaw, wings = [], tailSegs = [], legs = [], heroes = [], host, raf = 0, last = 0, onFail = null;
  let flash = 0, shake = 0, breath = 0, dead = 0, deadDone = 0, hpRatio = 1, fpsBad = 0, fpsT = 0, fpsN = 0, bodyMat, env, hasBg = false;
  let amb, sun, lamps = [], rt, post, postScene, postCam, palTex, smokeT = 0, tint = -1;
  const shots = [], parts = [];
  const PX = 2;
  const COLORS = [0xf43f5e, 0x0ea5e9, 0xf59e0b, 0x10b981];
  const FX = [0xf43f5e, 0x0ea5e9, 0xf59e0b, 0x10b981, 0xa855f7, 0xec4899, 0x22d3ee, 0xfacc15];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // จานสีคงที่ 64 สี (เขียว น้ำตาล ทอง แดง ฟ้า ม่วง เทา ฯลฯ)
  const PALETTE = [
    0x0f2a1d, 0x1b4d2e, 0x23703a, 0x2f9b47, 0x5bb35a, 0x86cf6b, 0xb4e38a, 0xdcf5b0,
    0x2e1a12, 0x4a2c1a, 0x6b4226, 0x8b5a2b, 0xa9763a, 0xc99a55, 0xe0bb7a, 0xf3d9a4,
    0x7a5a00, 0xb38600, 0xe0a800, 0xf5c518, 0xffe066, 0xfff1a8, 0xfff8dc, 0xffffff,
    0x4a0d12, 0x7a1620, 0xb02030, 0xe03545, 0xf4636f, 0xff9aa2, 0xffc9cc, 0xffe3e0,
    0x7a2d00, 0xb54a00, 0xe8691a, 0xff8c42, 0xffb070, 0xffd2a8, 0x8a4b38, 0xd99a7a,
    0x0b1d3a, 0x123a6b, 0x1a5fa8, 0x2a85d6, 0x5fb0f0, 0x9ad4ff, 0x14a09a, 0x5fd9cf,
    0x1c1033, 0x37206b, 0x5a35a8, 0x8a5fd6, 0xb892f0, 0xe0c9ff, 0xe86fb0, 0xffb5dc,
    0x111418, 0x2b313a, 0x4b5360, 0x7a8494, 0xa3acba, 0xc9d0da, 0xe6eaf0, 0xf7f9fc
  ];

  const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const matCache = {};
  const M = c => matCache[c] || (matCache[c] = lam(c));
  const box = (w, h, d, c, x, y, z, parent) => {
    const m = new THREE.Mesh(BOX, typeof c === 'object' ? c : M(c));
    m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m;
  };

  // ---------- มังกรก้อนสี่เหลี่ยม ----------
  function makeDragon() {
    const g = new THREE.Group();
    bodyMat = lam(0x2f9b47);
    const dark = 0x23703a, gold = 0xf5c518;
    box(2, 1.4, 3.2, bodyMat, 0, 0, -1.8, g);
    box(1.6, .5, 2.6, 0xfff1a8, 0, -.6, -1.8, g);
    for (let i = 0; i < 5; i++) box(.32, .42, .32, gold, 0, .9, -.6 - i * .6, g);
    box(1.1, 1.1, 1.1, bodyMat, 0, .45, .05, g); // คอ
    head = new THREE.Group(); head.position.set(0, .85, .85); g.add(head);
    box(1.5, 1.1, 1.4, bodyMat, 0, 0, 0, head);
    box(1, .6, .95, bodyMat, 0, -.15, 1.05, head);
    jaw = new THREE.Group(); jaw.position.set(0, -.5, .55); head.add(jaw);
    box(.95, .25, .95, bodyMat, 0, 0, .5, jaw);
    [-.3, .3].forEach(x => box(.12, .16, .12, 0xffffff, x, .17, .9, jaw));
    [-1, 1].forEach(s => {
      box(.34, .34, .16, 0xffffff, s * .5, .25, .72, head);
      box(.16, .2, .1, 0x7a1620, s * .5, .25, .82, head);
      box(.26, .8, .26, gold, s * .5, .85, -.15, head).rotation.z = -s * .3;
      box(.14, .14, .1, 0x0f2a1d, s * .25, -.05, 1.52, head);
    });
    [-1, 1].forEach(s => { // ปีก
      const w = new THREE.Group(); w.position.set(s * 1.0, .6, -1.2); w.userData.s = s; g.add(w);
      box(2.2, .22, .32, dark, s * 1.1, 0, 0, w);
      box(2.0, .08, 1.7, 0x5bb35a, s * 1.2, 0, -.7, w);
      box(1.0, .08, 1.0, 0x86cf6b, s * 2.0, 0, -.2, w);
      wings.push(w);
    });
    [[-1, -.7], [1, -.7], [-1, -2.8], [1, -2.8]].forEach(([s, z]) => { // ขา
      const l = box(.55, .9, .55, dark, s * .9, -1.05, z, g); legs.push(l);
    });
    let parent = g, z = -3.4, sizes = [1.1, .9, .72, .55, .4];
    sizes.forEach((sz, i) => { // หางต่อกันเป็นข้อ
      const seg = new THREE.Group(); seg.position.set(0, -.1, z); parent.add(seg);
      box(sz, sz * .85, 1.05, i % 2 ? dark : bodyMat, 0, 0, -.5, seg);
      if (i < 4) box(.2, .3, .25, gold, 0, sz * .55, -.5, seg);
      tailSegs.push(seg); parent = seg; z = -1.0;
    });
    return g;
  }

  // ---------- นักเรียนตัวกล่องพิกเซล (มองจากด้านหลัง ถือปืนเวทไปทางมังกร) ----------
  const HAIR = [0x3b2a1a, 0x111418, 0xb54a00, 0xf5c518];
  function makeHero(color, i) {
    const g = new THREE.Group(), skin = 0xe0bb7a, dark = 0x2b313a, hair = HAIR[i % 4];
    [-1, 1].forEach(s => {
      box(.32, .22, .4, dark, s * .2, .11, .04, g);                 // รองเท้า
      box(.26, .42, .28, 0x4b5360, s * .2, .43, 0, g);              // ขากางเกง
      box(.3, .16, .42, color, s * .52, 1.3, 0, g);                 // บ่าเสื้อ
    });
    box(.78, .12, .46, 0xf5c518, 0, .7, 0, g);                      // เข็มขัด
    box(.74, .62, .44, color, 0, 1.02, 0, g);                       // ลำตัว
    box(.76, .1, .46, 0xffffff, 0, 1.2, 0, g);                      // แถบเสื้อ
    box(.5, .5, .2, 0x8b5a2b, 0, 1.0, .3, g);                       // กระเป๋าเป้
    box(.5, .1, .22, 0x6b4226, 0, 1.24, .3, g);
    box(.12, .3, .1, 0xf5c518, .2, .86, .42, g);                    // หัวเข็มขัดเป้
    box(.6, .58, .58, skin, 0, 1.62, 0, g);                         // หัว
    box(.66, .52, .22, hair, 0, 1.68, .22, g);                      // ผมด้านหลัง
    box(.66, .16, .66, hair, 0, 1.96, 0, g);                        // ผมด้านบน
    box(.14, .3, .66, hair, -.34, 1.74, 0, g); box(.14, .3, .66, hair, .34, 1.74, 0, g); // ผมข้าง
    box(.7, .12, .7, color, 0, 1.86, 0, g);                         // ผ้าคาดหัว
    box(.14, .32, .1, color, -.12, 1.62, .4, g); box(.14, .26, .1, color, .14, 1.58, .4, g); // ชายผ้า
    [-1, 1].forEach(s => { box(.1, .1, .06, 0xffffff, s * .14, 1.64, -.31, g); box(.06, .06, .06, dark, s * .14, 1.64, -.34, g); }); // ตา
    box(.22, .52, .22, skin, -.55, 1.0, -.05, g);                    // แขนซ้าย
    const arm = new THREE.Group(); arm.position.set(.55, 1.2, 0); g.add(arm);   // แขนขวา + ปืน
    box(.22, .5, .22, skin, 0, -.2, 0, arm);
    box(.16, .3, .16, dark, 0, -.38, -.1, arm);
    box(.24, .24, .72, 0x7a8494, 0, -.46, -.5, arm);
    box(.1, .12, .42, dark, 0, -.46, -1.0, arm);
    box(.2, .2, .12, basic(color), 0, -.46, -1.26, arm);
    g.scale.setScalar(1.15);
    g.userData = { i, t: 0, arm };
    return g;
  }

  function tree(x, z, s) {
    const t = new THREE.Group();
    box(.4, 1.6, .4, 0x6b4226, 0, .8, 0, t);
    box(1.8, .6, 1.8, 0x23703a, 0, 1.8, 0, t); box(1.4, .6, 1.4, 0x2f9b47, 0, 2.3, 0, t); box(.9, .5, .9, 0x5bb35a, 0, 2.75, 0, t);
    t.position.set(x, 0, z); t.scale.setScalar(s); return t;
  }

  function lamp(x, z) {
    box(.18, 1.5, .18, 0x4a2c1a, x, .75, z, scene);
    box(.4, .4, .4, basic(0xffe066), x, 1.7, z, scene);
    const l = new THREE.PointLight(0xffb070, .3, 9); l.position.set(x, 1.8, z); scene.add(l); lamps.push(l);
  }

  function build() {
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(50, 1, .1, 60); cam.position.set(0, 8, 10.5); cam.lookAt(0, .3, -.8);
    amb = new THREE.AmbientLight(0xffffff, .85); scene.add(amb);
    sun = new THREE.DirectionalLight(0xffffff, .6); sun.position.set(2, 8, 4); scene.add(sun);
    env = new THREE.Group();
    const ground = box(40, .2, 30, 0x5bb35a, 0, -.12, 0, env);
    box(6, .05, 30, 0xc99a55, 0, -.01, 0, env);
    for (let i = 0; i < 24; i++) { // ก้อนหญ้า/ดอกไม้เล็ก ๆ
      const x = (i * 37 % 17) - 8.5, z = (i * 53 % 13) - 6;
      if (Math.abs(x) < 3.2) continue;
      box(.25, .25, .25, i % 3 ? 0x86cf6b : 0xff9aa2, x, .12, z, env);
    }
    [[-6, -4], [-7.5, 0], [-7.5, 3], [6, -4], [7.5, 0], [7.5, 3], [-9, -2], [9, 2], [-4.8, -7], [4.8, -7], [-10, 5], [10, 5]].forEach(([x, z], i) => env.add(tree(x, z, .6 + (i % 3) * .12)));
    scene.add(env);
    lamp(-3.8, 1.2); lamp(3.8, 1.2);
    dragon = makeDragon(); dragon.position.set(0, 2.0, -3.6); dragon.scale.setScalar(1.1); scene.add(dragon);
  }

  // ---------- โพสต์โปรเซสพิกเซล ----------
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tColor, tDepth, tPal;
    uniform vec2 texel; uniform float near, far, uPixel;
    vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
    vec3 oklab(vec3 c){
      c = lin(c);
      float l = pow(0.4122214708*c.r + 0.5363325363*c.g + 0.0514459929*c.b, 0.3333333);
      float m = pow(0.2119034982*c.r + 0.6806995451*c.g + 0.1073969566*c.b, 0.3333333);
      float s = pow(0.0883024619*c.r + 0.2817188376*c.g + 0.6299787005*c.b, 0.3333333);
      return vec3(0.2104542553*l + 0.7936177850*m - 0.0040720468*s,
                  1.9779984951*l - 2.4285922050*m + 0.4505937099*s,
                  0.0259040371*l + 0.7827717662*m - 0.8086757660*s);
    }
    float lz(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d*2.0-1.0; return 2.0*near*far/(far+near - z*(far-near)); }
    void main(){
      vec4 px = texture2D(tColor, vUv);
      if (px.a < 0.02) { gl_FragColor = vec4(0.0); return; }
      vec3 c = px.rgb / px.a;
      vec3 lab = oklab(c), best = c; float bd = 1e9;
      for (int i = 0; i < 64; i++) {
        vec3 p = texture2D(tPal, vec2((float(i)+0.5)/64.0, 0.5)).rgb;
        vec3 d = oklab(p) - lab; float dd = dot(d, d);
        if (dd < bd) { bd = dd; best = p; }
      }
      float z0 = lz(vUv), edge = 0.0, thr = 0.5 + 0.02*z0;
      vec2 o[4]; o[0]=vec2(texel.x,0.0); o[1]=vec2(-texel.x,0.0); o[2]=vec2(0.0,texel.y); o[3]=vec2(0.0,-texel.y);
      for (int k = 0; k < 4; k++) {
        vec4 n = texture2D(tColor, vUv + o[k]);
        float zn = n.a < 0.02 ? 1e4 : lz(vUv + o[k]);
        if (zn - z0 > thr) edge = 1.0;
      }
      best *= mix(1.0, 0.45, edge);
      gl_FragColor = vec4(best, 1.0);
    }`;

  function makePost() {
    const data = new Uint8Array(64 * 4);
    PALETTE.forEach((h, i) => { data[i * 4] = (h >> 16) & 255; data[i * 4 + 1] = (h >> 8) & 255; data[i * 4 + 2] = h & 255; data[i * 4 + 3] = 255; });
    palTex = new THREE.DataTexture(data, 64, 1, THREE.RGBAFormat); palTex.minFilter = palTex.magFilter = THREE.NearestFilter; palTex.needsUpdate = true;
    post = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, blending: THREE.NoBlending, transparent: true,
      uniforms: { tColor: { value: null }, tDepth: { value: null }, tPal: { value: palTex }, texel: { value: new THREE.Vector2(1, 1) }, near: { value: cam.near }, far: { value: cam.far }, uPixel: { value: 1 } }
    });
    postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
    postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  function makeRT(w, h) {
    if (rt) { rt.dispose(); if (rt.depthTexture) rt.depthTexture.dispose(); }
    rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, depthTexture: new THREE.DepthTexture(w, h) });
    post.uniforms.tColor.value = rt.texture; post.uniforms.tDepth.value = rt.depthTexture; post.uniforms.texel.value.set(1 / w, 1 / h);
  }

  function resize() {
    if (!R || !host) return;
    const w = host.clientWidth || 300, h = host.clientHeight || 260;
    R.setSize(w, h, false); cam.aspect = w / h;
    const k = Math.max(1.05, Math.pow(2.2 / (w / h), .8)); // จอสูง/เกือบสี่เหลี่ยม ถอยกล้องให้เห็นครบ
    cam.position.set(cam.position.x, 8 * k, 10.5 * k); cam.lookAt(0, .3, -.8);
    cam.updateProjectionMatrix();
    const rw = Math.max(8, Math.floor(w / PX)), rh = Math.max(8, Math.floor(h / PX));
    if (!rt || rt.width !== rw || rt.height !== rh) makeRT(rw, rh);
  }

  function fail() { D.ready = false; cancelAnimationFrame(raf); if (R) { try { R.dispose(); R.domElement.remove(); } catch (e) {} } host && host.classList.add('hidden'); if (onFail) onFail(); }

  // ---------- อนุภาคก้อนสี่เหลี่ยม ----------
  const PM = {};
  function part(pos, vel, color, size, life, grav, spin) {
    if (parts.length > 160) return;
    const m = new THREE.Mesh(BOX, PM[color] || (PM[color] = basic(color)));
    m.scale.setScalar(size); m.position.copy(pos); scene.add(m);
    parts.push({ m, v: vel, life, max: life, g: grav || 0, spin: spin || 0, size });
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(pos, color, n, sp, cols) {
    for (let i = 0; i < n; i++) part(pos, new THREE.Vector3(rnd(-1, 1) * sp, rnd(.2, 1) * sp, rnd(-1, 1) * sp), i % 4 === 0 ? 0xffffff : (cols ? cols[i % cols.length] : color), rnd(.15, .35), rnd(.4, .9), 9, 6);
  }

  function headWorld() { const v = new THREE.Vector3(); head.getWorldPosition(v); v.y += .1; return v; }
  function mouthWorld() { const v = new THREE.Vector3(0, -.3, 1.7); head.localToWorld(v); return v; }

  // combo ยิ่งสูง: จำนวนลูกเวท จำนวนสี และเศษระเบิดยิ่งเพิ่ม (สีสุ่มทุกครั้ง)
  function spawnShot(hero, combo) {
    combo = Math.max(1, combo || 1);
    const count = Math.min(1 + Math.floor((combo - 1) / 2), 6);
    const nColors = Math.min(1 + Math.floor(combo / 2), FX.length);
    const cols = shuffle(FX).slice(0, nColors);
    for (let k = 0; k < count; k++) {
      const c = cols[k % cols.length];
      const o = box(.5, .5, .5, basic(c), 0, 0, 0);
      o.add(box(.8, .8, .8, basic(0xffffff, { transparent: true, opacity: .3 }), 0, 0, 0));
      const p = new THREE.Vector3(.55 + (k - (count - 1) / 2) * .3, .8, -1.3); hero.localToWorld(p); o.position.copy(p);
      o.visible = false; scene.add(o);
      const off = new THREE.Vector3((Math.random() - .5) * 1.4, (Math.random() - .5) * .8, 0);
      shots.push({ o, off, c, wait: k * .09, combo, cols });
    }
  }

  // ---------- ไอเท็มลอย (ก้อนสี่เหลี่ยมวาดจากแพตเทิร์นพิกเซล) ----------
  let itemObj = null, itemSpark = 0;
  const BM = {};
  function buildItem(type) {
    const def = window.DG_ITEMS && window.DG_ITEMS[type]; if (!def) return null;
    const g = new THREE.Group(), rows = def.rows, n = rows.length, w = rows[0].length;
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return; const col = parseInt(def.map[ch].slice(1), 16);
      box(.25, .25, .25, BM[col] || (BM[col] = basic(col)), (c - (w - 1) / 2) * .25, (n - 1 - r) * .25, 0, g);
    }));
    const base = new THREE.Group(); base.add(g); g.position.y = -n * .125; base.scale.setScalar(1.3);
    return base;
  }
  function setItem(type, qid) {
    if (itemObj && itemObj.qid === qid) return;
    removeItem(); const g = buildItem(type); if (!g) return;
    const x = (Math.random() < .5 ? -1 : 1) * rnd(1.6, 3.2);
    g.position.set(x, 2.6, 1.2); scene.add(g); itemObj = { g, type, qid, mode: 'float', t: 0 };
  }
  function removeItem() { if (itemObj) { scene.remove(itemObj.g); itemObj = null; } }
  function collectItem(heroId) {
    if (!itemObj || itemObj.mode !== 'float') return;
    const h = heroes.find(x => x.userData.id === heroId) || heroes[0]; itemObj.mode = 'collect'; itemObj.hero = h;
  }
  function vanishItem() { if (itemObj && itemObj.mode === 'float') { itemObj.mode = 'vanish'; itemObj.t = 0; } }
  function tickItem(dt, s) {
    if (!itemObj) return; const it = itemObj, def = window.DG_ITEMS[it.type];
    if (it.mode === 'float') {
      it.g.position.y = 2.6 + Math.sin(s * 3) * .25; it.g.rotation.y = s * 2.2;
      itemSpark -= dt; if (itemSpark <= 0) { itemSpark = .12; const p = it.g.position.clone(); p.x += rnd(-.8, .8); p.y += rnd(-.6, .6); part(p, new THREE.Vector3(0, rnd(.5, 1.5), 0), Math.random() < .5 ? 0xffffff : def.color, .14, .6, 0, 0); }
    } else if (it.mode === 'collect') {
      const to = it.hero.position.clone(); to.y += 2.3; const d = to.sub(it.g.position), dist = d.length(), step = 12 * dt;
      it.g.rotation.y += dt * 12;
      if (dist <= step + .2) { const p = it.g.position.clone(); removeItem(); burst(p, def.color, 30, 5); if (it.hero) it.hero.userData.t = 1; }
      else it.g.position.add(d.multiplyScalar(step / dist));
    } else {
      it.t += dt; it.g.scale.setScalar(Math.max(.01, 1.3 * (1 - it.t * 2))); it.g.rotation.y += dt * 10;
      if (it.t >= .5) { const p = it.g.position.clone(); removeItem(); burst(p, 0x7a8494, 12, 3); }
    }
  }
  // เอฟเฟกต์ตอนใช้ไอเท็ม
  D.fx = function (type) {
    if (!D.ready) return; const dh = headWorld();
    if (type === 'bomb') { burst(dh, 0xe8691a, 60, 7, [0xe8691a, 0xf5c518, 0xe03545, 0xffffff]); flash = 1; shake = Math.max(shake, .7); }
    else heroes.forEach(h => {
      const p = h.position.clone(); p.y += 1;
      if (type === 'bolt') for (let i = 0; i < 14; i++) part(p, new THREE.Vector3(rnd(-1.5, 1.5), rnd(2, 5), rnd(-1.5, 1.5)), i % 2 ? 0xf5c518 : 0xffffff, rnd(.15, .3), .7, 4, 5);
      if (type === 'heart') for (let i = 0; i < 14; i++) part(p, new THREE.Vector3(rnd(-1, 1), rnd(1, 3), rnd(-1, 1)), i % 2 ? 0x4ade80 : 0xff9aa2, rnd(.18, .3), 1, -1, 3);
      if (type === 'shield') for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; part(p.clone().add(new THREE.Vector3(Math.cos(a) * .9, 0, Math.sin(a) * .9)), new THREE.Vector3(0, 1, 0), i % 2 ? 0x2a85d6 : 0x9ad4ff, .2, .9, 0, 0); }
    });
    if (type === 'ice') for (let i = 0; i < 40; i++) { const p = dh.clone(); p.x += rnd(-2.5, 2.5); p.y += rnd(1, 3); p.z += rnd(-2, 2); part(p, new THREE.Vector3(rnd(-.5, .5), rnd(-4, -2), 0), i % 2 ? 0x9ad4ff : 0xffffff, rnd(.15, .3), 1, 0, 3); }
  };

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!host || host.offsetParent === null) { last = t; return; }
    const dt = Math.min(.1, (t - last) / 1000 || .016); last = t;
    fpsT += dt; fpsN++;
    if (fpsT > 2) { if (fpsN / fpsT < 18 && !window.__d3nofail) { if (++fpsBad >= 2) return fail(); } else fpsBad = 0; fpsT = 0; fpsN = 0; }
    const s = t / 1000;
    flash = Math.max(0, flash - dt * 4); shake = Math.max(0, shake - dt * 3); breath = Math.max(0, breath - dt * 1.2);
    const b = Math.sin(Math.min(1, breath) * Math.PI);
    if (dead && !deadDone) {
      deadDone = 1; dragon.visible = false;
      const p = dragon.position.clone(); p.y += .6;
      for (let i = 0; i < 70; i++) part(p, new THREE.Vector3(rnd(-1, 1) * 5, rnd(1, 5), rnd(-1, 1) * 5), [0x2f9b47, 0x5bb35a, 0xfff1a8, 0xf5c518, 0x23703a][i % 5], rnd(.25, .6), rnd(.8, 1.4), 10, 5);
    } else if (!dead) {
      dragon.position.x = Math.sin(s * .45) * 3.4;               // บินไปซ้าย-ขวา
      dragon.position.y = 2.0 + Math.sin(s * 2) * .12;
      dragon.position.z = -3.6 + b * .8;
      dragon.rotation.y = -Math.cos(s * .45) * .3;
      dragon.scale.setScalar(1.1 * (1 + Math.sin(s * 2.4) * .015 - flash * .05));
      head.rotation.x = b * .3; jaw.rotation.x = b * .7;
      wings.forEach(w => { w.rotation.z = w.userData.s * (Math.sin(s * 5) * .45 + .15); });
      tailSegs.forEach((sg, i) => { sg.rotation.y = Math.sin(s * 2.2 - i * .7) * .22; });
      legs.forEach((l, i) => { l.position.y = -1.05 + Math.max(0, Math.sin(s * 3 + i * 1.6)) * .08; });
      bodyMat.color.setHex(0x2f9b47).lerp(new THREE.Color(0xdc2626), (1 - hpRatio) * .65);
      bodyMat.emissive.setRGB(flash * .9, flash * .7, flash * .7);
      if (b > .3) { // พ่นไฟพิกเซล
        for (let i = 0; i < 3; i++) { const mw = mouthWorld(); part(mw, new THREE.Vector3(-mw.x * .9 + rnd(-1.2, 1.2), rnd(-1.2, .2), rnd(7, 10)), [0xe8691a, 0xf5c518, 0xff8c42, 0xe03545][i % 4], rnd(.25, .45), rnd(.5, .8), 0, 4); }
      }
      if (hpRatio < .4) { smokeT -= dt; if (smokeT <= 0) { smokeT = .18; const p = dragon.position.clone(); p.x += rnd(-.8, .8); p.y += 1; p.z += rnd(-2, -.5); part(p, new THREE.Vector3(0, 1.4, 0), 0x7a8494, rnd(.25, .45), 1.1, 0, 0); } }
    }
    tickItem(dt, s);
    heroes.forEach((h, i) => {
      const u = h.userData; u.t = Math.max(0, u.t - dt * 4);
      h.position.y = Math.abs(Math.sin(s * 3 + i)) * .07;
      h.position.z = u.baseZ + Math.sin(Math.min(1, u.t) * Math.PI) * .3;
      h.position.x = u.baseX + (shake ? Math.sin(s * 60 + i) * shake * .15 : 0);
      u.arm.rotation.x = -Math.sin(Math.min(1, u.t) * Math.PI) * .9;
    });
    for (let i = shots.length - 1; i >= 0; i--) {
      const sh = shots[i];
      if (sh.wait > 0) { sh.wait -= dt; if (sh.wait <= 0) sh.o.visible = true; continue; }
      const to = headWorld().add(sh.off), d = to.clone().sub(sh.o.position), dist = d.length(), step = 18 * dt;
      sh.o.rotation.x += dt * 8; sh.o.rotation.y += dt * 6;
      part(sh.o.position, new THREE.Vector3(rnd(-.4, .4), rnd(-.4, .4), rnd(-.4, .4)), sh.c, .18, .3, 0, 0);
      if (dist <= step) { scene.remove(sh.o); shots.splice(i, 1); flash = Math.min(1, .6 + sh.combo * .1); burst(to, sh.c, Math.min(14 + sh.combo * 5, 60), 4.5 + Math.min(sh.combo, 8) * .3, sh.cols); if (sh.combo >= 4) shake = Math.max(shake, .35); }
      else sh.o.position.add(d.multiplyScalar(step / dist));
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt;
      if (p.life <= 0) { scene.remove(p.m); parts.splice(i, 1); continue; }
      p.v.y -= p.g * dt; p.m.position.addScaledVector(p.v, dt);
      if (p.spin) { p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * dt; }
      p.m.scale.setScalar(p.size * Math.max(.2, p.life / p.max));
    }
    // แสงเปลี่ยนจากกลางวันเป็นเย็นเมื่อบอสเลือดเหลือน้อย
    const tn = Math.max(0, Math.min(1, (.55 - hpRatio) / .4));
    if (Math.abs(tn - tint) > .02) {
      tint = tn;
      amb.color.setHex(0xffffff).lerp(new THREE.Color(0xffa070), tn); amb.intensity = .85 - tn * .3;
      sun.color.setHex(0xffffff).lerp(new THREE.Color(0xff9050), tn); sun.intensity = .6 - tn * .25;
      lamps.forEach(l => { l.intensity = .3 + tn * 1.6; });
      host.style.filter = tn > .02 ? `brightness(${1 - tn * .25}) saturate(${1 + tn * .1})` : '';
    }
    cam.position.x = shake ? Math.sin(s * 50) * shake * .12 : 0;
    if (D.pixel && post) {
      R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam);
      R.setRenderTarget(null); R.clear(); R.render(postScene, postCam);
    } else R.render(scene, cam);
  }

  function setHeroes(players) {
    const n = Math.min(4, (players || []).length);
    while (heroes.length > n) scene.remove(heroes.pop());
    while (heroes.length < n) { const h = makeHero(COLORS[heroes.length % 4], heroes.length); scene.add(h); heroes.push(h); }
    heroes.forEach((h, i) => { h.userData.baseX = (i - (n - 1) / 2) * 2.3; h.userData.baseZ = 4.5; h.userData.id = players[i].id; if (!h.userData.placed) { h.position.set(h.userData.baseX, 0, 4.5); h.userData.placed = 1; } });
  }

  D.setPixel = function (on) { D.pixel = !!on; try { localStorage.setItem('sq_pixel', on ? '1' : '0'); } catch (e) {} };

  D.start = function (el, failCb, bg) {
    host = el; onFail = failCb; hasBg = !!bg;
    try { D.pixel = localStorage.getItem('sq_pixel') !== '0'; } catch (e) {}
    try {
      if (!window.THREE) throw new Error('no three');
      const c = document.createElement('canvas'); c.style.cssText = 'width:100%;height:100%;display:block;image-rendering:pixelated';
      R = new THREE.WebGLRenderer({ canvas: c, antialias: false, alpha: true });
      R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      host.insertBefore(c, host.firstChild); build(); if (hasBg) env.visible = false;
      makePost(); resize();
      window.addEventListener('resize', resize);
      D.ready = true; raf = requestAnimationFrame(loop);
    } catch (e) { console.warn('3D ใช้ไม่ได้ ใช้แบบเดิมแทน', e); fail(); }
    return D.ready;
  };

  // รับสถานะห้องจากเกม
  D.update = function (s) {
    if (!D.ready) return;
    resize();
    setHeroes(s.players);
    hpRatio = s.bossMax ? Math.max(0, s.bossHp / s.bossMax) : 1;
    if (s.bossHp <= 0) dead = 1;
    if (s.hit) { const h = heroes.find(x => x.userData.id === s.hitBy) || heroes[0]; if (h) { h.userData.t = 1; spawnShot(h, (s.streak || {})[s.hitBy] || 1); } }
    if (s.bossAttack !== undefined) { breath = 1; shake = s.bossAttack > 0 ? 1 : .2; }
    if (s.itemType && s.reveal === undefined && !s.itemTaken) setItem(s.itemType, s.q && s.q.id);
    else if (itemObj && itemObj.mode === 'float') { if (s.itemTaken) collectItem(s.itemTaken); else vanishItem(); }
    if (s.used) D.fx(s.used.type);
  };
  return D;
})();
