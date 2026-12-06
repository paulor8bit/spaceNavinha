'use strict';
// ---------- Chefes: cada um com apresentação, habilidade e padrões próprios ----------
const BOSSES = {
  dread: {
    name: 'DREADNOUGHT X-1', title: 'O Couraçado de Ferro', sprite: 'black1', color: '#3ef2ff',
    ability: 'Escudo Rotativo', abilityDesc: 'Orbes giratórios bloqueiam seus tiros e se regeneram. Destrua-os ou atire pelas brechas.',
    patterns: ['fan', 'ring', 'spiral'],
    init(b) { b.nodes = []; b.nodeT = 0; this.makeNodes(b); },
    makeNodes(b) { b.nodes = []; for (let i = 0; i < 6; i++) b.nodes.push({ a: (i / 6) * TAU, hp: 6 * Director.hpMul(), dead: false }); },
    update(b, dt) {
      b.nodeA = (b.nodeA || 0) + dt * (b.phase === 3 ? 1.8 : 1.1);
      if (b.nodes.every((n) => n.dead)) { b.nodeT += dt; if (b.nodeT > 9) { b.nodeT = 0; this.makeNodes(b); FX.ring(b.x, b.y, b.color, 40, b.r * 1.4, 0.5, 6); } }
    },
    nodePos(b, n) { const R = b.r * 1.3, a = n.a + b.nodeA; return { x: b.x + Math.cos(a) * R, y: b.y + Math.sin(a) * R }; },
    draw(b, ctx) {
      for (const n of b.nodes) {
        if (n.dead) continue;
        const p = this.nodePos(b, n);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(glowSprite(b.color), p.x - 30, p.y - 30, 60, 60);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#dffbff'; ctx.strokeStyle = b.color; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + b.t; ctx.lineTo(p.x + Math.cos(a) * 15, p.y + Math.sin(a) * 15); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    },
  },
  hive: {
    name: 'COLMEIA RUBRA', title: 'A Mãe do Enxame', sprite: 'red3', color: '#ff3e9a',
    ability: 'Enxame Infinito', abilityDesc: 'Libera enxames sem parar. Quanto mais ferida, mais rápido ela se reproduz.',
    patterns: ['summon', 'fan', 'ring'],
    init(b) { b.swarmT = 3; },
    update(b, dt) {
      b.swarmT -= dt;
      if (b.swarmT <= 0) {
        b.swarmT = b.phase === 3 ? 2.8 : b.phase === 2 ? 3.8 : 5;
        const y0 = clamp(b.y + rand(-120, 120), 80, VH - 80);
        for (let i = 0; i < 4; i++) spawnEnemy('swarm', b.x - b.w * 0.3 + i * 40, y0, { noElite: true, phase: i * 0.45 });
        FX.ring(b.x - b.w * 0.3, b.y, b.color, 10, 80, 0.4, 4);
      }
    },
  },
  eye: {
    name: 'O VIGIA', title: 'O Olho que Tudo Vê', sprite: 'blue3', color: '#ffb13e',
    ability: 'Olhar Mortal', abilityDesc: 'Varre a tela com um laser giratório. Procure o lado oposto do raio!',
    patterns: ['sweep', 'laser', 'fan', 'spiral'],
  },
  devourer: {
    name: 'DEVORADOR', title: 'Fome Estelar', sprite: 'black4', color: '#4dff88',
    ability: 'Gravidade Voraz', abilityDesc: 'Puxa sua nave em direção à boca. Mantenha distância e resista à sucção.',
    patterns: ['inhale', 'ring', 'spiral', 'fan'],
    update(b, dt) { b.pullBase = b.phase === 3 ? 70 : 40; },
  },
  queen: {
    name: 'RAINHA DO ABISMO', title: 'Soberana do Vazio', sprite: 'blue2', color: '#c97bff',
    ability: 'Ilusão do Vazio', abilityDesc: 'Teleporta-se e cria cópias que também atiram. A verdadeira tem a barra de vida.',
    patterns: ['teleport', 'fan', 'spiral', 'ring'],
  },
  titan: {
    name: 'TITÃ IÔNICO', title: 'Senhor da Tempestade', sprite: 'blue5', color: '#7fe9ff',
    ability: 'Fúria dos Raios', abilityDesc: 'Invoca raios em círculos marcados ao seu redor. Saia das marcas!',
    patterns: ['strikes', 'ring', 'laser', 'fan'],
    init(b) { b.zapT = 4; },
    update(b, dt) {
      b.zapT -= dt;
      if (b.zapT <= 0) { b.zapT = b.phase === 3 ? 2.5 : 4.5; const p = G.player; spawnStrike(p.x, p.y, 70, 1.2, true); }
    },
  },
};

class Boss {
  constructor(key) {
    const s = G.sector, def = BOSSES[key];
    this.def = def; this.isBoss = true; this.key = def.sprite;
    this.img = IMG[this.key]; this.white = IMG[this.key + 'W'];
    this.scale = 3; this.w = this.img.width * 3; this.h = this.img.height * 3;
    this.r = Math.min(this.w, this.h) * 0.42;
    this.x = VW + this.w; this.homeX = VW - this.w * 0.5 - 70; this.y = VH / 2;
    this.maxHp = this.hp = 420 * (1 + (s - 1) * 0.9);
    this.t = 0; this.flash = 0; this.dead = false; this.dying = 0; this.pattern = null; this.idle = 1; this.last = null;
    this.name = def.name + (s > 6 ? ' Ω' : ''); this.entering = true; this.value = 1500 * s;
    this.color = def.color; this.boomT = 0; this.alphaV = 1; this.pull = 0; this.pullBase = 0;
    if (def.init) def.init(this);
  }
  get frac() { return Math.max(0, this.hp / this.maxHp); }
  get phase() { return this.frac > 0.66 ? 1 : this.frac > 0.33 ? 2 : 3; }
  aim() { const p = G.player; return Math.atan2(p.y - this.y, p.x - (this.x - this.w * 0.35)); }
  shoot(a, spd, o) { spawnEBullet(this.x - this.w * 0.35, this.y, a, spd, o); }
  update(dt) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    if (this.dying) return;
    if (this.entering) {
      this.x = damp(this.x, this.homeX, 1.4, dt);
      if (this.x - this.homeX < 8) { this.entering = false; this.t = 0; }
      return;
    }
    const calm = this.pattern && this.pattern.calm ? 0.25 : 1;
    this.mt = (this.mt || 0) + dt * calm;
    if (!this.pinned) {
      this.y = damp(this.y, VH / 2 + Math.sin(this.mt * 0.55) * VH * 0.27, 3, dt);
      this.x = damp(this.x, this.homeX + Math.sin(this.mt * 0.8) * 40, 3, dt);
    }
    if (this.def.update) this.def.update(this, dt);
    // sucção (Devorador)
    const pull = this.pullBase + this.pull, p = G.player;
    if (pull > 0 && !p.dead && !p.entering) {
      const dx = this.x - p.x, dy = this.y - p.y, d = Math.hypot(dx, dy) || 1;
      p.x = clamp(p.x + (dx / d) * pull * dt, 46, VW - 60); p.y = clamp(p.y + (dy / d) * pull * dt, 34, VH - 34);
    }
    if (this.pattern) {
      this.pattern.t += dt;
      this.pattern.update(dt);
      if (this.pattern.t >= this.pattern.dur) { if (this.pattern.end) this.pattern.end(); this.pattern = null; this.idle = this.phase === 3 ? 0.45 : 0.85; }
    } else {
      this.idle -= dt;
      if (this.idle <= 0) this.nextPattern();
    }
  }
  nextPattern() {
    let opts = this.def.patterns.slice();
    if (this.phase >= 2) opts.push(this.def.patterns[0]);
    if (this.phase >= 3) opts.push(this.def.patterns[0], 'spiral');
    if (opts.length > 1) opts = opts.filter((o) => o !== this.last);
    const id = pick(opts);
    this.last = id;
    this.pattern = BOSS_PATTERNS[id](this);
    this.pattern.t = 0;
  }
  draw(ctx) {
    const t = performance.now() / 1000;
    const shake = this.dying ? rand(-6, 6) : 0;
    ctx.globalAlpha = this.alphaV;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.35 + 0.1 * Math.sin(t * 3)) * this.alphaV;
    const gs = this.w * 2.2;
    ctx.drawImage(glowSprite(this.color, 128), this.x - gs / 2, this.y - gs / 2, gs, gs);
    ctx.globalAlpha = this.alphaV;
    const fl = 0.8 + Math.random() * 0.4;
    for (const oy of [-0.25, 0.25]) ctx.drawImage(glowSprite(this.color), this.x + this.w * 0.42, this.y + this.h * oy - 22 * fl, 70 * fl, 44 * fl);
    if (this.pattern && this.pattern.charge) {
      const c = this.pattern.charge();
      ctx.drawImage(glowSprite('#ffffff'), this.x - this.w * 0.35 - c * 40, this.y - c * 40, c * 80, c * 80);
    }
    if (this.pull > 0) {
      for (let i = 0; i < 3; i++) {
        const a = rand(TAU), d = rand(150, 420);
        FX.glow(this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, this.color, 1, 0, 0.4, 14, -Math.cos(a) * d * 2.2, -Math.sin(a) * d * 2.2);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.img, this.x - this.w / 2 + shake, this.y - this.h / 2 + shake, this.w, this.h);
    if (this.flash > 0 || (this.dying && Math.random() < 0.3)) {
      ctx.globalAlpha = (this.dying ? 0.6 : Math.min(1, this.flash / 0.08) * 0.8) * this.alphaV;
      ctx.drawImage(this.white, this.x - this.w / 2 + shake, this.y - this.h / 2 + shake, this.w, this.h);
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    if (this.def.draw && !this.dying) this.def.draw(this, ctx);
  }
}

const BOSS_PATTERNS = {
  spiral(b) {
    let a = rand(TAU), et = 0;
    const arms = b.phase >= 3 ? 3 : 2;
    return {
      dur: b.phase >= 3 ? 3.6 : 3,
      update(dt) {
        et -= dt;
        while (et <= 0) {
          et += 0.075;
          for (let i = 0; i < arms; i++) b.shoot(a + (i * TAU) / arms, 200, { color: PAL.purple });
          a += 0.24;
        }
      },
    };
  },
  fan(b) {
    let et = 0.2, n = 0;
    const count = b.phase >= 2 ? 9 : 7;
    return {
      dur: 2.5,
      update(dt) {
        et -= dt;
        if (et <= 0 && n < 4) {
          et = 0.5; n++;
          const base = b.aim();
          for (let i = 0; i < count; i++) b.shoot(base + (i - (count - 1) / 2) * 0.13, 300, { color: PAL.pink });
          Sound.play('eshoot');
        }
      },
    };
  },
  ring(b) {
    let et = 0, n = 0;
    return {
      dur: 2.3,
      update(dt) {
        et -= dt;
        if (et <= 0 && n < 3) {
          et = 0.6; n++;
          const cnt = 22;
          for (let i = 0; i < cnt; i++) b.shoot(((i + (n % 2) * 0.5) / cnt) * TAU, 170, { color: PAL.orange, r: 9 });
          FX.ring(b.x - b.w * 0.35, b.y, PAL.orange, 20, 140, 0.4, 4);
        }
      },
    };
  },
  laser(b) {
    const beam = { x: 0, y: 0, a: b.aim(), state: 'warn', t: 0, dead: false };
    G.beams.push(beam);
    Sound.play('charge');
    let fired = false;
    return {
      dur: 2.1, calm: true,
      charge() { return beam.t < 1.1 ? beam.t / 1.1 : 0; },
      update(dt) {
        beam.x = b.x - b.w * 0.35; beam.y = b.y; beam.t += dt;
        if (beam.t < 0.8) beam.a += clamp(angleDiff(beam.a, b.aim()), -2.5 * dt, 2.5 * dt);
        else if (beam.t >= 1.1 && beam.t < 1.9) {
          if (!fired) { fired = true; beam.state = 'fire'; Sound.play('laser'); FX.shake(0.45); }
          FX.spark(beam.x, beam.y, PAL.pink, 2, 300, 0.3, 2);
        } else if (beam.t >= 1.9) beam.dead = true;
        if (b.dying) beam.dead = true;
      },
    };
  },
  // O Vigia: laser que gira varrendo a tela
  sweep(b) {
    const dir = Math.random() < 0.5 ? 1 : -1, span = b.phase === 3 ? 1.1 : 0.85;
    const beam = { x: 0, y: 0, a: Math.PI - span * dir, state: 'warn', t: 0, dead: false };
    G.beams.push(beam);
    Sound.play('charge');
    let fired = false;
    return {
      dur: 3.4, calm: true,
      charge() { return beam.t < 1 ? beam.t : 0; },
      update(dt) {
        beam.x = b.x - b.w * 0.35; beam.y = b.y; beam.t += dt;
        if (beam.t >= 1 && beam.t < 3.2) {
          if (!fired) { fired = true; beam.state = 'fire'; Sound.play('laser'); FX.shake(0.4); }
          beam.a = Math.PI - span * dir + ((beam.t - 1) / 2.2) * span * 2 * dir;
        } else if (beam.t >= 3.2) beam.dead = true;
        if (b.dying) beam.dead = true;
      },
    };
  },
  summon(b) {
    const type = Math.random() < 0.5 ? 'diver' : 'swarm';
    const n = type === 'diver' ? 3 : 6;
    for (let i = 0; i < n; i++) spawnEnemy(type, b.x - b.w * 0.2 + i * 30, clamp(b.y + rand(-140, 140), 60, VH - 60), { noElite: true, phase: i * 0.45 });
    FX.ring(b.x, b.y, b.color, 30, 200, 0.5, 6);
    return { dur: 0.8, update() {} };
  },
  // Devorador: sucção forte + espiral lenta
  inhale(b) {
    let et = 0, a = 0;
    Sound.play('charge');
    return {
      dur: 3.2, calm: true,
      update(dt) {
        b.pull = b.phase === 3 ? 260 : 200;
        et -= dt;
        if (et <= 0) { et = 0.16; for (let i = 0; i < 4; i++) b.shoot(a + (i * TAU) / 4, 140, { color: PAL.green, r: 8 }); a += 0.3; }
      },
      end() { b.pull = 0; },
    };
  },
  // Rainha: some, reaparece em outro lugar e cria cópias
  teleport(b) {
    let moved = false;
    b.pinned = true;
    return {
      dur: 1.4,
      update() {
        const k = this.t;
        if (k < 0.4) b.alphaV = 1 - k / 0.4;
        else if (!moved) {
          moved = true;
          FX.ring(b.x, b.y, b.color, 20, 160, 0.4, 6);
          b.x = rand(VW * 0.6, VW - b.w * 0.5 - 40); b.y = rand(VH * 0.25, VH * 0.75);
          b.homeX = b.x;
          const copies = b.phase === 3 ? 3 : 2;
          for (let i = 0; i < copies; i++) {
            const e = spawnEnemy('decoy', b.x, clamp(b.y + (i % 2 ? -1 : 1) * rand(120, 220), 80, VH - 80), { noElite: true, img: b.img, white: b.white, scale: 1.8 });
            e.maxHp = e.hp = 10 * Director.hpMul(); e.owner = b;
          }
          FX.ring(b.x, b.y, b.color, 160, 20, 0.4, 6);
          Sound.play('shieldUp');
        } else b.alphaV = Math.min(1, (k - 0.4) / 0.4);
      },
      end() { b.alphaV = 1; b.pinned = false; b.homeX = VW - b.w * 0.5 - 70; },
    };
  },
  // Titã: chuva de raios marcados
  strikes(b) {
    let et = 0, n = 0;
    const total = b.phase === 3 ? 7 : 5;
    return {
      dur: 2.8,
      update(dt) {
        et -= dt;
        if (et <= 0 && n < total) {
          et = 0.3; n++;
          const p = G.player;
          spawnStrike(clamp(p.x + rand(-160, 160), 40, VW - 40), clamp(p.y + rand(-120, 120), 40, VH - 40), 75, 1.1, true);
        }
      },
    };
  },
};

// ---------- Raios marcados (hostis do Titã/tempestade, ou amigáveis do Ataque Orbital) ----------
function spawnStrike(x, y, r, delay, hostile, dmg = 0, target = null) {
  G.strikes.push({ x, y, r, delay, t: 0, hostile, dmg, target, dead: false });
}

function updateStrikes(dt) {
  for (const s of G.strikes) {
    if (s.target && !s.target.dead) { s.x = s.target.x; s.y = s.target.y; }
    s.t += dt;
    if (s.t >= s.delay) {
      s.dead = true;
      const col = s.hostile ? '#7fe9ff' : PAL.gold;
      FX.lightning([[s.x + rand(-40, 40), -20], [s.x + rand(-30, 30), s.y * 0.4], [s.x + rand(-20, 20), s.y * 0.75], [s.x, s.y]], col);
      FX.ring(s.x, s.y, col, 10, s.r * 1.2, 0.4, 8);
      FX.glow(s.x, s.y, col, 4, 80, 0.4, 60);
      FX.shake(0.2);
      Sound.play('hit'); Sound.play('kill');
      if (s.hostile) {
        const p = G.player;
        if (!p.dead && dist2(p.x, p.y, s.x, s.y) < s.r * s.r) p.hurt();
      } else {
        for (const e of G.enemies) if (!e.dead && dist2(e.x, e.y, s.x, s.y) < (s.r + e.r) ** 2) damageEnemy(e, s.dmg, true, e.x, e.y);
      }
    }
  }
  G.strikes = G.strikes.filter((s) => !s.dead);
}

function drawStrikes(ctx) {
  for (const s of G.strikes) {
    const k = s.t / s.delay, col = s.hostile ? '#7fe9ff' : PAL.gold;
    ctx.strokeStyle = rgba(col, 0.5 + 0.5 * (Math.floor(s.t * 12) % 2));
    ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = rgba(col, 0.12 + 0.2 * k);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * k, 0, TAU); ctx.fill();
  }
}
