'use strict';
// ---------- Modo 3D (experimental): voo livre 360° em terceira pessoa ----------
// Usa a mesma corrida do 2D (G: atributos, perks, deck, sucata, mapa do universo),
// mas o combate acontece no espaço aberto: inimigos atacam de todas as direções.
// No 3D não existe a regra de "inimigo que atravessa a fase".

const E3DEF = {
  grunt:   { sprites: ['red1', 'red2', 'red3', 'red5'], size: 0.42, hp: 3, value: 10, scrap: [1, 1], color: '#ff3e9a', speed: 24, ai: 'orbit', fire: [2.2, 3.6] },
  swarm:   { sprites: ['red4'], size: 0.3, hp: 1.2, value: 5, scrap: [0, 1], color: '#ff8a3d', speed: 36, ai: 'swarm' },
  shooter: { sprites: ['blue2', 'blue3'], size: 0.45, hp: 5, value: 20, scrap: [1, 2], color: '#3ef2ff', speed: 20, ai: 'keep', fire: [1.8, 2.8], burst: 3 },
  diver:   { sprites: ['blue4', 'blue5'], size: 0.42, hp: 4, value: 15, scrap: [1, 2], color: '#4f8bff', speed: 22, ai: 'diver' },
  tank:    { sprites: ['black2', 'black3', 'black5'], size: 0.58, hp: 16, value: 40, scrap: [3, 5], color: '#a46bff', speed: 13, ai: 'keep', fire: [2.8, 3.6], ring: true },
  decoy:   { sprites: [], size: 0.9, hp: 6, value: 20, scrap: [0, 1], color: '#c97bff', speed: 30, ai: 'orbit', fire: [1.6, 2.4] },
};
const GROUPS3 = [
  { cost: 1, w: 10, minWave: 1, spawn: (d) => Play3D.spawnEnemy('grunt', d) },
  { cost: 3, w: 7, minWave: 1, spawn: (d) => { const g = {}; for (let i = 0; i < 5; i++) Play3D.spawnEnemy('swarm', d, { group: g, idx: i }); } },
  { cost: 2, w: 7, minWave: 2, spawn: (d) => Play3D.spawnEnemy('shooter', d) },
  { cost: 2, w: 6, minWave: 2, spawn: (d) => Play3D.spawnEnemy('diver', d) },
  { cost: 4, w: 4, minWave: 3, spawn: (d) => Play3D.spawnEnemy('tank', d) },
];

