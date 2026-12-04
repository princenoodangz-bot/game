/* ฉาก 3D ของดันเจี้ยน (three.js) มุมมองจากด้านบน: มังกรอยู่บน นักเรียนอยู่ล่างยิงลูกเวทใส่
   เป็นส่วนเสริม: ถ้า 3D ใช้ไม่ได้/เครื่องช้า จะเรียก failCb ให้หน้าเกมกลับไปใช้อีโมจิเดิม */
window.Dungeon3D = (function () {
  const D = { ready: false };
  let R, scene, cam, dragon, wings = [], tail = [], head, heroes = [], host, raf = 0, last = 0, onFail = null;
  let flash = 0, shake = 0, breath = 0, dead = 0, hpRatio = 1, fpsBad = 0, fpsT = 0, fpsN = 0, bodyMat, env;
  const shots = [], bursts = [];
  const COLORS = [0xf43f5e, 0x0ea5e9, 0xf59e0b, 0x10b981];

  const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; };

  function makeDragon() {
    const g = new THREE.Group();
    bodyMat = lam(0x22c55e);
    const body = mesh(new THREE.SphereGeometry(1.2, 20, 16), bodyMat, 0, 0, -1.8); body.scale.set(1, .8, 1.5); g.add(body);
    const belly = mesh(new THREE.SphereGeometry(.9, 16, 12), lam(0xfef08a), 0, -.35, -1.5); belly.scale.set(.8, .5, 1.2); g.add(belly);
    // หัวหันไปทางผู้เล่น (+z)
    head = new THREE.Group(); head.position.set(0, .35, -.2);
    head.add(mesh(new THREE.SphereGeometry(.85, 20, 16), bodyMat, 0, 0, 0));
    const snout = mesh(new THREE.SphereGeometry(.5, 14, 10), bodyMat, 0, -.2, .75); snout.scale.set(1, .75, 1.1); head.add(snout);
    [-1, 1].forEach(s => {
      head.add(mesh(new THREE.SphereGeometry(.08, 8, 6), lam(0x14532d), s * .16, -.12, 1.15));
      head.add(mesh(new THREE.SphereGeometry(.24, 12, 10), basic(0xffffff), s * .42, .35, .5));
      head.add(mesh(new THREE.SphereGeometry(.12, 10, 8), basic(0x7f1d1d), s * .44, .33, .68));
      const horn = mesh(new THREE.ConeGeometry(.16, .7, 8), lam(0xfde68a), s * .5, .75, -.1); horn.rotation.z = -s * .4; head.add(horn);
      const wing = mesh(new THREE.ConeGeometry(.9, 2.6, 3), lam(0x16a34a), s * 2, .3, -1.7);
      wing.rotation.z = -s * Math.PI / 2; wing.scale.z = .18; wing.userData.s = s; g.add(wing); wings.push(wing);
      g.add(mesh(new THREE.SphereGeometry(.3, 10, 8), lam(0x15803d), s * .9, -.5, -.6));
      g.add(mesh(new THREE.SphereGeometry(.3, 10, 8), lam(0x15803d), s * .9, -.5, -2.6));
    });
    g.add(head);
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ConeGeometry(.18 - i * .02, .45, 6), lam(0xfde68a), 0, .95 - i * .06, -1.2 - i * .55)); // หนามกลางหลัง
    for (let i = 0; i < 5; i++) { const t = mesh(new THREE.SphereGeometry(.7 - i * .1, 12, 10), bodyMat, 0, -.1, -3.1 - i * .8); tail.push(t); g.add(t); } // หาง
    return g;
  }

  function makeHero(color, i) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.34, .42, .8, 14), lam(color), 0, .4, 0));
    g.add(mesh(new THREE.SphereGeometry(.4, 16, 12), lam(0xffd9b3), 0, 1.05, 0));
    g.add(mesh(new THREE.SphereGeometry(.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(color), 0, 1.15, .02));
    const wand = mesh(new THREE.CylinderGeometry(.07, .09, .9, 8), lam(0x4b5563), .5, .7, -.45); wand.rotation.x = Math.PI / 2; g.add(wand);
    g.add(mesh(new THREE.SphereGeometry(.14, 10, 8), basic(color), .5, .7, -.95));
    g.userData = { i, t: 0 };
    return g;
  }

  function tree(x, z, s) {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(.15, .22, 1.6, 8), lam(0x8b5a2b), 0, .8, 0));
    [[0, 1.9], [.5, 1.6], [-.5, 1.6]].forEach(([dx, y]) => { const l = mesh(new THREE.SphereGeometry(.8, 12, 8), lam(0x22a34a), dx, y, 0); l.scale.set(1.5, .5, 1.2); t.add(l); });
    t.position.set(x, 0, z); t.scale.setScalar(s); return t;
  }

  function build() {
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(50, 1, .1, 60); cam.position.set(0, 8, 10.5); cam.lookAt(0, .3, -.8);
    scene.add(new THREE.AmbientLight(0xffffff, .85));
    const sun = new THREE.DirectionalLight(0xffffff, .6); sun.position.set(2, 8, 4); scene.add(sun);
    env = new THREE.Group();
    const ground = mesh(new THREE.PlaneGeometry(40, 30), lam(0x5bb35a), 0, -.01, 0); ground.rotation.x = -Math.PI / 2; env.add(ground);
    const path = mesh(new THREE.PlaneGeometry(6, 30), lam(0xd9b36a), 0, 0, 0); path.rotation.x = -Math.PI / 2; env.add(path);
    [[-6, -4], [-7.5, 0], [-6.5, 4], [6, -4], [7.5, 0], [6.5, 4], [-9, -2], [9, 2], [-4.8, -7], [4.8, -7], [-8.5, 6], [8.5, 6]].forEach(([x, z], i) => env.add(tree(x, z, .6 + (i % 3) * .12)));
    scene.add(env);
    dragon = makeDragon(); dragon.position.set(0, 1.4, -2.6); dragon.scale.setScalar(.9); scene.add(dragon);
  }

  function resize() {
    if (!R || !host) return;
    const w = host.clientWidth || 300, h = host.clientHeight || 260;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }

  function fail() { D.ready = false; cancelAnimationFrame(raf); if (R) { try { R.dispose(); R.domElement.remove(); } catch (e) {} } host && host.classList.add('hidden'); if (onFail) onFail(); }

  function headWorld() { const v = new THREE.Vector3(); head.getWorldPosition(v); v.y += .2; return v; }

  function spawnShot(hero) {
    const c = COLORS[hero.userData.i % 4];
    const o = mesh(new THREE.SphereGeometry(.28, 12, 10), basic(c));
    o.add(mesh(new THREE.SphereGeometry(.45, 12, 10), basic(0xffffff, { transparent: true, opacity: .35 })));
    o.position.set(hero.position.x + .5, .7, hero.position.z - 1);
    scene.add(o); shots.push({ o, to: headWorld(), c });
  }

  function spawnBurst(pos, color) {
    const g = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const c = mesh(new THREE.ConeGeometry(.12, .9, 4), basic(i % 2 ? 0xffffff : color, { transparent: true }), Math.cos(a) * .5, Math.sin(a) * .5, 0);
      c.rotation.z = a - Math.PI / 2; g.add(c);
    }
    g.position.copy(pos); g.lookAt(cam.position); scene.add(g); bursts.push({ g, t: 0 });
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!host || host.offsetParent === null) { last = t; return; }
    const dt = Math.min(.1, (t - last) / 1000 || .016); last = t;
    fpsT += dt; fpsN++;
    if (fpsT > 2) { if (fpsN / fpsT < 18) { if (++fpsBad >= 2) return fail(); } else fpsBad = 0; fpsT = 0; fpsN = 0; }
    const s = t / 1000;
    flash = Math.max(0, flash - dt * 4); shake = Math.max(0, shake - dt * 3); breath = Math.max(0, breath - dt * 1.4);
    if (dead) { dragon.scale.setScalar(Math.max(.01, dragon.scale.x - dt * .8)); dragon.rotation.y += dt * 6; }
    else {
      dragon.position.y = 1.4 + Math.sin(s * 2) * .15;
      dragon.position.z = -2.6 + Math.sin(Math.min(1, breath) * Math.PI) * .8;
      dragon.rotation.y = Math.sin(s * .7) * .12;
      dragon.scale.setScalar(0.9 - flash * .06);
      head.rotation.x = Math.sin(Math.min(1, breath) * Math.PI) * .35;
    }
    wings.forEach(w => { w.rotation.x = Math.sin(s * 4) * .3; });
    tail.forEach((p, i) => { p.position.x = Math.sin(s * 2 + i * .8) * .12 * (i + 1); });
    bodyMat.color.setHex(0x22c55e).lerp(new THREE.Color(0xdc2626), (1 - hpRatio) * .65);
    bodyMat.emissive.setRGB(flash * .9, flash * .7, flash * .7);
    heroes.forEach((h, i) => {
      const u = h.userData; u.t = Math.max(0, u.t - dt * 4);
      h.position.y = Math.abs(Math.sin(s * 3 + i)) * .06;
      h.position.z = u.baseZ + Math.sin(Math.min(1, u.t) * Math.PI) * .35;
      h.position.x = u.baseX + (shake ? Math.sin(s * 60 + i) * shake * .15 : 0);
    });
    for (let i = shots.length - 1; i >= 0; i--) {
      const sh = shots[i], d = sh.to.clone().sub(sh.o.position), dist = d.length(), step = 16 * dt;
      if (dist <= step) { scene.remove(sh.o); shots.splice(i, 1); flash = 1; spawnBurst(sh.to, sh.c); }
      else { sh.o.position.add(d.multiplyScalar(step / dist)); sh.o.scale.setScalar(1 + Math.sin(s * 30) * .1); }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]; b.t += dt * 3.2;
      if (b.t >= 1) { scene.remove(b.g); bursts.splice(i, 1); continue; }
      b.g.scale.setScalar(.6 + b.t * 1.6); b.g.children.forEach(c => { c.material.opacity = 1 - b.t; });
    }
    cam.position.x = shake ? Math.sin(s * 50) * shake * .12 : 0;
    R.render(scene, cam);
  }

  function setHeroes(players) {
    const n = Math.min(4, (players || []).length);
    while (heroes.length > n) scene.remove(heroes.pop());
    while (heroes.length < n) { const h = makeHero(COLORS[heroes.length % 4], heroes.length); scene.add(h); heroes.push(h); }
    heroes.forEach((h, i) => { h.userData.baseX = (i - (n - 1) / 2) * 2.3; h.userData.baseZ = 3.4; h.userData.id = players[i].id; if (!h.userData.placed) { h.position.set(h.userData.baseX, 0, 3.4); h.userData.placed = 1; } });
  }

  D.start = function (el, failCb, hasBg) {
    host = el; onFail = failCb;
    try {
      if (!window.THREE) throw new Error('no three');
      const c = document.createElement('canvas'); c.style.cssText = 'width:100%;height:100%;display:block';
      R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
      R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      host.appendChild(c); build(); if (hasBg) env.visible = false; resize();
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
    if (s.hit) { const h = heroes.find(x => x.userData.id === s.hitBy) || heroes[0]; if (h) { h.userData.t = 1; spawnShot(h); } }
    if (s.bossAttack) { breath = 1; shake = 1; }
  };
  return D;
})();
