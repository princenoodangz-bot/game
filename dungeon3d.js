/* ฉาก 3D ของดันเจี้ยน (three.js) — เป็นส่วนเสริม: ถ้า 3D ใช้ไม่ได้/เครื่องช้า จะคืนค่า false ให้หน้าเกมใช้อีโมจิเดิม */
window.Dungeon3D = (function () {
  const D = { ready: false };
  let R, scene, cam, boss, wings = [], heroes = [], host, raf = 0, last = 0, onFail = null;
  let flash = 0, shake = 0, lunge = 0, dead = 0, hpRatio = 1, fpsBad = 0, fpsT = 0, fpsN = 0, bossMat, belly;
  const COLORS = [0xf43f5e, 0x0ea5e9, 0xf59e0b, 0x10b981];

  const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; };

  function makeBoss() {
    const g = new THREE.Group();
    bossMat = lam(0x8b5cf6);
    const body = mesh(new THREE.SphereGeometry(1.1, 20, 16), bossMat, 0, 0, 0); body.scale.set(1, .95, .9); g.add(body);
    belly = mesh(new THREE.SphereGeometry(.8, 16, 12), lam(0xddd6fe), 0, -.2, .45); belly.scale.set(1, 1, .6); g.add(belly);
    [-1, 1].forEach(s => {
      g.add(mesh(new THREE.SphereGeometry(.26, 12, 10), lam(0xffffff), s * .42, .35, .88));
      g.add(mesh(new THREE.SphereGeometry(.13, 10, 8), lam(0x1e1b4b), s * .42, .33, 1.08));
      const horn = mesh(new THREE.ConeGeometry(.2, .6, 10), lam(0xfde68a), s * .55, 1.05, 0); horn.rotation.z = -s * .35; g.add(horn);
      const wing = mesh(new THREE.ConeGeometry(.5, 1.3, 3), lam(0xc4b5fd), s * 1.35, .3, -.2);
      wing.rotation.z = -s * 1.2; wing.scale.z = .25; wing.userData.s = s; g.add(wing); wings.push(wing);
      const tooth = mesh(new THREE.ConeGeometry(.12, .3, 8), lam(0xffffff), s * .2, -.3, 1.0); tooth.rotation.x = Math.PI; g.add(tooth);
    });
    g.add(mesh(new THREE.BoxGeometry(.6, .16, .1), lam(0x4c1d95), 0, -.2, 1.0));
    const tail = mesh(new THREE.ConeGeometry(.25, 1, 8), lam(0x7c3aed), 0, -.6, -1); tail.rotation.x = -1.9; g.add(tail);
    return g;
  }

  function makeHero(color, i) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.34, .42, .8, 14), lam(color), 0, .4, 0));
    const head = mesh(new THREE.SphereGeometry(.4, 16, 12), lam(0xffd9b3), 0, 1.05, 0); g.add(head);
    [-1, 1].forEach(s => g.add(mesh(new THREE.SphereGeometry(.06, 8, 6), lam(0x1e1b4b), s * .14, 1.08, .36)));
    g.add(mesh(new THREE.SphereGeometry(.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(color), 0, 1.15, -.02));
    const sword = mesh(new THREE.BoxGeometry(.09, .8, .05), lam(0xe5e7eb), .55, .75, .15); sword.rotation.z = -.4; g.add(sword);
    g.userData = { i, base: 0, t: 0 };
    return g;
  }

  function build() {
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(42, 1, .1, 50); cam.position.set(0, 3.6, 8.2); cam.lookAt(0, 0.9, 0);
    scene.add(new THREE.AmbientLight(0xffffff, .75));
    const sun = new THREE.DirectionalLight(0xffffff, .7); sun.position.set(3, 6, 5); scene.add(sun);
    [-4, 4].forEach(x => {
      scene.add(mesh(new THREE.CylinderGeometry(.08, .12, 1.6, 8), lam(0x7c4a21), x, .8, -2));
      scene.add(mesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb347 }), x, 1.75, -2));
    });
    const l1 = new THREE.PointLight(0xffa04a, .9, 9); l1.position.set(-4, 2, -1.5); scene.add(l1);
    const l2 = new THREE.PointLight(0xffa04a, .9, 9); l2.position.set(4, 2, -1.5); scene.add(l2);
    const floor = mesh(new THREE.CircleGeometry(5.2, 40), lam(0x4c3a99), 0, 0, 0); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const rim = mesh(new THREE.RingGeometry(5.2, 5.5, 40), lam(0xfde68a), 0, .01, 0); rim.rotation.x = -Math.PI / 2; scene.add(rim);
    boss = makeBoss(); boss.position.set(0, 1.9, -1.8); scene.add(boss);
  }

  function resize() {
    if (!R || !host) return;
    const w = host.clientWidth || 300, h = host.clientHeight || 220;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }

  function fail() { D.ready = false; cancelAnimationFrame(raf); if (R) { try { R.dispose(); R.domElement.remove(); } catch (e) {} } host && host.classList.add('hidden'); if (onFail) onFail(); }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!host || host.offsetParent === null) { last = t; return; }
    const dt = Math.min(.1, (t - last) / 1000 || .016); last = t;
    // ถ้าเครื่องช้ามากต่อเนื่อง ให้ตัดกลับไปใช้แบบเดิม
    fpsT += dt; fpsN++;
    if (fpsT > 2) { if (fpsN / fpsT < 18) { if (++fpsBad >= 2) return fail(); } else fpsBad = 0; fpsT = 0; fpsN = 0; }
    const s = t / 1000;
    flash = Math.max(0, flash - dt * 4); shake = Math.max(0, shake - dt * 3); lunge = Math.max(0, lunge - dt * 2.2);
    if (dead) { boss.scale.setScalar(Math.max(.01, boss.scale.x - dt * .9)); boss.rotation.y += dt * 6; boss.position.y += dt * .3; }
    else {
      boss.position.y = 1.9 + Math.sin(s * 2) * .12;
      boss.position.z = -1.8 + Math.sin(Math.min(1, lunge) * Math.PI) * 2.4;
      boss.rotation.y = Math.sin(s * .8) * .15;
      boss.scale.setScalar(1.15 + flash * -.1);
    }
    wings.forEach(w => { w.rotation.x = Math.sin(s * 5) * .35 * w.userData.s; });
    bossMat.color.setHex(0x8b5cf6).lerp(new THREE.Color(0xf43f5e), (1 - hpRatio) * .6);
    bossMat.emissive.setRGB(flash, flash * .8, flash * .8);
    heroes.forEach((h, i) => {
      const u = h.userData; u.t = Math.max(0, u.t - dt * 2.5);
      h.position.y = Math.abs(Math.sin(s * 3 + i)) * .08 + Math.sin(Math.min(1, u.t) * Math.PI) * .7;
      h.position.z = u.baseZ - Math.sin(Math.min(1, u.t) * Math.PI) * 1.8;
      h.position.x = u.baseX + (shake ? Math.sin(s * 60) * shake * .12 : 0);
    });
    cam.position.x = shake ? Math.sin(s * 50) * shake * .1 : 0;
    R.render(scene, cam);
  }

  function setHeroes(players) {
    const n = Math.min(4, (players || []).length);
    while (heroes.length > n) { scene.remove(heroes.pop()); }
    while (heroes.length < n) { const h = makeHero(COLORS[heroes.length % 4], heroes.length); scene.add(h); heroes.push(h); }
    heroes.forEach((h, i) => { h.userData.baseX = (i - (n - 1) / 2) * 2; h.userData.baseZ = 2.4; h.position.set(h.userData.baseX, 0, 2.4); h.userData.id = players[i].id; });
  }

  D.start = function (el, failCb) {
    host = el; onFail = failCb;
    try {
      if (!window.THREE) throw new Error('no three');
      const c = document.createElement('canvas'); c.style.cssText = 'width:100%;height:100%;display:block';
      R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
      R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      host.appendChild(c); build(); resize();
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
    if (s.hit) { flash = 1; const h = heroes.find(x => x.userData.id === s.hitBy); if (h) h.userData.t = 1; }
    if (s.bossAttack) { lunge = 1; shake = 1; }
  };
  return D;
})();