const Play3D = {
  status: 'idle', renderer: null, scene: null, camera: null,
  inited: false, joy: null, t: 0,

  // ---------------- ciclo de vida ----------------
  launch() {
    Game.set('play3d');
    this.status = 'loading';
    loadThree().then((ok) => {
      if (!ok || !this.initRenderer()) { this.status = 'fail'; return; }
      this.start();
      this.status = 'run';
    });
  },
  enter() { document.getElementById('game3d').style.display = 'block'; },
  leave() { document.getElementById('game3d').style.display = 'none'; Play.overlay = null; },

  initRenderer() {
    if (this.inited) return true;
    const cv = document.getElementById('game3d');
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !IS_TOUCH, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.25 : 1.5));
    const S = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 4000);
    S.add(new THREE.AmbientLight(0xffffff, 0.55));
    this.hemi = new THREE.HemisphereLight(0x8899ff, 0x331144, 0.45); S.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 0.95); S.add(this.sunLight); S.add(this.sunLight.target);

    // céu e objetos "no infinito" (seguem a câmera)
    this.far = new THREE.Group(); S.add(this.far);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false }));
    this.sky.renderOrder = -10; this.far.add(this.sky);
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(170, 48, 24), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    this.planet.position.set(-700, -180, 900); this.far.add(this.planet);
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff0d0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.sunSprite.scale.set(500, 500, 1); this.far.add(this.sunSprite);

    // partículas
    this.sparks = new Glow3(S, 2500, 0.9);
    this.flames = new Glow3(S, 1500, 5);
    this.halos = new Glow3(S, 1600, 3.2);
    this.trail = new Glow3(S, 1500, 1.1);

    // projéteis (instanciados)
    this.pbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 2.6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 600);
    this.ebMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 700);
    this.scMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshBasicMaterial({ color: 0xffffff }), 300);
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0xffffff }), 500);
    const white = new THREE.Color(1, 1, 1);
    for (const m of [this.pbMesh, this.ebMesh, this.scMesh, this.debris]) {
      for (let i = 0; i < m.count; i++) m.setColorAt(i, white);
      m.count = 0; m.frustumCulled = false; S.add(m);
    }

    // poeira espacial (rastros que mostram a velocidade)
    const N = 360;
    this.dustPts = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) this.dustPts[i] = rand(-90, 90);
    this.dustPos = new Float32Array(N * 6);
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dust = new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.dust.frustumCulled = false; S.add(this.dust);

    // nave do jogador
    this.pGroup = new THREE.Group(); S.add(this.pGroup);
    this.pBank = new THREE.Group(); this.pGroup.add(this.pBank);
    this.engine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x3ef2ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.pBank.add(this.engine);
    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.pGroup.add(this.shieldMesh);

    this.flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.v = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), e: new THREE.Vector3(), f: new THREE.Vector3(), m: new THREE.Matrix4(), o: new THREE.Object3D(), col: new THREE.Color() };
    this.inited = true;
    return true;
  },

  start() {
    createRun();
    G.mode3d = true;
    G.player.entering = false; G.player.x = -9999; G.player.y = -9999;
    FX.reset();
    Play.overlay = null; Play.hintT = 99;
    Sound.setDuck(1); Sound.playMusic('game');
    // estado do mundo
    this.p = {
      pos: new THREE.Vector3(), q: new THREE.Quaternion(), vel: new THREE.Vector3(), speed: 0,
      boost: 1, boosting: false, bank: 0, fireT: 0, missileT: 1, droneT: 0, droneA: 0, yawIn: 0, pitchIn: 0,
    };
    this.enemies = []; this.pb = []; this.eb = []; this.scrap = []; this.debrisL = []; this.fxo = []; this.turrets = []; this.vortices = []; this.strikes = [];
    this.drones = [];
    this.camPos = new THREE.Vector3(0, 3, -12); this.camQ = new THREE.Quaternion();
    this.shake = 0; this.warpK = 0; this.fov = 70; this.t = 0; this.joy = null; this.boundWarn = 0;
    for (const g of [this.sparks, this.flames, this.halos, this.trail]) g.clear();
    if (this.shipMesh) this.pBank.remove(this.shipMesh);
    this.shipMesh = new THREE.Mesh(shipGeometry(G.ship.id), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.pBank.add(this.shipMesh);
    this.engine.position.set(0, 0, -2.9);
    this.setMap(G.map);
    this.startSector();
  },

  // ---------------- mapa / cenário ----------------
  setMap(m) {
    const S = this.scene;
    this.sky.material.map = skyTexture(m); this.sky.material.needsUpdate = true;
    this.planet.material.map = planetTexture(m); this.planet.material.needsUpdate = true;
    this.hemi.color.set(m.neb[0]); this.hemi.groundColor.set(m.neb[1]);
    const sunDir = new THREE.Vector3(0.55, 0.35, -0.75).normalize();
    this.sunDir = sunDir;
    this.sunSprite.position.copy(sunDir).multiplyScalar(1500);
    this.sunSprite.material.color.set(m.hazard === 'flares' ? '#ffb347' : m.star);
    this.sunSprite.scale.setScalar(m.hazard === 'flares' ? 1400 : 420);
    this.sunLight.position.copy(sunDir).multiplyScalar(100);
    this.sunLight.color.set(m.hazard === 'flares' ? '#ffd2a0' : '#ffffff');
    // limpa objetos do mapa anterior
    if (this.mapObjs) for (const o of this.mapObjs) S.remove(o);
    this.mapObjs = [];
    this.rocks = []; this.mines = []; this.hole = null;
    // asteroides
    const nRocks = m.hazard === 'asteroids' ? 150 : 26;
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rm = new THREE.InstancedMesh(rockGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(m.planet[1]).lerp(new THREE.Color('#8a80a8'), 0.6), flatShading: true }), nRocks);
    for (let i = 0; i < nRocks; i++) {
      const r = m.hazard === 'asteroids' ? rand(2.5, 13) : rand(4, 16);
      const d = m.hazard === 'asteroids' ? rand(40, 560) : rand(260, 700);
      const dir = new THREE.Vector3().randomDirection();
      this.rocks.push({ pos: dir.multiplyScalar(d), r, rot: new THREE.Euler(rand(TAU), rand(TAU), rand(TAU)), spin: new THREE.Vector3(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5)), sx: rand(0.7, 1.3) });
    }
    rm.frustumCulled = false; this.rockMesh = rm; S.add(rm); this.mapObjs.push(rm);
    // minas
    if (m.hazard === 'mines') {
      const mg = new THREE.OctahedronGeometry(1.6, 0);
      for (let i = 0; i < 40; i++) {
        const mesh = new THREE.Mesh(mg, new THREE.MeshLambertMaterial({ color: 0x55606a, emissive: 0x330000 }));
        mesh.position.copy(new THREE.Vector3().randomDirection().multiplyScalar(rand(60, 480)));
        S.add(mesh); this.mapObjs.push(mesh);
        this.mines.push({ mesh, armed: 0, dead: false, t: rand(TAU) });
      }
    }
    // buraco negro
    if (m.hazard === 'gravity') {
      const g = new THREE.Group(); g.position.set(0, -30, 260);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(14, 32, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })));
      const disk = new THREE.Mesh(new THREE.RingGeometry(14, 70, 64), new THREE.MeshBasicMaterial({ map: diskTexture(), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      disk.rotation.x = -Math.PI / 2 + 0.35; g.add(disk);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xc97bff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      halo.scale.set(150, 150, 1); g.add(halo);
      S.add(g); this.mapObjs.push(g);
      this.hole = { pos: g.position, disk };
    }
    this.hazT = 4;
  },

  startSector() {
    const p = this.p;
    p.pos.set(0, 0, -220); p.q.identity(); p.speed = this.baseSpeed();
    this.clearEnemies();
    this.startWave();
  },

  clearEnemies() {
    for (const e of this.enemies) this.scene.remove(e.mesh);
    this.enemies = []; this.eb = []; this.strikes = []; G.boss = null;
    for (const o of this.fxo) o.kill();
    this.fxo = [];
  },

  baseSpeed() { return 30 * (G.stats.speed / 430); },

  // ---------------- direção das fases ----------------
  setPhase(ph) { G.phase = ph; G.phaseT = 0; },

  startWave() {
    G.wave++;
    G.budget = 4 + G.sector * 3 + G.wave * 2;
    this.toSpawn = G.budget; G.waveBudget = G.budget; this.spawnT = 1.2;
    this.setPhase('intro');
    Director.banner(`ONDA ${G.wave}/${G.wavesPerSector}`, G.wave === 1 ? `SETOR ${G.sector} · ${G.map.name}` : null, G.map.accent, 1.8);
    Sound.play('wave');
  },

  afterPerk() {
    const n = G.afterPerk;
    if (n === 'boss') {
      this.setPhase('bossWarn');
      Director.banner('ALERTA', 'CHEFE SE APROXIMANDO', PAL.red, 3);
      Sound.play('warning');
    } else if (n === 'sector' || n === 'elite') {
      G.eliteFight = false;
      this.setPhase('route');
      Play.openRoutes();
    } else this.startWave();
  },
  chooseElite(nd) {
    G.eliteFight = true; G.eliteBoss = nd.eliteBoss; G.wave = 0;
    G.map = nd.map; G.visited.push(nd.map.id);
    this.setPhase('warp');
    this.warpSwap = false;
    Director.banner('COMBATE DE ELITE', `${nd.name} · ${BOSSES[nd.eliteBoss].name}`, PAL.red, 2.3);
    Sound.play('charge');
  },

  chooseRoute(nd) {
    G.sector++; G.wave = 0;
    G.map = nd.map; G.visited.push(nd.map.id);
    this.setPhase('warp');
    this.warpSwap = false;
    Director.banner(`SETOR ${G.sector}`, `${nd.name} · ${nd.map.hazardName}`, nd.map.accent, 2.3);
    Sound.play('charge');
  },

  direct(dt) {
    G.phaseT += dt;
    switch (G.phase) {
      case 'intro': if (G.phaseT > 1.5) this.setPhase('wave'); break;
      case 'wave': {
        this.spawnT -= dt;
        const cap = 6 + G.sector * 2;
        if (this.toSpawn > 0 && this.spawnT <= 0 && this.enemies.length < cap) {
          const avail = GROUPS3.filter((g) => (G.sector > 1 || G.wave >= g.minWave) && g.cost <= Math.max(this.toSpawn, 1));
          const g = weightedPick(avail, (q) => q.w);
          g.spawn(this.spawnDir());
          this.toSpawn -= g.cost;
          this.spawnT = Math.max(1.1, 3 - G.sector * 0.2 - G.wave * 0.15) + rand(0, 0.8);
        }
        G.budget = this.toSpawn + this.enemies.filter((e) => !e.dead).length * 1.2;
        if (this.toSpawn <= 0 && !this.enemies.some((e) => !e.dead && e.type !== 'decoy')) this.waveClear();
        break;
      }
      case 'clear': if (G.phaseT > 1.6) Director.openPerk(G.wave >= G.wavesPerSector ? 'boss' : 'wave'); break;
      case 'bossWarn':
        if (G.phaseT > 1.6 && !G.intro) { G.intro = { def: BOSSES[bossKey()], t: 0, skip: false }; Sound.play('boss'); Sound.setDuck(0.3); }
        if (G.intro) {
          G.intro.t += dt;
          if (G.intro.t > 5 || G.intro.skip) { G.intro = null; Sound.setDuck(1); this.spawnBoss(); this.setPhase('boss'); }
        }
        break;
      case 'bossDead': this.bossDeathSeq(dt); break;
      case 'warp':
        this.warpK = Math.min(1, this.warpK + dt * 1.2);
        if (G.phaseT > 1.2 && !this.warpSwap) { this.warpSwap = true; this.setMap(G.map); this.clearEnemies(); this.p.pos.set(0, 0, -220); FX.flash('#ffffff', 0.7); }
        if (G.phaseT > 2.4) {
          this.warpK = 0;
          if (G.eliteFight) { this.setPhase('bossWarn'); Director.banner('ALERTA', 'NAVE DE ELITE SE APROXIMANDO', PAL.red, 3); Sound.play('warning'); }
          else this.startWave();
        }
        break;
      case 'dying': if (G.phaseT > 0.7) Play.endRun(); break;
    }
  },

  waveClear() {
    this.setPhase('clear');
    const bonus = Math.round((10 + G.sector * 5 + G.wave * 3) * G.stats.scrapMul * (1 + G.map.scrapBonus + G.scrapExtra));
    G.scrap += bonus; G.score += 250 * G.sector;
    const pl = G.player;
    if (G.stats.waveHeal && pl.hp < G.stats.maxHp) pl.hp = Math.min(G.stats.maxHp, pl.hp + G.stats.waveHeal);
    for (const s of this.scrap) s.magnet = true;
    Director.banner('ONDA COMPLETA', `+${bonus} sucata`, PAL.green, 1.5);
    Sound.play('wave');
  },

  spawnDir() {
    const p = this.p, fwd = this.v.a.set(0, 0, 1).applyQuaternion(p.q).clone();
    const d = Math.random() < 0.65 ? fwd.add(new THREE.Vector3().randomDirection().multiplyScalar(0.8)).normalize() : new THREE.Vector3().randomDirection();
    return p.pos.clone().add(d.multiplyScalar(rand(170, 230)));
  },

  // ---------------- inimigos ----------------
  spawnEnemy(type, at, o = {}) {
    const d = E3DEF[type];
    const key = o.sprite || pick(d.sprites);
    const geo = o.geo || enemyGeometry(key, d.size);
    const elite = !o.noElite && type !== 'swarm' && type !== 'decoy' && Math.random() < Math.min(0.3, 0.02 + (G.sector - 1) * 0.07 + G.wave * 0.012);
    const mesh = new THREE.Mesh(geo, o.mat || new THREE.MeshLambertMaterial({ vertexColors: true, emissive: elite ? new THREE.Color(PAL.gold).multiplyScalar(0.25) : 0x000000 }));
    const sc = elite ? 1.3 : 1; mesh.scale.setScalar(sc);
    const pos = at.clone();
    if (o.group != null) pos.add(new THREE.Vector3((o.idx - 2) * 6, (o.idx % 2) * 4, -o.idx * 4));
    mesh.position.copy(pos);
    this.scene.add(mesh);
    const hpMul = 1 + (G.sector - 1) * 0.65 + (G.wave - 1) * 0.1;
    const e = {
      type, d, mesh, pos, dir: G.mode3d ? this.p.pos.clone().sub(pos).normalize() : new THREE.Vector3(0, 0, 1),
      r: geo.userData.radius * 0.85 * sc, hp: d.hp * hpMul * (elite ? 2.5 : 1), maxHp: 0, elite, flash: 0, dead: false, t: rand(10),
      fireT: d.fire ? rand(d.fire[0], d.fire[1]) : 0, state: 0, orbitA: rand(TAU), orbitAxis: new THREE.Vector3(0, 0, 1).add(new THREE.Vector3().randomDirection().multiplyScalar(0.5)).normalize(),
      R: rand(45, 75), group: o.group || null, idx: o.idx || 0, value: d.value * (elite ? 3 : 1), palette: geo.userData.palette,
    };
    e.maxHp = e.hp;
    if (o.owner) { e.owner = o.owner; mesh.material.transparent = true; mesh.material.opacity = 0.6; }
    this.enemies.push(e);
    return e;
  },

  steer(e, target, speed, turn, dt) {
    const want = this.v.a.copy(target).sub(e.pos);
    const dist = want.length();
    if (dist > 0.001) want.multiplyScalar(1 / dist);
    e.dir.lerp(want, 1 - Math.exp(-turn * dt)).normalize();
    e.pos.addScaledVector(e.dir, speed * dt);
    return dist;
  },

  updateEnemy(e, dt) {
    const p = this.p, d = e.d, tw = G.timewarp > 0 ? 0.35 : 1;
    dt *= tw;
    e.t += dt; e.flash = Math.max(0, e.flash - dt);
    const toP = this.v.b.copy(p.pos).sub(e.pos), dist = toP.length();
    const sp = d.speed * (1 + (G.sector - 1) * 0.05);
    // acompanham o voo do jogador (combate no referencial da nave) e tendem a ficar à frente dela
    const charging = d.ai === 'diver' && e.state === 2;
    if (!charging) e.pos.addScaledVector(p.vel, dt * 0.85);
    const pf = this.v.e.set(0, 0, 1).applyQuaternion(p.q);
    switch (d.ai) {
      case 'orbit': {
        e.orbitA += dt * 0.3;
        // circula num anel à frente da nave (eixo ~ direção do voo, um pouco inclinado)
        const axis = this.v.c.copy(e.orbitAxis).applyQuaternion(p.q);
        const off = new THREE.Vector3(1, 0, 0).applyAxisAngle(axis, e.orbitA).cross(axis).normalize().multiplyScalar(e.R * 0.55);
        this.steer(e, off.add(p.pos).addScaledVector(pf, e.R), sp, 1.6, dt);
        break;
      }
      case 'keep': {
        const want = this.v.c.copy(e.pos).sub(p.pos).normalize().lerp(pf, 0.45).normalize().multiplyScalar(e.R + 25).add(p.pos);
        want.addScaledVector(e.orbitAxis, Math.sin(e.t * 0.6) * 18);
        this.steer(e, want, sp, 1.2, dt);
        break;
      }
      case 'swarm': {
        const g = e.group;
        if (!g.lead) { g.lead = { a: rand(TAU), axis: new THREE.Vector3().randomDirection(), diveT: rand(4, 7), dive: 0 }; }
        if (e.idx === 0) { g.lead.a += dt * 0.5; g.lead.diveT -= dt; if (g.lead.diveT <= 0) { g.lead.dive = 2.5; g.lead.diveT = rand(6, 9); } g.lead.dive -= dt; }
        const L = g.lead;
        let target;
        if (L.dive > 0) target = this.v.c.copy(p.pos);
        else target = new THREE.Vector3(1, 0, 0).applyAxisAngle(L.axis, L.a).cross(L.axis).normalize().multiplyScalar(70).add(p.pos);
        target.add(new THREE.Vector3(Math.sin(e.idx * 2.1) * 7, Math.cos(e.idx * 1.7) * 7, 0));
        this.steer(e, target, sp * (L.dive > 0 ? 1.4 : 1), 2.2, dt);
        break;
      }
      case 'diver': {
        if (e.state === 0) {
          const want = this.v.c.copy(e.pos).sub(p.pos).normalize().lerp(pf, 0.4).normalize().multiplyScalar(65).add(p.pos);
          this.steer(e, want, sp, 1.5, dt);
          if (Math.abs(dist - 65) < 12) { e.state = 1; e.tel = 0.9; }
        } else if (e.state === 1) {
          e.tel -= dt;
          e.dir.lerp(toP.clone().normalize(), 1 - Math.exp(-6 * dt)).normalize();
          this.halos.add(e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 0.12, d.color);
          if (e.tel <= 0) { e.state = 2; e.chargeT = 2; e.lock = toP.clone().normalize(); Sound.play('charge'); }
        } else {
          e.chargeT -= dt;
          e.dir.copy(e.lock);
          e.pos.addScaledVector(e.lock, 95 * dt);
          this.flames.add(e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 0.35, d.color, 3);
          if (e.chargeT <= 0) e.state = 0;
        }
        break;
      }
    }
    // tiro
    if (d.fire && dist < 190 && G.phase !== 'bossDead') {
      e.fireT -= dt * (1 + Math.min(1, (G.sector - 1) * 0.15));
      if (e.fireT <= 0) {
        e.fireT = rand(d.fire[0], d.fire[1]);
        if (d.ring) this.ringShot(e.pos, 14, 26, d.color, toP);
        else {
          const n = d.burst || 1;
          for (let i = 0; i < n; i++) setTimeout(() => { if (!e.dead && G.mode3d) this.aimShot(e.pos, 36, d.color, 0.04); }, i * 140);
        }
        Sound.play('eshoot');
      }
    }
    // colisão com o jogador
    if (dist < e.r + 2 && !p.dead) { this.hurtPlayer(); this.damageEnemy(e, 5, false); }
    e.mesh.position.copy(e.pos);
    this.lookDir(e.mesh, e.dir);
  },

  lookDir(mesh, dir) {
    const v = this.v;
    v.m.lookAt(v.d.set(0, 0, 0), dir, v.c.set(0, 1, 0));
    mesh.quaternion.setFromRotationMatrix(v.m);
    mesh.rotateY(Math.PI); // lookAt de Matrix4 aponta o -Z; os modelos olham para +Z
  },

  // ---------------- projéteis inimigos ----------------
  aimShot(from, spd, color, spread = 0) {
    const p = this.p, dist = from.distanceTo(p.pos);
    const lead = p.pos.clone().addScaledVector(p.vel, (dist / spd) * 0.6);
    const dir = lead.sub(from).normalize();
    if (spread) dir.add(new THREE.Vector3().randomDirection().multiplyScalar(spread)).normalize();
    this.ebullet(from, dir, spd, color);
  },
  ebullet(from, dir, spd, color, r = 0.75) {
    spd *= 1 + Math.min(0.5, (G.sector - 1) * 0.08);
    this.eb.push({ pos: from.clone(), vel: dir.clone().multiplyScalar(spd), life: 7, color: new THREE.Color(color), r, dead: false });
  },
  ringShot(from, n, spd, color, toP) {
    const f = toP.clone().normalize(), up = new THREE.Vector3(0, 1, 0);
    if (Math.abs(f.dot(up)) > 0.9) up.set(1, 0, 0);
    const side = new THREE.Vector3().crossVectors(f, up).normalize(), up2 = new THREE.Vector3().crossVectors(side, f);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const dir = f.clone().multiplyScalar(0.8).addScaledVector(side, Math.cos(a) * 0.6).addScaledVector(up2, Math.sin(a) * 0.6).normalize();
      this.ebullet(from, dir, spd, color);
    }
  },
  sphereShot(from, n, spd, color) {
    const ga = Math.PI * (3 - Math.sqrt(5)), off = rand(TAU);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * ga + off;
      this.ebullet(from, new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), spd, color);
    }
  },

  // ---------------- chefe ----------------
  spawnBoss() {
    const key = bossKey(), def = BOSSES[key], p = this.p;
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.q);
    const at = p.pos.clone().addScaledVector(fwd, 140);
    const geo = enemyGeometry(def.sprite, 1.7);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(def.color).multiplyScalar(0.12) }));
    mesh.position.copy(at); this.scene.add(mesh);
    const s = G.sector;
    const b = {
      isBoss: true, key, def, name: def.name + (s > 6 ? ' Ω' : ''), color: def.color, mesh, pos: at, dir: fwd.clone().negate(),
      r: geo.userData.radius * 0.8, hp: 300 * (1 + (s - 1) * 0.9), maxHp: 0, t: 0, flash: 0, dead: false, dying: 0, entering: true,
      orbitA: rand(TAU), axis: new THREE.Vector3(0, 1, 0).add(new THREE.Vector3().randomDirection().multiplyScalar(0.4)).normalize(),
      patT: 2.5, palette: geo.userData.palette, value: 1500 * s, boomT: 0, pull: 0, nodes: null, abilityT: 4, alpha: 1,
      get frac() { return Math.max(0, this.hp / this.maxHp); },
    };
    if (G.eliteFight) b.hp *= 0.55;
    b.maxHp = b.hp;
    if (key === 'dread') this.makeNodes(b);
    this.enemies.push(b); G.boss = b;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: def.color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5 }));
    halo.scale.setScalar(b.r * 4); mesh.add(halo);
    FX.shake(0.6); FX.flash(def.color, 0.3);
  },

  makeNodes(b) {
    b.nodes = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(3, 0), new THREE.MeshLambertMaterial({ color: 0xdffbff, emissive: new THREE.Color(b.color).multiplyScalar(0.6) }));
      this.scene.add(m);
      b.nodes.push({ a: (i / 6) * TAU, hp: 8 * (1 + (G.sector - 1) * 0.5), dead: false, mesh: m, pos: new THREE.Vector3() });
    }
    b.nodeT = 0;
  },

  updateBoss(b, dt) {
    const p = this.p, tw = G.timewarp > 0 ? 0.5 : 1;
    dt *= tw;
    b.t += dt; b.flash = Math.max(0, b.flash - dt);
    if (b.dying) return;
    const toP = this.v.b.copy(p.pos).sub(b.pos), dist = toP.length();
    // paira à frente do jogador, girando ao redor dele
    b.orbitA += dt * 0.12;
    const off = new THREE.Vector3(1, 0, 0).applyAxisAngle(b.axis, b.orbitA).multiplyScalar(105);
    const target = this.v.c.copy(p.pos).add(off).addScaledVector(this.v.e.set(0, 0, 1).applyQuaternion(p.q), 45);
    if (!b.entering) b.pos.addScaledVector(p.vel, dt * 0.8);
    b.pos.lerp(target, 1 - Math.exp(-(b.entering ? 0.8 : 0.5) * dt));
    if (b.entering && b.t > 2) b.entering = false;
    b.dir.lerp(toP.clone().normalize(), 1 - Math.exp(-3 * dt)).normalize();
    b.mesh.position.copy(b.pos); this.lookDir(b.mesh, b.dir);
    b.mesh.material.opacity = b.alpha; b.mesh.material.transparent = b.alpha < 1;
    if (b.entering) return;
    const phase = b.frac > 0.66 ? 1 : b.frac > 0.33 ? 2 : 3;
    // padrões de tiro
    b.patT -= dt;
    if (b.patT <= 0) {
      const opts = ['sphere', 'aimed', 'spiral'];
      const pat = pick(opts);
      b.patT = (phase === 3 ? 2.2 : 3.2);
      if (pat === 'sphere') { this.sphereShot(b.pos, 26 + phase * 10, 26, b.color); Sound.play('eshoot'); }
      else if (pat === 'aimed') { for (let i = 0; i < 3 + phase; i++) setTimeout(() => { if (!b.dead && !b.dying && G.mode3d) { for (let k = 0; k < 5; k++) this.aimShot(b.pos, 40, b.color, 0.12); Sound.play('eshoot'); } }, i * 260); }
      else { b.spiral = 2.6; b.spiralA = 0; }
    }
    if (b.spiral > 0) {
      b.spiral -= dt; b.spiralT = (b.spiralT || 0) - dt;
      if (b.spiralT <= 0) {
        b.spiralT = 0.09; b.spiralA += 0.5;
        const f = toP.clone().normalize(), side = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up2 = new THREE.Vector3().crossVectors(side, f);
        for (let k = 0; k < 2 + phase; k++) {
          const a = b.spiralA + (k / (2 + phase)) * TAU;
          this.ebullet(b.pos, f.clone().multiplyScalar(0.55).addScaledVector(side, Math.cos(a)).addScaledVector(up2, Math.sin(a)).normalize(), 30, b.color);
        }
      }
    }
    this.bossAbility(b, dt, phase, toP, dist);
    if (dist < b.r + 3) this.hurtPlayer();
  },

  // habilidade única de cada chefe
  bossAbility(b, dt, phase, toP, dist) {
    const p = this.p;
    b.abilityT -= dt;
    switch (b.key) {
      case 'dread': {
        b.nodeA = (b.nodeA || 0) + dt * (phase === 3 ? 1.6 : 1);
        for (const n of b.nodes) {
          if (n.dead) continue;
          const a = n.a + b.nodeA;
          n.pos.set(Math.cos(a) * b.r * 1.35, Math.sin(a * 0.5) * 4, Math.sin(a) * b.r * 1.35).add(b.pos);
          n.mesh.position.copy(n.pos); n.mesh.rotation.y += dt * 3;
        }
        if (b.nodes.every((n) => n.dead)) { b.nodeT += dt; if (b.nodeT > 9) { for (const n of b.nodes) this.scene.remove(n.mesh); this.makeNodes(b); } }
        break;
      }
      case 'hive':
        if (b.abilityT <= 0) { b.abilityT = phase === 3 ? 6 : 8; const g = {}; for (let i = 0; i < 5; i++) this.spawnEnemy('swarm', b.pos.clone(), { group: g, idx: i, noElite: true }); Sound.play('warning'); }
        break;
      case 'eye':
        if (b.abilityT <= 0 && !b.beam) { b.abilityT = phase === 3 ? 6 : 8; this.startEyeBeam(b); }
        if (b.beam) this.updateEyeBeam(b, dt);
        break;
      case 'devourer': {
        b.pullBase = 9 + phase * 3;
        if (b.abilityT <= 0) { b.abilityT = 7; b.inhale = 2.5; Sound.play('charge'); }
        let pull = b.pullBase;
        if (b.inhale > 0) {
          b.inhale -= dt; pull += 32;
          for (let i = 0; i < 3; i++) { const q = p.pos.clone().lerp(b.pos, Math.random()); this.halos.add(q.x + rand(-6, 6), q.y + rand(-6, 6), q.z + rand(-6, 6), 0, 0, 0, 0.3, b.color); }
          for (const eb of this.eb) { const d2 = eb.pos.distanceTo(b.pos); if (d2 < b.r) eb.dead = true; else eb.vel.addScaledVector(b.pos.clone().sub(eb.pos).normalize(), 40 * dt); }
        }
        if (!p.dead) p.pos.addScaledVector(toP.clone().normalize(), -pull * dt);
        break;
      }
      case 'queen':
        if (b.abilityT <= 0 && !b.tp) { b.abilityT = phase === 3 ? 5 : 7; b.tp = 1; Sound.play('charge'); }
        if (b.tp) {
          b.tp -= dt * 1.6;
          b.alpha = Math.abs(b.tp - 0.5) * 2;
          if (b.tp < 0.5 && !b.tpDone) {
            b.tpDone = true;
            const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.q);
            b.pos.copy(p.pos).add(fwd.add(new THREE.Vector3().randomDirection().multiplyScalar(0.9)).normalize().multiplyScalar(90));
            b.orbitA = rand(TAU);
            const n = phase >= 2 ? 3 : 2;
            for (let i = 0; i < n; i++) this.spawnEnemy('decoy', b.pos.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(25)), { geo: b.mesh.geometry, mat: new THREE.MeshLambertMaterial({ vertexColors: true }), owner: b, noElite: true });
          }
          if (b.tp <= 0) { b.tp = 0; b.tpDone = false; b.alpha = 1; }
        }
        break;
      case 'titan':
        if (b.abilityT <= 0) {
          b.abilityT = phase === 3 ? 3.5 : 5;
          for (let i = 0; i < 2 + phase; i++) setTimeout(() => { if (G.mode3d && !b.dying) this.spawnStrike(p.pos.clone().addScaledVector(p.vel, 1.1).add(new THREE.Vector3().randomDirection().multiplyScalar(i ? 12 : 0)), 10, 1.2, true); }, i * 350);
        }
        break;
    }
  },

  startEyeBeam(b) {
    const p = this.p, toP = p.pos.clone().sub(b.pos).normalize();
    const side = new THREE.Vector3().crossVectors(toP, new THREE.Vector3(0, 1, 0)).normalize();
    b.beam = { t: 0, from: toP.clone().addScaledVector(side, -0.7).normalize(), to: toP.clone().addScaledVector(side, 0.7).normalize(), mesh: null };
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(m); b.beam.mesh = m;
    Sound.play('charge');
  },
  updateEyeBeam(b, dt) {
    const B = b.beam, p = this.p;
    B.t += dt;
    const warn = 1.2, dur = 2.6;
    const k = B.t < warn ? 0 : clamp((B.t - warn) / dur, 0, 1);
    const dir = B.from.clone().lerp(B.to, k).normalize();
    const len = 320, w = B.t < warn ? 0.4 : 3.2;
    this.placeBeam(B.mesh, b.pos, b.pos.clone().addScaledVector(dir, len), w);
    B.mesh.material.opacity = B.t < warn ? 0.3 + 0.3 * Math.sin(B.t * 30) : 0.85;
    if (B.t >= warn && !B.fired) { B.fired = true; Sound.play('laser'); }
    if (B.t >= warn) {
      const rel = p.pos.clone().sub(b.pos), along = rel.dot(dir);
      if (along > 0 && along < len && rel.addScaledVector(dir, -along).length() < w + 1.4) this.hurtPlayer();
    }
    if (B.t > warn + dur) { this.scene.remove(B.mesh); b.beam = null; }
  },
  placeBeam(mesh, a, b, w) {
    const mid = a.clone().add(b).multiplyScalar(0.5), dir = b.clone().sub(a), len = dir.length();
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.scale.set(w, len, w);
  },

  // raios que caem (Titã, Tempestade Iônica e Ataque Orbital)
  spawnStrike(pos, r, delay, hostile, dmg = 0, target = null) {
    const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: hostile ? 0x7fe9ff : 0xffd23e, wireframe: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.copy(pos); ring.scale.setScalar(r); this.scene.add(ring);
    this.strikes.push({ pos, r, delay, t: 0, hostile, dmg, target, mesh: ring });
  },
  updateStrikes(dt) {
    for (const s of this.strikes) {
      s.t += dt;
      if (s.target && !s.target.dead) s.pos.copy(s.target.pos);
      s.mesh.position.copy(s.pos);
      s.mesh.rotation.y += dt * 2;
      s.mesh.material.opacity = 0.3 + 0.4 * Math.abs(Math.sin(s.t * 12));
      if (s.t >= s.delay) {
        s.dead = true; this.scene.remove(s.mesh);
        const top = s.pos.clone().add(new THREE.Vector3(rand(-20, 20), 220, rand(-20, 20)));
        this.lightning([top, s.pos], s.hostile ? '#bff4ff' : '#ffe9a0', 8);
        this.explode(s.pos, s.hostile ? '#7fe9ff' : PAL.gold, 1.4);
        Sound.play('laser');
        if (s.hostile) { if (this.p.pos.distanceTo(s.pos) < s.r + 1.2) this.hurtPlayer(); }
        else for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(s.pos) < s.r + e.r) this.damageEnemy(e, s.dmg, true);
      }
    }
    this.strikes = this.strikes.filter((s) => !s.dead);
  },

  lightning(pts, color, segs = 6) {
    const arr = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b);
      for (let k = 0; k <= segs; k++) {
        const q = a.clone().lerp(b, k / segs);
        if (k > 0 && k < segs) q.add(new THREE.Vector3().randomDirection().multiplyScalar(len * 0.06));
        arr.push(q);
        if (k % 2 === 0) this.halos.add(q.x, q.y, q.z, 0, 0, 0, 0.25, color);
      }
    }
    const geo = new THREE.BufferGeometry().setFromPoints(arr);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(line);
    this.addFx(0.25, (k) => { line.material.opacity = 1 - k; }, () => { this.scene.remove(line); geo.dispose(); });
  },

  addFx(dur, upd, end) {
    const o = { t: 0, dur, upd, end, kill() { if (!this.done) { this.done = true; if (end) end(); } } };
    this.fxo.push(o);
    return o;
  },

  bossDeathSeq(dt) {
    const b = G.boss;
    if (!b) return;
    if (!b.dead) {
      b.dying += dt; b.boomT -= dt;
      if (b.boomT <= 0) {
        b.boomT = 0.12;
        this.explode(b.pos.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(b.r * 0.8)), pick([b.color, PAL.orange, '#ffffff']), rand(1, 1.8));
        Sound.play('kill');
      }
      b.mesh.rotation.z += dt * 0.8;
      if (b.dying > 2.2) {
        b.dead = true; this.scene.remove(b.mesh);
        if (b.nodes) for (const n of b.nodes) this.scene.remove(n.mesh);
        this.explode(b.pos, b.color, 5, b.palette);
        this.shock(b.pos, '#ffffff', b.r * 5);
        FX.flash('#ffffff', 0.8); FX.shake(1);
        Sound.play('bigboom');
        this.dropScrap(b.pos, 40 + 20 * G.sector, true);
        G.player.hp = Math.min(G.stats.maxHp, G.player.hp + 2);
        Director.banner('CHEFE DERROTADO', `+${fmtNum(b.value)} pontos`, PAL.gold, 2.2);
      }
    } else if (G.phaseT > 3) for (const s of this.scrap) s.magnet = true;
    if (G.phaseT > 4.6) { G.boss = null; Director.openPerk(G.eliteFight ? 'elite' : 'sector', 'rare'); }
  },

  // ---------------- dano / mortes ----------------
  damageEnemy(e, dmg, crit, at) {
    if (e.dead || e.dying || e.entering) return;
    e.hp -= dmg; e.flash = 0.07;
    if (SAVE.settings.numbers && at) {
      const s = this.toScreen(at);
      if (s) FX.text(s.x, s.y - 10, String(Math.round(dmg * 10) / 10).replace(/\.0$/, ''), crit ? PAL.yellow : '#ffffff', crit ? 18 : 13, 0.6);
    }
    if (e.hp <= 0) {
      if (e.isBoss) {
        e.dying = 0.001; this.setPhase('bossDead');
        for (const eb of this.eb) eb.dead = true;
        for (const o of this.enemies) if (o !== e && !o.dead) this.killEnemy(o, true);
        if (e.beam) { this.scene.remove(e.beam.mesh); e.beam = null; }
        G.bosses++; G.score += e.value;
        FX.flash('#ffffff', 0.5); Sound.play('bigboom');
      } else this.killEnemy(e);
    }
  },

  killEnemy(e, quiet) {
    e.dead = true; this.scene.remove(e.mesh);
    if (e.type === 'decoy' || quiet) { this.explode(e.pos, e.d.color, 0.8, e.palette); return; }
    G.kills++; G.combo++; G.comboT = 2.6; G.bestCombo = Math.max(G.bestCombo, G.combo);
    if (e.elite) G.elites++;
    G.score += Math.round(e.value * comboMult());
    Deck.gain((e.elite ? 0.6 : 0.12) * G.stats.energyRate);
    this.explode(e.pos, e.d.color, e.d.size * 2.2 * (e.elite ? 1.4 : 1), e.palette);
    Sound.play('kill');
    const n = randInt(e.d.scrap[0], e.d.scrap[1]) * (e.elite ? 3 : 1);
    if (n) this.dropScrap(e.pos, n);
    if (Math.random() < G.stats.healDrop) this.scrap.push({ pos: e.pos.clone(), vel: new THREE.Vector3().randomDirection().multiplyScalar(8), heal: true, t: 0, magnet: false });
    // munição explosiva e arco voltaico (perks)
  },

  dropScrap(pos, n, big) {
    const k = Math.min(n, big ? 40 : 6), val = n / k;
    for (let i = 0; i < k; i++) this.scrap.push({ pos: pos.clone(), vel: new THREE.Vector3().randomDirection().multiplyScalar(rand(6, big ? 40 : 18)), value: val, t: 0, magnet: false });
  },

  explode(pos, color, size = 1, palette) {
    const c = new THREE.Color(color);
    for (let i = 0; i < 14 * size; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(rand(4, 16) * size); this.flames.add(pos.x, pos.y, pos.z, v.x, v.y, v.z, rand(0.4, 0.9), i % 3 ? c : new THREE.Color(PAL.orange), 2.5); }
    for (let i = 0; i < 26 * size; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(rand(20, 60) * Math.sqrt(size)); this.sparks.add(pos.x, pos.y, pos.z, v.x, v.y, v.z, rand(0.3, 0.8), i % 2 ? '#ffffff' : c, 2); }
    this.halos.add(pos.x, pos.y, pos.z, 0, 0, 0, 0.35, '#ffffff');
    if (palette && palette.length) {
      for (let i = 0; i < Math.min(40, 10 * size); i++) {
        const col = pick(palette);
        this.debrisL.push({ pos: pos.clone(), vel: new THREE.Vector3().randomDirection().multiplyScalar(rand(8, 30) * Math.sqrt(size)), rot: new THREE.Euler(rand(TAU), rand(TAU), 0), spin: rand(-8, 8), life: rand(0.9, 1.8), s: rand(0.6, 1.4) * Math.min(2, size * 0.6), col: new THREE.Color(col[0], col[1], col[2]) });
      }
    }
    this.shock(pos, color, 12 * size);
    const d = pos.distanceTo(this.p.pos);
    if (d < 120) FX.shake(Math.min(0.5, size * 0.25 * (1 - d / 120)));
  },

  shock(pos, color, R) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(pos); this.scene.add(m);
    this.addFx(0.45, (k) => { m.scale.setScalar(1 + R * easeOutCubic(k)); m.quaternion.copy(this.camera.quaternion); m.material.opacity = 1 - k; }, () => { this.scene.remove(m); m.geometry.dispose(); });
  },

  hurtPlayer() {
    const pl = G.player;
    if (pl.inv > 0 || pl.dead || G.phase === 'dying' || G.phase === 'warp') return;
    G.combo = 0; G.comboT = 0;
    if (pl.shield > 0) {
      pl.shield--; pl.inv = 1; pl.regenT = 0;
      this.shieldFlash = 1; FX.shake(0.3); Sound.play('shield');
      if (hasSyn('fortress')) { for (const b of this.eb) if (b.pos.distanceTo(this.p.pos) < 45) b.dead = true; this.shock(this.p.pos, PAL.cyan, 45); }
      return;
    }
    pl.hp--; pl.inv = 1.5;
    FX.shake(0.6); FX.flash('#ff2040', 0.35); Sound.play('hurt');
    this.explode(this.p.pos, PAL.pink, 0.6);
    if (pl.hp <= 0) {
      if (pl.revives > 0) {
        pl.revives--; pl.hp = Math.ceil(G.stats.maxHp / 2); pl.inv = 3;
        this.cardEmp(1.8);
        FX.flash('#ffe14a', 0.6); Sound.play('life');
      } else {
        pl.dead = true;
        this.explode(this.p.pos, PAL.cyan, 3, this.shipMesh.geometry.userData.palette);
        this.pBank.visible = false;
        Sound.play('bigboom');
        this.setPhase('dying');
      }
    }
  },

  // ---------------- jogador ----------------
  updatePlayer(dt) {
    const p = this.p, s = G.stats, pl = G.player, v = this.v;
    if (pl.dead) return;
    pl.inv = Math.max(0, pl.inv - dt);
    if (s.shieldRegen && pl.shield < s.shieldMax) { pl.regenT += dt; if (pl.regenT >= s.shieldRegen) { pl.regenT = 0; pl.shield++; Sound.play('shieldUp'); } }
    pl.overclock = Math.max(0, pl.overclock - dt);

    // entrada de pilotagem: yaw (esq/dir), pitch (cima/baixo), roll
    let yaw = 0, pitch = 0, roll = 0;
    if (Input.down('KeyA', 'ArrowLeft')) yaw += 1;
    if (Input.down('KeyD', 'ArrowRight')) yaw -= 1;
    if (Input.down('KeyW', 'ArrowUp')) pitch += 1;
    if (Input.down('KeyS', 'ArrowDown')) pitch -= 1;
    if (Input.down('KeyQ')) roll -= 1;
    if (Input.down('KeyE')) roll += 1;
    if (yaw || pitch) { yaw *= 0.75; pitch *= 0.75; } // teclado: curva mais leve
    const m = this.mouseSteer();
    yaw += m.x; pitch += m.y;
    if (this.joy) { yaw -= this.stickCurve(this.joy.dx); pitch -= this.stickCurve(this.joy.dy); }
    yaw = clamp(yaw, -1, 1); pitch = clamp(pitch, -1, 1);
    p.yawIn = damp(p.yawIn, yaw, 5, dt); p.pitchIn = damp(p.pitchIn, pitch, 5, dt);
    const turn = [0.8, 1.1, 1.5][SAVE.settings.sens3d ?? 1];
    // mira magnética: sem comando forte, a nave puxa devagar para o alvo travado
    const tgt = this.lockT && !this.lockT.dead ? this.lockT : this.aimAssist(p.pos, v.a.set(0, 0, 1).applyQuaternion(p.q), 0.9);
    const manual = Math.max(Math.abs(p.yawIn), Math.abs(p.pitchIn));
    if (tgt && manual < 0.6 && !pl.dead) {
      const loc = v.b.copy(tgt.pos).sub(p.pos).applyQuaternion(v.q2.copy(p.q).invert());
      if (loc.z > 0) {
        const k = 0.9 * (1 - manual / 0.6) * dt;
        v.q.setFromAxisAngle(v.a.set(0, 1, 0), clamp(Math.atan2(loc.x, loc.z), -0.5, 0.5) * k * 2); p.q.multiply(v.q);
        v.q.setFromAxisAngle(v.a.set(1, 0, 0), -clamp(Math.atan2(loc.y, loc.z), -0.5, 0.5) * k * 2); p.q.multiply(v.q);
      }
    }
    v.q.setFromAxisAngle(v.a.set(0, 1, 0), p.yawIn * turn * dt); p.q.multiply(v.q);
    v.q.setFromAxisAngle(v.a.set(1, 0, 0), -p.pitchIn * turn * 0.9 * dt); p.q.multiply(v.q);
    v.q.setFromAxisAngle(v.a.set(0, 0, 1), roll * 2.4 * dt); p.q.multiply(v.q);
    p.q.normalize();

    // turbo
    p.boosting = (Input.down('ShiftLeft', 'ShiftRight') || this.boostTouch) && p.boost > 0.05;
    p.boost = clamp(p.boost + (p.boosting ? -0.35 : 0.18) * dt, 0, 1);
    const target = this.baseSpeed() * (p.boosting ? 2 : 1);
    p.speed = damp(p.speed, target, 3, dt);
    const fwd = v.a.set(0, 0, 1).applyQuaternion(p.q);
    p.vel.copy(fwd).multiplyScalar(p.speed);
    // fronteira da zona de combate
    const R = p.pos.length();
    this.boundWarn = R > 600 ? 1 : 0;
    if (R > 600) {
      const back = v.b.copy(p.pos).negate().normalize();
      const fwdNow = v.c.set(0, 0, 1).applyQuaternion(p.q);
      v.q.setFromUnitVectors(fwdNow, fwdNow.clone().lerp(back, Math.min(1, dt * 1.2)).normalize());
      p.q.premultiply(v.q).normalize();
    }
    // buraco negro
    if (this.hole) {
      const to = v.b.copy(this.hole.pos).sub(p.pos), d = to.length();
      p.vel.addScaledVector(to.normalize(), 26 * clamp(1 - d / 420, 0, 1));
      if (d < 18) this.hurtPlayer();
    }
    p.pos.addScaledVector(p.vel, dt);

    // tiro
    const firing = SAVE.settings.autoFire || Input.down('Space') || this.mouseFiring();
    p.fireT -= dt;
    Arms.update(dt, (k) => this.fireCharged(k));
    if (firing && p.fireT <= 0 && pl.laserT <= 0 && G.phase !== 'warp' && !pl.charge) {
      p.fireT = s.fireDelay * weaponDef().delay * (pl.overclock > 0 ? 0.5 : 1) * 1.05;
      this.fire();
    }
    // mísseis (perk)
    if (s.missiles) {
      p.missileT -= dt;
      if (p.missileT <= 0) { const tg = this.nearestEnemy(p.pos, 260); if (tg) { p.missileT = 2.4 / s.missiles; this.missile(tg); } else p.missileT = 0.4; }
    }
    // drones (perk)
    while (this.drones.length < s.drones) {
      const dm = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), new THREE.MeshLambertMaterial({ color: 0xbfefff, emissive: 0x1a6070 }));
      this.scene.add(dm); this.drones.push({ mesh: dm, fireT: 0 });
    }
    p.droneA += dt * 2.2;
    this.drones.forEach((dr, i) => {
      const a = p.droneA + (i / Math.max(1, this.drones.length)) * TAU;
      const up = v.b.set(0, 1, 0).applyQuaternion(p.q), right = v.c.set(-1, 0, 0).applyQuaternion(p.q);
      dr.mesh.position.copy(p.pos).addScaledVector(right, Math.cos(a) * 5).addScaledVector(up, Math.sin(a) * 5);
      dr.mesh.rotation.y += dt * 4;
      dr.fireT -= dt;
      if (dr.fireT <= 0) { const tg = this.nearestEnemy(dr.mesh.position, 150); if (tg) { dr.fireT = 0.55; this.pbullet(dr.mesh.position, tg.pos.clone().sub(dr.mesh.position).normalize(), 0.6, '#bfefff', 'drone'); } }
    });

    // visual: inclinação nas curvas e brilho do motor
    p.bank = damp(p.bank, -p.yawIn * 0.6 + roll * 0.2, 5, dt);
    this.pGroup.position.copy(p.pos); this.pGroup.quaternion.copy(p.q);
    this.pBank.rotation.z = p.bank;
    this.pBank.visible = !(pl.inv > 0 && Math.floor(pl.inv * 12) % 2 === 0);
    const fl = (p.boosting ? 2.6 : 1.4) * (0.85 + Math.random() * 0.3);
    this.engine.scale.set(fl * 1.4, fl * 1.4, 1);
    const back = v.b.set(0, 0, -1).applyQuaternion(p.q);
    const ep = v.c.copy(p.pos).addScaledVector(back, 3);
    for (const sx of [-0.6, 0.6]) { const q = v.d.copy(ep).addScaledVector(v.c.set(1, 0, 0).applyQuaternion(p.q), sx); this.trail.add(q.x, q.y, q.z, back.x * 6, back.y * 6, back.z * 6, p.boosting ? 0.6 : 0.35, p.boosting ? '#9ff6ff' : '#3ef2ff', 1); }
    if (pl.charge > 0) { // energia acumulando no bico
      const k = Arms.chargeK(), nose = v.c.copy(p.pos).addScaledVector(v.d.set(0, 0, 1).applyQuaternion(p.q), 3.5);
      for (let i = 0; i < 1 + Math.floor(k * 3); i++) this.halos.add(nose.x + rand(-0.4, 0.4), nose.y + rand(-0.4, 0.4), nose.z + rand(-0.4, 0.4), 0, 0, 0, 0.08, k >= 1 ? PAL.yellow : PAL.cyan);
      const in1 = new THREE.Vector3().randomDirection().multiplyScalar(4 + 3 * k);
      this.sparks.add(nose.x + in1.x, nose.y + in1.y, nose.z + in1.z, -in1.x * 3, -in1.y * 3, -in1.z * 3, 0.3, '#ffffff', 0.5);
    }
    this.shieldFlash = Math.max(0, (this.shieldFlash || 0) - dt * 2);
    this.shieldMesh.visible = pl.shield > 0 || this.shieldFlash > 0;
    this.shieldMesh.material.opacity = 0.03 + 0.02 * pl.shield + this.shieldFlash * 0.35;
  },

  mouseSteer() {
    if (Input.lastType !== 'mouse' || Input.mouse.x < -900 || Play.overlay) return { x: 0, y: 0 };
    const dx = (Input.mouse.x - VW / 2) / (VH / 2), dy = (Input.mouse.y - VH / 2) / (VH / 2);
    const dz = 0.1, f = (v) => { const a = clamp((Math.abs(v) - dz) / 0.75, 0, 1); return a * a * Math.sign(v); };
    return { x: -f(dx), y: -f(dy) };
  },
  stickCurve(v) { const a = clamp((Math.abs(v) - 0.12) / 0.88, 0, 1); return a * a * Math.sign(v); },
  mouseFiring() { for (const pt of Input.pointers.values()) if (pt.type === 'mouse' && pt.role !== 'ui' && pt.button !== 2) return true; return false; },

  aimAssist(from, fwd, minCos = 0.95) {
    let best = null, bs = -1;
    for (const e of this.enemies) {
      if (e.dead || e.dying) continue;
      const to = this.v.f.copy(e.pos).sub(from), d = to.length();
      if (d > (e.isBoss ? 380 : 320)) continue;
      const c = to.normalize().dot(fwd);
      if (c < minCos) continue;
      const sc = (c - minCos) / (1 - minCos) - d / 900 + (e === this.lockT ? 0.25 : 0);
      if (sc > bs) { bs = sc; best = e; }
    }
    return best;
  },

  fire() {
    const p = this.p, s = G.stats, v = this.v;
    const fwd = v.a.set(0, 0, 1).applyQuaternion(p.q).clone(), up = v.b.set(0, 1, 0).applyQuaternion(p.q).clone(), right = v.c.set(-1, 0, 0).applyQuaternion(p.q).clone();
    const tg = this.aimAssist(p.pos, fwd);
    let aim = fwd;
    if (tg) { const t = tg.pos.distanceTo(p.pos) / 170; aim = tg.pos.clone().addScaledVector(tg.dir, tg.d ? tg.d.speed * t : 0).sub(p.pos).normalize(); }
    this.lockT = tg;
    const n = s.shots, w = weaponDef(), base = w.id === 'blaster';
    if (w.fan) { // leque horizontal; o multitiro acrescenta 2 tiros por nível
      const k = w.fan + (n - 1) * 2;
      for (let i = 0; i < k; i++) {
        const dir = aim.clone().addScaledVector(right, (i / (k - 1) - 0.5) * w.fanAng).normalize();
        this.pbullet(p.pos.clone().addScaledVector(up, -0.2), dir, w.dmg, w.color, null, w);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const o = n === 1 ? 0 : i / (n - 1) - 0.5;
        const dir = aim.clone().addScaledVector(right, o * 0.09 * Math.min(n, 4));
        if (w.jitter) dir.add(new THREE.Vector3().randomDirection().multiplyScalar(w.jitter));
        dir.normalize();
        const from = p.pos.clone().addScaledVector(right, (i % 2 ? 1 : -1) * 1.4).addScaledVector(up, -0.2);
        this.pbullet(from, dir, w.dmg, base ? (n > 1 && i % 2 ? '#ff7ae0' : '#7ff6ff') : w.color, null, w);
      }
    }
    for (let i = 0; i < s.rear; i++) this.pbullet(p.pos.clone(), fwd.clone().negate().addScaledVector(right, (i - (s.rear - 1) / 2) * 0.1).normalize(), 0.7, '#ffb36b');
    Sound.play('shoot');
  },

  fireCharged(k) {
    const p = this.p, fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.q);
    const tg = this.aimAssist(p.pos, fwd);
    const dir = tg ? tg.pos.clone().sub(p.pos).normalize() : fwd;
    this.pbullet(p.pos.clone().addScaledVector(fwd, 3), dir, 3 + 9 * k, k >= 1 ? PAL.yellow : '#bff8ff', 'charge', { spd: 1.25, size: 2.2 + 3 * k, pierce: 99 });
    this.p.fireT = 0.25;
    this.shock(p.pos.clone().addScaledVector(fwd, 4), k >= 1 ? PAL.yellow : PAL.cyan, 6 + 10 * k);
    FX.shake(0.15 + 0.35 * k);
    Sound.play(k >= 1 ? 'laser' : 'missile');
  },
  pbullet(from, dir, mul, color, kind, w) {
    const s = G.stats, sz = (w && w.size) || 1;
    let dmg = s.damage * mul, crit = false;
    if (Math.random() < s.crit) { dmg *= s.critMul; crit = true; }
    this.pb.push({ pos: from.clone(), vel: dir.clone().multiplyScalar(170 * (s.bulletSpeed / 980) * (w ? w.spd : 1)).addScaledVector(this.p.vel, 0.6), life: (w && w.life) || 1.6, dmg, crit, pierce: s.pierce + ((w && w.pierce) || 0), hits: [], color: new THREE.Color(crit ? '#ffe14a' : color), kind: kind || 'shot', dead: false, r: 0.6 * sz, size: sz, homing: (w && w.homing) || 0, wave: (w && w.wave) || 0, wt: 0 });
  },
  missile(tg) {
    const p = this.p, dir = new THREE.Vector3().randomDirection().add(new THREE.Vector3(0, 0, 1).applyQuaternion(p.q)).normalize();
    this.pb.push({ pos: p.pos.clone(), vel: dir.multiplyScalar(60), life: 4, dmg: 3 * G.stats.damage, crit: false, pierce: 0, hits: [], color: new THREE.Color(PAL.orange), kind: 'missile', target: tg, dead: false, r: 0.9 });
    Sound.play('missile');
  },
  nearestEnemy(pos, max, skip) {
    let best = null, bd = max * max;
    for (const e of this.enemies) {
      if (e.dead || e.dying || (skip && skip.includes(e))) continue;
      const d = e.pos.distanceToSquared(pos);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },

  updateBullets(dt) {
    const s = G.stats;
    for (const b of this.pb) {
      if (b.kind === 'missile') {
        if (!b.target || b.target.dead) b.target = this.nearestEnemy(b.pos, 300);
        if (b.target) { const want = b.target.pos.clone().sub(b.pos).normalize().multiplyScalar(110); b.vel.lerp(want, 1 - Math.exp(-3 * dt)); }
        this.trail.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.45, PAL.orange, 2);
      }
      if (b.kind === 'plasma') this.halos.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.2, '#ff5ad1');
      if (b.kind === 'charge') this.halos.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.12, b.size > 4.5 ? PAL.yellow : PAL.cyan);
      if (b.homing) { // agulhas teleguiadas
        if (!b.target || b.target.dead) b.target = this.nearestEnemy(b.pos, 220);
        if (b.target) { const sp = b.vel.length(), want = b.target.pos.clone().sub(b.pos).normalize().multiplyScalar(sp); b.vel.lerp(want, 1 - Math.exp(-b.homing * dt)).setLength(sp); }
      }
      if (b.wave) { // onda: espiral em volta da trajetória
        b.wt += dt;
        const f = this.v.e.copy(b.vel).normalize(), side = this.v.f.set(0, 1, 0).cross(f).normalize(), up2 = f.clone().cross(side);
        b.pos.addScaledVector(side, Math.cos(b.wt * 13) * 18 * dt).addScaledVector(up2, Math.sin(b.wt * 13) * 18 * dt);
      }
      b.pos.addScaledVector(b.vel, dt); b.life -= dt;
      if (b.life <= 0) { if (b.kind === 'plasma') this.plasmaBoom(b); b.dead = true; continue; }
      // bloqueio pelos orbes do Dreadnought
      const boss = G.boss;
      if (boss && boss.nodes && !boss.dying) {
        for (const nd of boss.nodes) {
          if (nd.dead || nd.pos.distanceToSquared(b.pos) > 16) continue;
          b.dead = true; nd.hp -= b.dmg; this.sparks.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.3, boss.color);
          if (nd.hp <= 0) { nd.dead = true; this.scene.remove(nd.mesh); this.explode(nd.pos, boss.color, 0.8); }
          break;
        }
        if (b.dead) continue;
      }
      for (const e of this.enemies) {
        if (e.dead || b.hits.includes(e)) continue;
        if (e.pos.distanceToSquared(b.pos) > (e.r + b.r) ** 2) continue;
        if (b.kind === 'plasma') { this.plasmaBoom(b); b.dead = true; break; }
        b.hits.push(e);
        this.damageEnemy(e, b.dmg, b.crit, b.pos);
        this.sparks.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.25, '#ffffff');
        for (let i = 0; i < 4; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(25); this.sparks.add(b.pos.x, b.pos.y, b.pos.z, v.x, v.y, v.z, 0.3, b.color, 3); }
        Sound.play('hit');
        if (b.kind === 'missile' && hasSyn('frag')) for (let i = 0; i < 6; i++) this.pbullet(b.pos, new THREE.Vector3().randomDirection(), 0.6, PAL.orange, 'shard');
        if (b.crit && hasSyn('critboom')) { for (const o of this.enemies) if (o !== e && !o.dead && o.pos.distanceTo(b.pos) < 22 + o.r) this.damageEnemy(o, b.dmg * 0.8, false); this.shock(b.pos, PAL.yellow, 22); }
        if (s.explosive && b.kind !== 'shard') { for (const o of this.enemies) if (o !== e && !o.dead && o.pos.distanceTo(b.pos) < 6 * s.explosive + o.r) this.damageEnemy(o, b.dmg * 0.5, false); this.flames.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.3, PAL.orange); }
        if ((s.chain && Math.random() < s.chain) || (b.kind === 'drone' && hasSyn('stormdrone'))) { const o = this.nearestEnemy(e.pos, 45, [e]); if (o) { this.lightning([e.pos.clone(), o.pos.clone()], '#9fd8ff', 3); this.damageEnemy(o, b.dmg * 0.6, false); } }
        if (b.pierce > 0) b.pierce--; else { b.dead = true; break; }
      }
      // asteroides bloqueiam
      if (!b.dead) for (const r of this.rocks) if (r.pos.distanceToSquared(b.pos) < r.r * r.r) { b.dead = true; this.sparks.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.2, '#c9c5e8'); break; }
      // minas explodem com tiros
      if (!b.dead) for (const m of this.mines) if (!m.dead && m.mesh.position.distanceToSquared(b.pos) < 9) { b.dead = true; this.mineBoom(m); break; }
    }
    this.pb = this.pb.filter((b) => !b.dead);

    const pl = G.player, p = this.p, slow = G.timewarp > 0 ? 0.3 : 1;
    for (const b of this.eb) {
      b.pos.addScaledVector(b.vel, dt * slow); b.life -= dt;
      if (this.hole) { const to = this.hole.pos.clone().sub(b.pos), d = to.length(); if (d < 15) b.dead = true; else b.vel.addScaledVector(to.normalize(), 900 / Math.max(d, 60) * dt); }
      if (b.life <= 0) { b.dead = true; continue; }
      const d2 = b.pos.distanceToSquared(p.pos);
      if (d2 < (b.r + 1.3) ** 2) { b.dead = true; this.hurtPlayer(); continue; }
      if (!b.grazed && d2 < 25 && !pl.dead) { b.grazed = true; Deck.gain(0.08 * G.stats.energyRate); G.score += 5; this.sparks.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.3, '#ffffff'); }
    }
    this.eb = this.eb.filter((b) => !b.dead);
  },

  // ---------------- cartas no 3D ----------------
  playCard(c) {
    const p = this.p, pl = G.player, v = this.v, fwd = v.a.set(0, 0, 1).applyQuaternion(p.q).clone();
    this.cardBanner = { name: c.name, color: c.color, t: 0 };
    switch (c.id) {
      case 'emp': this.cardEmp(1); break;
      case 'missiles': for (let i = 0; i < 7; i++) { const tg = this.nearestEnemy(p.pos, 400) ; this.missile(tg); } break;
      case 'plasma': this.pb.push({ pos: p.pos.clone().addScaledVector(fwd, 4), vel: fwd.clone().multiplyScalar(75).addScaledVector(p.vel, 0.8), life: 1.8, dmg: 0, crit: false, pierce: 0, hits: [], color: new THREE.Color('#ff5ad1'), kind: 'plasma', dead: false, r: 2.4 }); break;
      case 'shield': if (pl.shield >= 1) pl.inv = Math.max(pl.inv, 2); pl.shield = 1; this.shieldFlash = 1; break;
      case 'overclock': pl.overclock = 5; break;
      case 'nova': { const ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < 40; i++) { const y = 1 - (i / 39) * 2, r = Math.sqrt(1 - y * y), a = i * ga; this.pbullet(p.pos, new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), 1.2, '#ffd23e'); } break; }
      case 'repair': pl.hp = Math.min(G.stats.maxHp, pl.hp + 1); Sound.play('heal'); break;
      case 'chain': {
        const used = [], pts = [p.pos.clone()]; let cur = p.pos;
        for (let i = 0; i < 8; i++) { const n = this.nearestEnemy(cur, 220, used); if (!n) break; used.push(n); pts.push(n.pos.clone()); this.damageEnemy(n, 4 * G.stats.damage, false, n.pos); cur = n.pos; }
        if (pts.length > 1) this.lightning(pts, '#9fd8ff', 4);
        Sound.play('laser'); break;
      }
      case 'orbital': {
        let best = null; for (const e of this.enemies) if (!e.dead && !e.dying && e.pos.distanceTo(p.pos) < 450 && (!best || e.hp > best.hp)) best = e;
        if (!best) { Deck.gain(c.cost); break; }
        this.spawnStrike(best.pos.clone(), 14, 0.55, false, 30 * G.stats.damage, best); break;
      }
      case 'laser': pl.laserT = hasSyn('laserx') ? 4 : 2.5; Sound.play('laser'); break;
      case 'blades': pl.blades = 6; break;
      case 'timewarp': G.timewarp = 4; FX.flash('#7fe9ff', 0.25); break;
      case 'turret': {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0x4f8bff, emissive: 0x10204a }));
        m.position.copy(p.pos).addScaledVector(fwd, 8); this.scene.add(m);
        this.turrets.push({ mesh: m, t: 8, fireT: 0 }); break;
      }
      case 'singularity': {
        const pos = p.pos.clone().addScaledVector(fwd, 55);
        const g = new THREE.Group(); g.position.copy(pos);
        g.add(new THREE.Mesh(new THREE.SphereGeometry(4, 20, 12), new THREE.MeshBasicMaterial({ color: 0x000000 })));
        const disk = new THREE.Mesh(new THREE.RingGeometry(4, 22, 48), new THREE.MeshBasicMaterial({ map: diskTexture(), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        g.add(disk); this.scene.add(g);
        this.vortices.push({ pos, g, disk, t: 4, tick: 0 }); Sound.play('charge'); break;
      }
    }
  },

  cardEmp(power) {
    const p = this.p, R = 50 * power;
    for (const b of this.eb) if (b.pos.distanceTo(p.pos) < R) { b.dead = true; this.sparks.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.3, PAL.purple); }
    for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(p.pos) < R + e.r) this.damageEnemy(e, 4 * G.stats.damage * power, true, e.pos);
    const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: PAL.purple, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true }));
    sph.position.copy(p.pos); this.scene.add(sph);
    this.addFx(0.6, (k) => { sph.scale.setScalar(R * easeOutCubic(k)); sph.material.opacity = 1 - k; sph.position.copy(this.p.pos); }, () => this.scene.remove(sph));
    FX.flash(PAL.purple, 0.3); FX.shake(0.4); Sound.play('bomb');
  },

  plasmaBoom(b) {
    if (b.exploded) return; b.exploded = true;
    const R = 30;
    this.explode(b.pos, '#ff5ad1', 2.6);
    for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(b.pos) < R + e.r) this.damageEnemy(e, 9 * G.stats.damage, true, e.pos);
    for (const eb of this.eb) if (eb.pos.distanceTo(b.pos) < R) eb.dead = true;
    Sound.play('bomb');
  },

  mineBoom(m) {
    m.dead = true; this.scene.remove(m.mesh);
    const pos = m.mesh.position;
    this.explode(pos, PAL.red, 1.6);
    if (pos.distanceTo(this.p.pos) < 13) this.hurtPlayer();
    for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(pos) < 16 + e.r) this.damageEnemy(e, 8, false, e.pos);
    Sound.play('bomb');
  },

  updatePowers(dt) {
    const p = this.p, pl = G.player, s = G.stats, v = this.v;
    if (G.timewarp > 0) G.timewarp -= dt;
    // laser
    if (pl.laserT > 0 && !pl.dead) {
      pl.laserT -= dt; pl.laserTick = (pl.laserTick || 0) - dt;
      const fwd = v.a.set(0, 0, 1).applyQuaternion(p.q).clone();
      if (!this.laserMesh) {
        this.laserMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4545, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.scene.add(this.laserMesh);
      }
      this.laserMesh.visible = true;
      const sup = hasSyn('laserx');
      this.placeBeam(this.laserMesh, p.pos.clone().addScaledVector(fwd, 3), p.pos.clone().addScaledVector(fwd, 330), (sup ? 2.2 : 1.2) + Math.sin(this.t * 40) * 0.2);
      for (const b of this.eb) { const rel = b.pos.clone().sub(p.pos), al = rel.dot(fwd); if (al > 0 && rel.addScaledVector(fwd, -al).length() < 3) b.dead = true; }
      if (pl.laserTick <= 0) {
        pl.laserTick = 0.08;
        for (const e of this.enemies) { if (e.dead) continue; const rel = e.pos.clone().sub(p.pos), al = rel.dot(fwd); if (al > 0 && al < 330 && rel.addScaledVector(fwd, -al).length() < (sup ? 4 : 2) + e.r) this.damageEnemy(e, (sup ? 2.4 : 1.2) * s.damage, false); }
      }
    } else if (this.laserMesh) this.laserMesh.visible = false;
    // lâminas
    if (!this.bladeMeshes) {
      this.bladeMeshes = [];
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(1.4), new THREE.MeshBasicMaterial({ color: 0xffb0b0 })); m.visible = false; this.scene.add(m); this.bladeMeshes.push(m); }
    }
    const bladesOn = pl.blades > 0 && !pl.dead;
    if (bladesOn) {
      pl.blades -= dt; pl.bladeA = (pl.bladeA || 0) + dt * 6;
      const up = v.b.set(0, 1, 0).applyQuaternion(p.q).clone(), right = v.c.set(-1, 0, 0).applyQuaternion(p.q).clone();
      this.bladeMeshes.forEach((m, i) => {
        const a = pl.bladeA + (i / 3) * TAU;
        m.position.copy(p.pos).addScaledVector(right, Math.cos(a) * 8).addScaledVector(up, Math.sin(a) * 8);
        m.rotation.x += dt * 12; m.rotation.y += dt * 9;
        this.halos.add(m.position.x, m.position.y, m.position.z, 0, 0, 0, 0.12, '#ff6b6b');
        for (const b of this.eb) if (b.pos.distanceToSquared(m.position) < 9) b.dead = true;
        for (const e of this.enemies) { if (e.dead || (e.bladeCd || 0) > G.time || e.pos.distanceTo(m.position) > e.r + 2) continue; e.bladeCd = G.time + 0.2; this.damageEnemy(e, 2.2 * s.damage, false, e.pos); }
      });
    }
    for (const m of this.bladeMeshes) m.visible = bladesOn;
    // torretas
    for (const t of this.turrets) {
      t.t -= dt; t.fireT -= dt; t.mesh.rotation.y += dt * 2;
      const tg = this.nearestEnemy(t.mesh.position, 200);
      if (tg && t.fireT <= 0) { t.fireT = 0.2; this.pbullet(t.mesh.position, tg.pos.clone().sub(t.mesh.position).normalize(), 0.7, '#9fc2ff'); }
      if (t.t <= 0) this.scene.remove(t.mesh);
    }
    this.turrets = this.turrets.filter((t) => t.t > 0);
    // singularidades
    for (const vx of this.vortices) {
      vx.t -= dt; vx.tick -= dt; vx.disk.rotation.z += dt * 3; vx.g.quaternion.copy(this.camera.quaternion);
      for (const e of this.enemies) { if (e.dead || e.isBoss) continue; const to = vx.pos.clone().sub(e.pos), d = to.length(); if (d < 90) e.pos.addScaledVector(to.normalize(), 40 * dt); }
      for (const b of this.eb) { const to = vx.pos.clone().sub(b.pos), d = to.length(); if (d < 6) b.dead = true; else if (d < 90) b.vel.addScaledVector(to.normalize(), 200 * dt); }
      if (vx.tick <= 0) { vx.tick = 0.15; for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(vx.pos) < 16 + e.r) this.damageEnemy(e, 1.6 * s.damage, false, e.pos); }
      if (vx.t <= 0) { this.scene.remove(vx.g); this.explode(vx.pos, '#c97bff', 2); Sound.play('bigboom'); }
    }
    this.vortices = this.vortices.filter((vx) => vx.t > 0);
  },

  // ---------------- perigos dos mapas ----------------
  updateHazards(dt) {
    const m = G.map, p = this.p;
    // asteroides: giram e machucam ao bater
    for (const r of this.rocks) {
      r.rot.x += r.spin.x * dt; r.rot.y += r.spin.y * dt;
      const d2 = r.pos.distanceToSquared(p.pos);
      if (d2 < (r.r + 1.6) ** 2) { this.hurtPlayer(); const push = p.pos.clone().sub(r.pos).normalize(); p.pos.copy(r.pos).addScaledVector(push, r.r + 2); }
    }
    // minas piscam e explodem por proximidade
    for (const mi of this.mines) {
      if (mi.dead) continue;
      mi.t += dt; mi.mesh.rotation.y += dt;
      const d = mi.mesh.position.distanceTo(p.pos);
      if (!mi.armed && d < 14) { mi.armed = 0.7; Sound.play('warning'); }
      if (mi.armed) { mi.armed -= dt; if (mi.armed <= 0) this.mineBoom(mi); }
      mi.mesh.material.emissive.setRGB(Math.sin(mi.t * (mi.armed ? 30 : 4)) > 0 ? 0.9 : 0.15, 0, 0);
    }
    if (this.hole) this.hole.disk.rotation.z += dt * 0.6;
    if (!m.hazard || !(G.phase === 'wave' || G.phase === 'boss') || G.player.dead) return;
    this.hazT -= dt;
    if (this.hazT > 0) return;
    if (m.hazard === 'storm') {
      this.hazT = rand(2.2, 3.4);
      this.spawnStrike(p.pos.clone().addScaledVector(p.vel, 1.3).add(new THREE.Vector3().randomDirection().multiplyScalar(rand(0, 10))), 10, 1.3, true);
      FX.flash('#c8f0ff', 0.12);
    } else if (m.hazard === 'flares') {
      // erupção solar: uma chuva de bolas de fogo vindas do sol
      this.hazT = rand(8, 11);
      Director.banner('! ERUPÇÃO SOLAR !', 'desvie das bolas de fogo', PAL.orange, 1.6);
      Sound.play('warning');
      const sun = this.sunDir.clone(), side = new THREE.Vector3().crossVectors(sun, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, sun);
      setTimeout(() => {
        if (!G.mode3d) return;
        for (let i = 0; i < 34; i++) {
          const from = p.pos.clone().addScaledVector(sun, 160).addScaledVector(side, rand(-70, 70)).addScaledVector(up, rand(-50, 50));
          this.ebullet(from, sun.clone().negate().add(new THREE.Vector3().randomDirection().multiplyScalar(0.08)).normalize(), rand(28, 40), PAL.orange, 1.6);
        }
        Sound.play('laser');
      }, 1200);
    } else this.hazT = 5;
  },

  // ---------------- atualização ----------------
  update(dt) {
    if (this.status !== 'run') {
      Background.update(dt);
      if (this.status === 'fail' && (Input.clicks.length || Input.pressed.size) ) { SAVE.settings.mode3d = false; persist(); Trans.go(() => Game.set('menu')); }
      return;
    }
    this.t += dt;
    if (this.mapOpen) { this.updateMap(dt); this.render(0); return; }
    // toques / cliques: pausa, cartas, turbo e joystick virtual
    this.boostTouch = false;
    for (const pt of Input.downs) {
      const pr = Play.pauseRect();
      if (!Play.overlay && UI.inside(pt.x, pt.y, pr.x, pr.y, pr.w, pr.h)) { pt.role = 'ui'; Play.pause(); Sound.play('click'); continue; }
      if (Play.overlay) continue;
      if (G.intro) { pt.role = 'ui'; if (G.intro.t > 0.6) G.intro.skip = true; continue; }
      if (dist2(pt.x, pt.y, 92, VH - 150) < 70 * 70) { pt.role = 'ui'; this.openMap(); return; }
      let used = false;
      for (let i = 0; i < Deck.size(); i++) { const r = Play.cardRect(i); if (UI.inside(pt.x, pt.y, r.x, r.y - 10, r.w, r.h + 10)) { pt.role = 'ui'; Deck.play(i); used = true; break; } }
      if (used) continue;
      if (Arms.claim(pt)) continue;
      const bp = this.boostPos();
      if (pt.type !== 'mouse' && dist2(pt.x, pt.y, bp.x, bp.y) < (bp.r + 12) ** 2) { pt.role = 'boost'; continue; }
      if (pt.type !== 'mouse' && !this.joy) { pt.role = 'joy'; this.joy = { id: pt.id, x0: pt.x, y0: pt.y, dx: 0, dy: 0 }; }
    }
    for (const pt of Input.pointers.values()) if (pt.role === 'boost') this.boostTouch = true;
    if (this.joy) {
      const pt = Input.pointers.get(this.joy.id);
      if (!pt) this.joy = null;
      else { this.joy.dx = clamp((pt.x - this.joy.x0) / 80, -1, 1); this.joy.dy = clamp((pt.y - this.joy.y0) / 80, -1, 1); }
    }
    if (!Play.overlay && Input.hit('Escape', 'KeyP', 'Enter')) { Play.pause(); return; }
    if (Play.overlay === 'pause' && Input.hit('Escape', 'KeyP')) { Play.resume(); return; }
    if (Play.overlay) { this.render(0); return; }
    if (G.intro && G.intro.t > 0.6 && Input.hit('Space', 'Enter', 'KeyX')) G.intro.skip = true;
    if (!G.intro && Input.hit('KeyM', 'Tab')) { this.openMap(); return; }
    const keys = [['Digit1', 'KeyJ'], ['Digit2', 'KeyK'], ['Digit3', 'KeyL'], ['Digit4', 'Semicolon']];
    for (let i = 0; i < Deck.size(); i++) if (Input.hit(...keys[i])) Deck.play(i);

    let sdt = dt;
    if (G.phase === 'dying') sdt *= 0.4;
    if (!G.player.dead) G.time += sdt;
    if (!G.intro) {
      this.updatePlayer(sdt);
      for (const e of this.enemies) { if (e.dead) continue; if (e.isBoss) this.updateBoss(e, sdt); else this.updateEnemy(e, sdt); }
      this.updateBullets(sdt);
      this.updatePowers(sdt);
      this.updateStrikes(sdt);
      this.updateHazards(sdt);
      this.updateScrap(sdt);
      if (G.phase === 'wave' || G.phase === 'boss') Deck.update(sdt);
    }
    this.direct(sdt);
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (G.comboT > 0) { G.comboT -= sdt; if (G.comboT <= 0) G.combo = 0; }
    if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.dur) G.banner = null; }
    if (this.cardBanner) { this.cardBanner.t += dt; if (this.cardBanner.t > 1.2) this.cardBanner = null; }
    FX.update(dt);
    this.render(sdt);
  },

  updateScrap(dt) {
    const p = this.p, R = 22 * (G.stats.magnet / 120);
    for (const s of this.scrap) {
      s.t += dt;
      const to = p.pos.clone().sub(s.pos), d = to.length();
      if (s.t > 0.5 && (d < R || s.magnet)) s.vel.lerp(to.normalize().multiplyScalar(90 + p.speed), 1 - Math.exp(-6 * dt));
      else s.vel.multiplyScalar(Math.exp(-2 * dt));
      s.pos.addScaledVector(s.vel, dt);
      if (d < 3) {
        s.dead = true;
        if (s.heal) { G.player.hp = Math.min(G.stats.maxHp, G.player.hp + 1); Sound.play('heal'); }
        else { G.scrap += s.value * G.stats.scrapMul * (1 + G.map.scrapBonus + G.scrapExtra); Sound.play('pickup'); }
      }
      if (s.t > 25) s.dead = true;
    }
    this.scrap = this.scrap.filter((s) => !s.dead);
  },

  // ---------------- renderização ----------------
  render(dt) {
    const R = this.renderer, cv = R.domElement, w = window.innerWidth, h = window.innerHeight;
    if (cv.width !== Math.round(w * R.getPixelRatio()) || cv.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    this.camera.aspect = w / h;
    const p = this.p, v = this.v, cam = this.camera;
    // câmera atrás e acima da nave, com atraso suave
    const fwd = v.a.set(0, 0, 1).applyQuaternion(p.q), up = v.b.set(0, 1, 0).applyQuaternion(p.q);
    const want = v.c.copy(p.pos).addScaledVector(fwd, -13).addScaledVector(up, 4.6);
    if (dt > 0) this.camPos.lerp(want, 1 - Math.exp(-10 * dt));
    cam.position.copy(this.camPos);
    cam.up.copy(up);
    cam.lookAt(v.d.copy(p.pos).addScaledVector(fwd, 20).addScaledVector(up, 1.5));
    const o = FX.offset();
    cam.rotateX(o.y * 0.002); cam.rotateY(o.x * 0.002);
    const fovT = 70 + (p.boosting ? 12 : 0) + this.warpK * 35;
    this.fov = damp(this.fov, fovT, 4, dt || 0.016);
    cam.fov = this.fov; cam.updateProjectionMatrix();
    this.far.position.copy(cam.position);

    // instâncias
    const O = v.o;
    let i = 0;
    for (const b of this.pb) {
      if (i >= 600) break;
      O.position.copy(b.pos); O.lookAt(v.d.copy(b.pos).add(b.vel)); O.scale.setScalar(b.kind === 'plasma' ? 6 : b.kind === 'missile' ? 1.6 : b.size || 1);
      O.updateMatrix(); this.pbMesh.setMatrixAt(i, O.matrix); this.pbMesh.setColorAt(i, b.color); i++;
      if ((i & 1) === 0) this.halos.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.05, b.color);
    }
    this.pbMesh.count = i; this.pbMesh.instanceMatrix.needsUpdate = true; if (this.pbMesh.instanceColor) this.pbMesh.instanceColor.needsUpdate = true;
    i = 0;
    for (const b of this.eb) {
      if (i >= 700) break;
      O.position.copy(b.pos); O.rotation.set(0, 0, 0); O.scale.setScalar(b.r / 0.75);
      O.updateMatrix(); this.ebMesh.setMatrixAt(i, O.matrix); this.ebMesh.setColorAt(i, b.color); i++;
      this.halos.add(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.04, b.color);
    }
    this.ebMesh.count = i; this.ebMesh.instanceMatrix.needsUpdate = true; if (this.ebMesh.instanceColor) this.ebMesh.instanceColor.needsUpdate = true;
    i = 0;
    const gold = v.col.set(PAL.gold), green = new THREE.Color(PAL.green);
    for (const s of this.scrap) {
      if (i >= 300) break;
      O.position.copy(s.pos); O.rotation.set(0, this.t * 3 + i, 0); O.scale.setScalar(s.heal ? 1.6 : 1);
      O.updateMatrix(); this.scMesh.setMatrixAt(i, O.matrix); this.scMesh.setColorAt(i, s.heal ? green : gold); i++;
    }
    this.scMesh.count = i; this.scMesh.instanceMatrix.needsUpdate = true; if (this.scMesh.instanceColor) this.scMesh.instanceColor.needsUpdate = true;
    // destroços em voxels
    i = 0;
    for (const d of this.debrisL) {
      d.life -= dt; d.vel.multiplyScalar(Math.exp(-0.8 * dt)); d.pos.addScaledVector(d.vel, dt); d.rot.x += d.spin * dt; d.rot.y += d.spin * dt * 0.7;
      if (d.life <= 0 || i >= 500) continue;
      O.position.copy(d.pos); O.rotation.copy(d.rot); O.scale.setScalar(d.s * Math.min(1, d.life * 2));
      O.updateMatrix(); this.debris.setMatrixAt(i, O.matrix); this.debris.setColorAt(i, d.col); i++;
    }
    this.debrisL = this.debrisL.filter((d) => d.life > 0);
    this.debris.count = i; this.debris.instanceMatrix.needsUpdate = true; if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
    // asteroides
    this.rocks.forEach((r, k) => { O.position.copy(r.pos); O.rotation.copy(r.rot); O.scale.set(r.r * r.sx, r.r, r.r / r.sx); O.updateMatrix(); this.rockMesh.setMatrixAt(k, O.matrix); });
    this.rockMesh.instanceMatrix.needsUpdate = true;
    // brilho de acerto nos inimigos
    for (const e of this.enemies) {
      if (!e.mesh.userData.mat) e.mesh.userData.mat = e.mesh.material;
      e.mesh.material = e.flash > 0 ? this.flashMat : e.mesh.userData.mat;
    }
    // poeira: rastros proporcionais à velocidade
    const dp = this.dustPts, pos = this.dustPos, rel = v.d.copy(p.vel).multiplyScalar(0.05 + this.warpK * 0.5);
    for (let k = 0; k < dp.length; k += 3) {
      for (let a = 0; a < 3; a++) {
        const c = a === 0 ? p.pos.x : a === 1 ? p.pos.y : p.pos.z;
        let x = dp[k + a];
        while (x - c > 90) x -= 180;
        while (x - c < -90) x += 180;
        dp[k + a] = x;
      }
      const j = (k / 3) * 6;
      pos[j] = dp[k]; pos[j + 1] = dp[k + 1]; pos[j + 2] = dp[k + 2];
      pos[j + 3] = dp[k] - rel.x; pos[j + 4] = dp[k + 1] - rel.y; pos[j + 5] = dp[k + 2] - rel.z;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
    // efeitos temporários
    for (const f of this.fxo) { f.t += dt || 0; if (f.upd) f.upd(Math.min(1, f.t / f.dur)); if (f.t >= f.dur) f.kill(); }
    this.fxo = this.fxo.filter((f) => !f.done);
    this.sparks.update(dt); this.flames.update(dt); this.halos.update(dt); this.trail.update(dt);
    R.render(this.scene, cam);
  },

  toScreen(pos) {
    const v = this.v.c.copy(pos).project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x + 1) / 2 * VW, y: (1 - v.y) / 2 * VH };
  },

  boostPos() { return { x: VW - 92, y: VH - 260, r: 46 }; },

  // ---------------- HUD ----------------
  draw(ctx) {
    ctx.clearRect(0, 0, VW, VH);
    if (this.status !== 'run') {
      Background.draw(ctx);
      txt(ctx, this.status === 'fail' ? 'Seu navegador não conseguiu iniciar o 3D (WebGL).' : 'Carregando o modo 3D...', VW / 2, VH / 2, { size: 26, weight: 'bold', glow: 14, glowColor: PAL.cyan });
      if (this.status === 'fail') txt(ctx, 'Toque ou pressione uma tecla para voltar ao 2D', VW / 2, VH / 2 + 44, { size: 16, color: '#b9b4dd' });
      return;
    }
    if (G.intro) { Play.drawBossIntro(ctx); return; }
    if (this.mapOpen) { this.drawMap(ctx); return; }
    this.drawWorldHUD(ctx);
    FX.drawAbove(ctx);
    if (G.player.hp === 1 && !G.player.dead) { ctx.globalAlpha = 0.25 + 0.15 * Math.sin(performance.now() / 150); ctx.drawImage(lowHpOverlay(), 0, 0, VW, VH); ctx.globalAlpha = 1; }
    FX.drawFlash(ctx);
    Play.hintT = 99;
    Play.drawHUD(ctx);
    if (!Play.overlay) Arms.draw(ctx);
    this.drawRadar(ctx);
    Play.drawBanner(ctx);
    if (this.cardBanner) { const k = this.cardBanner.t / 1.2; txt(ctx, this.cardBanner.name.toUpperCase(), VW / 2, VH * 0.62 - k * 30, { size: 24, weight: 'bold', color: this.cardBanner.color, alpha: 1 - k, stroke: 4 }); }
    if (this.boundWarn) txt(ctx, 'FORA DA ZONA DE COMBATE — RETORNANDO', VW / 2, 120, { size: 18, weight: 'bold', color: PAL.orange, stroke: 4, alpha: 0.6 + 0.4 * Math.sin(this.t * 8) });
    if (G.wave <= 1 && G.sector === 1 && G.phaseT < 7 && G.phase !== 'perk') {
      const msg = Input.lastType === 'touch' ? 'Arraste para pilotar · TURBO · segure CARGA: tiro carregado · radar: mapa' : 'Mouse/WASD: pilotar · Shift: turbo · 1-3: cartas · segure C ou botão direito: tiro carregado · M: mapa';
      txt(ctx, msg, VW / 2, VH * 0.3, { size: 17, weight: 'bold', stroke: 4, alpha: Math.min(1, 7 - G.phaseT) });
    }
    if (Play.overlay === 'perk') Play.drawPerks(ctx);
    else if (Play.overlay === 'route') GalaxyUI.draw(ctx);
    else if (Play.overlay === 'stop') Stops.draw(ctx);
    else if (Play.overlay === 'pause') Play.drawPause(ctx);
  },

  drawWorldHUD(ctx) {
    const p = this.p, v = this.v, t = this.t;
    // mira: ponto 60 unidades à frente da nave
    const fwd = v.a.set(0, 0, 1).applyQuaternion(p.q);
    const aim = this.toScreen(v.b.copy(p.pos).addScaledVector(fwd, 60));
    if (aim) {
      ctx.strokeStyle = rgba(PAL.cyan, 0.85); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(aim.x, aim.y, 14, 0, TAU); ctx.stroke();
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(aim.x + Math.cos(a) * 18, aim.y + Math.sin(a) * 18); ctx.lineTo(aim.x + Math.cos(a) * 26, aim.y + Math.sin(a) * 26); ctx.stroke(); }
    }
    // alvos na tela e setas para os de fora
    for (const e of this.enemies) {
      if (e.dead) continue;
      const col = e.isBoss ? e.color : e.d.color;
      const s = this.toScreen(e.pos);
      const onScreen = s && s.x > 20 && s.x < VW - 20 && s.y > 20 && s.y < VH - 20;
      if (onScreen) {
        const d = e.pos.distanceTo(p.pos), sz = clamp((e.r * 900) / Math.max(d, 1) / 2, 12, e.isBoss ? 140 : 60);
        const locked = this.lockT === e;
        ctx.strokeStyle = locked ? '#ffffff' : rgba(col, 0.8); ctx.lineWidth = locked ? 2.5 : 1.5;
        const c = sz * 0.35;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.beginPath(); ctx.moveTo(s.x + sx * sz, s.y + sy * (sz - c)); ctx.lineTo(s.x + sx * sz, s.y + sy * sz); ctx.lineTo(s.x + sx * (sz - c), s.y + sy * sz); ctx.stroke();
        }
        if (!e.isBoss && e.hp < e.maxHp) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s.x - sz, s.y + sz + 4, sz * 2, 4); ctx.fillStyle = col; ctx.fillRect(s.x - sz, s.y + sz + 4, sz * 2 * (e.hp / e.maxHp), 4); }
        if (locked) txt(ctx, Math.round(d) + 'm', s.x + sz + 6, s.y - sz, { size: 11, align: 'left', color: '#fff', stroke: 3 });
      } else {
        const lv = v.c.copy(e.pos).applyMatrix4(this.camera.matrixWorldInverse);
        let ax = lv.x, ay = -lv.y;
        if (Math.abs(ax) + Math.abs(ay) < 0.001) ay = 1;
        const a = Math.atan2(ay, ax), rx = VW / 2 - 60, ry = VH / 2 - 60;
        const x = VW / 2 + Math.cos(a) * rx, y = VH / 2 + Math.sin(a) * ry;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = rgba(col, e.isBoss ? 1 : 0.8);
        const sz = e.isBoss ? 18 : 11;
        ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.7, -sz * 0.7); ctx.lineTo(-sz * 0.3, 0); ctx.lineTo(-sz * 0.7, sz * 0.7); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // mouse: retícula de pilotagem
    if (Input.lastType === 'mouse' && Input.mouse.x > -900 && !Play.overlay) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(VW / 2, VH / 2, VH * 0.04, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(Input.mouse.x, Input.mouse.y, 7, 0, TAU); ctx.stroke();
    }
    // joystick virtual
    if (this.joy) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.joy.x0, this.joy.y0, 80, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(62,242,255,0.45)';
      ctx.beginPath(); ctx.arc(this.joy.x0 + this.joy.dx * 80, this.joy.y0 + this.joy.dy * 80, 30, 0, TAU); ctx.fill();
    }
    if (Input.lastType === 'touch') {
      const b = this.boostPos(), on = this.boostTouch;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fillStyle = on ? 'rgba(62,242,255,0.35)' : 'rgba(12,9,34,0.5)'; ctx.fill();
      ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * p.boost); ctx.stroke();
      txt(ctx, 'TURBO', b.x, b.y + 1, { size: 13, weight: 'bold' });
    }
    if (this.warpK > 0) { ctx.fillStyle = `rgba(200,230,255,${this.warpK * 0.15})`; ctx.fillRect(0, 0, VW, VH); }
    if (G.timewarp > 0) { ctx.fillStyle = `rgba(80,200,255,${Math.min(0.12, G.timewarp * 0.05)})`; ctx.fillRect(0, 0, VW, VH); }
  },

  drawRadar(ctx) {
    const p = this.p, v = this.v, cx = 92, cy = VH - 150, R = 62, range = 260;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = 'rgba(8,6,24,0.6)'; ctx.fill();
    ctx.strokeStyle = rgba(PAL.cyan, 0.5); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R / 2, 0, TAU); ctx.strokeStyle = rgba(PAL.cyan, 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    const fwd = v.a.set(0, 0, 1).applyQuaternion(p.q).clone(), right = v.b.set(-1, 0, 0).applyQuaternion(p.q).clone(), up = v.c.set(0, 1, 0).applyQuaternion(p.q).clone();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const rel = e.pos.clone().sub(p.pos);
      let x = rel.dot(right), z = rel.dot(fwd);
      const y = rel.dot(up), d = Math.hypot(x, z), k = Math.min(1, d / range) * R / Math.max(d, 0.001);
      x *= k; z *= k;
      ctx.fillStyle = e.isBoss ? e.color : e.d.color;
      ctx.globalAlpha = y >= 0 ? 1 : 0.5;
      ctx.beginPath(); ctx.arc(cx + x, cy - z, e.isBoss ? 5 : 3, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4, cy + 4); ctx.lineTo(cx - 4, cy + 4); ctx.closePath(); ctx.fill();
    // turbo
    roundRect(ctx, cx - R, cy + R + 10, R * 2, 6, 3); ctx.fillStyle = 'rgba(20,10,40,0.7)'; ctx.fill();
    roundRect(ctx, cx - R, cy + R + 10, R * 2 * p.boost, 6, 3); ctx.fillStyle = p.boosting ? '#ffffff' : PAL.cyan; ctx.fill();
    txt(ctx, 'TURBO', cx, cy + R + 26, { size: 10, color: '#a8a4cc', weight: 'bold' });
    txt(ctx, Input.lastType === 'touch' ? 'TOQUE: MAPA' : 'MAPA [M]', cx, cy - R - 10, { size: 10, color: '#a8a4cc', weight: 'bold' });
  },

  // ---------------- mapa tático 3D do setor ----------------
  openMap() {
    if (Play.overlay || G.intro || G.phase === 'dying' || G.phase === 'warp' || G.player.dead) return;
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.p.q);
    this.mapOpen = true; this.joy = null;
    this.mv = { yaw: Math.atan2(-f.x, f.z), pitch: 0.75, zoom: 1, center: 'ship', drag: new Map(), pinch: 0, t: 0 };
    Sound.play('select'); Sound.setDuck(0.5);
  },
  closeMap() { this.mapOpen = false; this.mv = null; Sound.play('click'); Sound.setDuck(1); },
  mapButtons() {
    return {
      close: { x: VW - 190, y: 22, w: 170, h: 44, label: 'FECHAR  [M]' },
      plus: { x: VW - 74, y: VH / 2 - 60, w: 52, h: 52, label: '+' },
      minus: { x: VW - 74, y: VH / 2 + 8, w: 52, h: 52, label: '−' },
      center: { x: VW - 190, y: 76, w: 170, h: 40, label: 'CENTRO: NAVE' },
    };
  },
  updateMap(dt) {
    const mv = this.mv; mv.t += dt;
    if (Input.hit('KeyM', 'Tab', 'Escape', 'KeyP')) { this.closeMap(); return; }
    // giro por arrasto (mouse ou dedo), zoom pela roda, pinça ou teclas
    const B = this.mapButtons();
    for (const pt of Input.downs) for (const b of Object.values(B)) if (UI.inside(pt.x, pt.y, b.x, b.y, b.w, b.h)) pt.role = 'ui';
    const act = [...Input.pointers.values()].filter((pt) => pt.role !== 'ui');
    for (const pt of act) {
      const last = mv.drag.get(pt.id);
      if (last && act.length === 1) { mv.yaw -= (pt.x - last.x) * 0.006; mv.pitch = clamp(mv.pitch + (pt.y - last.y) * 0.005, -0.2, 1.45); }
      mv.drag.set(pt.id, { x: pt.x, y: pt.y });
    }
    for (const id of [...mv.drag.keys()]) if (!Input.pointers.has(id)) mv.drag.delete(id);
    if (act.length === 2) {
      const d = Math.hypot(act[0].x - act[1].x, act[0].y - act[1].y);
      if (mv.pinch) mv.zoom *= d / mv.pinch;
      mv.pinch = d;
    } else mv.pinch = 0;
    if (Input.wheel) mv.zoom *= Math.exp(-Input.wheel * 0.0012);
    if (Input.down('Equal', 'NumpadAdd')) mv.zoom *= 1 + dt * 1.5;
    if (Input.down('Minus', 'NumpadSubtract')) mv.zoom /= 1 + dt * 1.5;
    if (Input.down('KeyA', 'ArrowLeft')) mv.yaw += dt * 1.6;
    if (Input.down('KeyD', 'ArrowRight')) mv.yaw -= dt * 1.6;
    if (Input.down('KeyW', 'ArrowUp')) mv.pitch = clamp(mv.pitch + dt * 1.2, -0.2, 1.45);
    if (Input.down('KeyS', 'ArrowDown')) mv.pitch = clamp(mv.pitch - dt * 1.2, -0.2, 1.45);
    for (const c of Input.clicks) {
      if (Math.hypot(c.x - c.sx, c.y - c.sy) > 14) continue; // foi um arrasto
      if (UI.inside(c.x, c.y, B.close.x, B.close.y, B.close.w, B.close.h)) { this.closeMap(); return; }
      if (UI.inside(c.x, c.y, B.plus.x, B.plus.y, B.plus.w, B.plus.h)) mv.zoom *= 1.4;
      if (UI.inside(c.x, c.y, B.minus.x, B.minus.y, B.minus.w, B.minus.h)) mv.zoom /= 1.4;
      if (UI.inside(c.x, c.y, B.center.x, B.center.y, B.center.w, B.center.h)) { mv.center = mv.center === 'ship' ? 'zone' : 'ship'; Sound.play('select'); }
    }
    if (Input.hit('KeyC')) mv.center = mv.center === 'ship' ? 'zone' : 'ship';
    mv.zoom = clamp(mv.zoom, 0.35, 5);
  },
  // projeção do mapa: x da tela = direita do jogador (o mundo usa +X para a esquerda)
  mapProj() {
    const mv = this.mv, cy0 = Math.cos(mv.yaw), sy0 = Math.sin(mv.yaw), cp = Math.cos(mv.pitch), sp = Math.sin(mv.pitch);
    const c = mv.center === 'ship' ? this.p.pos : new THREE.Vector3();
    const scale = (VH * 0.42) / (mv.center === 'ship' ? 320 : 640) * mv.zoom, cx = VW / 2, cyS = VH / 2 + 20;
    return (x, y, z) => {
      const X = -(x - c.x), Y = y - c.y, Z = z - c.z;
      const u = X * cy0 - Z * sy0, w = X * sy0 + Z * cy0;
      const up = Y * cp + w * sp, depth = w * cp - Y * sp;
      const f = 1 / (1 + clamp(depth * scale / 1400, -0.5, 2));
      return { x: cx + u * scale * f, y: cyS - up * scale * f, f, depth, gy: c.y };
    };
  },
  drawMap(ctx) {
    const mv = this.mv, P = this.mapProj(), p = this.p, t = mv.t;
    const cen = mv.center === 'ship' ? p.pos : new THREE.Vector3();
    ctx.fillStyle = 'rgba(3,6,18,0.9)'; ctx.fillRect(0, 0, VW, VH);
    // linhas de varredura holográficas
    ctx.fillStyle = 'rgba(62,242,255,0.025)';
    for (let y = (t * 40) % 6; y < VH; y += 6) ctx.fillRect(0, y, VW, 1);
    const line = (pts, col, a, w = 1, dash) => {
      ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    const circle = (ox, oy, oz, r, plane, col, a, w, dash) => {
      const pts = [];
      for (let i = 0; i <= 64; i++) {
        const an = (i / 64) * TAU, ca = Math.cos(an) * r, sa = Math.sin(an) * r;
        pts.push(plane === 'xz' ? P(ox + ca, oy, oz + sa) : plane === 'xy' ? P(ox + ca, oy + sa, oz) : P(ox, oy + ca, oz + sa));
      }
      line(pts, col, a, w, dash);
    };
    // grade no plano horizontal do centro
    const gy = cen.y, step = 100;
    for (let r = step; r <= 600; r += step) circle(cen.x, gy, cen.z, r, 'xz', PAL.cyan, r % 300 ? 0.12 : 0.25, 1);
    for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU; line([P(cen.x, gy, cen.z), P(cen.x + Math.cos(an) * 600, gy, cen.z + Math.sin(an) * 600)], PAL.cyan, 0.08, 1); }
    // fronteira da zona de combate
    circle(0, 0, 0, 600, 'xz', PAL.orange, 0.35, 1.5, [8, 8]);
    circle(0, 0, 0, 600, 'xy', PAL.orange, 0.15, 1, [8, 8]);
    circle(0, 0, 0, 600, 'yz', PAL.orange, 0.15, 1, [8, 8]);
    const items = [];
    const add = (pos, draw, label) => { const q = P(pos.x, pos.y, pos.z); items.push({ q, pos, draw, label }); };
    // haste até o plano da grade (dá a noção de altura)
    const stem = (pos, col) => {
      const a = P(pos.x, pos.y, pos.z), b = P(pos.x, gy, pos.z);
      line([a, b], col, 0.35, 1);
      ctx.beginPath(); ctx.ellipse(b.x, b.y, 3 * b.f, 1.5 * b.f, 0, 0, TAU); ctx.fillStyle = rgba(col, 0.35); ctx.fill();
    };
    // asteroides
    for (const r of this.rocks) add(r.pos, (q) => { ctx.beginPath(); ctx.arc(q.x, q.y, clamp(r.r * 0.35 * q.f * mv.zoom, 1.5, 7), 0, TAU); ctx.fillStyle = 'rgba(150,140,180,0.45)'; ctx.fill(); });
    for (const m of this.mines) if (!m.dead) add(m.mesh.position, (q) => { stem(m.mesh.position, PAL.red); const s = 4 * q.f; ctx.strokeStyle = PAL.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q.x - s, q.y - s); ctx.lineTo(q.x + s, q.y + s); ctx.moveTo(q.x + s, q.y - s); ctx.lineTo(q.x - s, q.y + s); ctx.stroke(); });
    if (this.hole) add(this.hole.pos, (q) => {
      const rr = 70 * (VH * 0.42 / (mv.center === 'ship' ? 320 : 640)) * mv.zoom * q.f;
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(8, rr), 0, TAU); ctx.strokeStyle = rgba(PAL.purple, 0.6); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(5, rr * 0.2), 0, TAU); ctx.fillStyle = '#000'; ctx.fill(); ctx.strokeStyle = PAL.purple; ctx.stroke();
    }, { text: 'BURACO NEGRO', color: PAL.purple });
    for (const s of this.scrap) if (!s.dead) add(s.pos, (q) => { ctx.fillStyle = PAL.gold; ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); });
    for (const tu of this.turrets) add(tu.mesh.position, (q) => { ctx.fillStyle = PAL.cyan; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, TAU); ctx.fill(); });
    for (const vx of this.vortices) add(vx.pos, (q) => { ctx.strokeStyle = PAL.purple; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, 8 + Math.sin(t * 8) * 2, 0, TAU); ctx.stroke(); });
    // inimigos e chefe
    let nEn = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      nEn++;
      const col = e.isBoss ? e.color : e.elite ? PAL.gold : e.d.color;
      add(e.pos, (q) => {
        stem(e.pos, col);
        const s = (e.isBoss ? 11 : 5) * clamp(q.f, 0.6, 1.4);
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
        if (e === this.lockT) { ctx.strokeStyle = PAL.red; ctx.lineWidth = 1.5; ctx.strokeRect(q.x - s - 4, q.y - s - 4, s * 2 + 8, s * 2 + 8); }
      }, e.isBoss ? { text: e.name.toUpperCase(), color: e.color } : null);
    }
    // nave do jogador: seta na direção do voo
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.q), upv = new THREE.Vector3(0, 1, 0).applyQuaternion(p.q);
    add(p.pos, (q) => {
      stem(p.pos, '#ffffff');
      const tip = P(p.pos.x + fwd.x * 45, p.pos.y + fwd.y * 45, p.pos.z + fwd.z * 45);
      line([q, tip], '#ffffff', 0.5, 1.5, [4, 4]);
      const ang = Math.atan2(tip.y - q.y, tip.x - q.x);
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, 6); ctx.lineTo(-3, 0); ctx.lineTo(-7, -6); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = PAL.cyan; ctx.shadowBlur = 12; ctx.fill(); ctx.restore();
      const pr = 14 + ((t * 30) % 20); ctx.beginPath(); ctx.arc(q.x, q.y, pr, 0, TAU); ctx.strokeStyle = rgba(PAL.cyan, 1 - (pr - 14) / 20); ctx.lineWidth = 1.5; ctx.stroke();
    }, { text: 'VOCÊ', color: PAL.cyan });
    // de trás para a frente
    items.sort((a, b) => b.q.depth - a.q.depth);
    for (const it of items) it.draw(it.q);
    for (const it of items) if (it.label) txt(ctx, it.label.text, it.q.x, it.q.y - 18, { size: 12, weight: 'bold', color: it.label.color, stroke: 3 });
    // direção do sol (mapa solar)
    if (G.map.hazard === 'flares' && this.sunDir) {
      const q0 = P(cen.x, cen.y, cen.z), q1 = P(cen.x + this.sunDir.x * 500, cen.y + this.sunDir.y * 500, cen.z + this.sunDir.z * 500);
      line([q0, q1], PAL.orange, 0.3, 2, [10, 6]);
      txt(ctx, '☀ SOL', q1.x, q1.y, { size: 13, weight: 'bold', color: PAL.orange, stroke: 3 });
    }
    // cabeçalho, legenda e ajuda
    txt(ctx, 'MAPA DO SETOR', 28, 40, { size: 26, weight: 'bold', align: 'left', font: FONT_TITLE, glow: 12, glowColor: PAL.cyan });
    txt(ctx, `${G.map.name} · Setor ${G.sector} · ${G.phase === 'boss' ? 'CHEFE' : 'Onda ' + G.wave + '/' + G.wavesPerSector}`, 28, 72, { size: 15, align: 'left', color: G.map.accent || PAL.cyan });
    txt(ctx, `Inimigos no setor: ${nEn}`, 28, 96, { size: 14, align: 'left', color: '#d8d4ff' });
    const leg = [['#ffffff', 'Você'], [PAL.pink, 'Inimigos (cor = tipo)'], [PAL.gold, 'Elite / sucata'], [PAL.orange, 'Limite da zona']];
    if (this.mines.length) leg.push([PAL.red, 'Minas']);
    if (this.hole) leg.push([PAL.purple, 'Buraco negro']);
    leg.forEach(([c, n], i) => { const y = VH - 30 - (leg.length - 1 - i) * 22; ctx.fillStyle = c; ctx.fillRect(28, y - 5, 10, 10); txt(ctx, n, 46, y, { size: 13, align: 'left', color: '#d8d4ff' }); });
    txt(ctx, Input.lastType === 'touch' ? 'Arraste para girar · pinça ou +/− para zoom · jogo pausado' : 'Arraste ou WASD: girar · roda ou +/−: zoom · C: centro · M/Esc: fechar · jogo pausado', VW / 2, VH - 22, { size: 13, color: '#a8a4cc' });
    const B = this.mapButtons();
    B.center.label = mv.center === 'ship' ? 'CENTRO: NAVE' : 'CENTRO: ZONA';
    for (const b of Object.values(B)) {
      roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fillStyle = 'rgba(10,30,50,0.85)'; ctx.fill();
      ctx.strokeStyle = rgba(PAL.cyan, 0.8); ctx.lineWidth = 2; ctx.stroke();
      txt(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, { size: b.label.length < 3 ? 28 : 14, weight: 'bold' });
    }
  },
};
