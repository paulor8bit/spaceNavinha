'use strict';
// ---------- Inimigos, elites e chefes ----------
const ELITES = [
  { id: 'armored',  name: 'BLINDADO', color: '#7fd4ff', hp: 2.6 },
  { id: 'swift',    name: 'VELOZ',    color: '#4dff88', hp: 1.4, spd: 1.6 },
  { id: 'furious',  name: 'FURIOSO',  color: '#ff4545', hp: 1.5, fire: 2.2 },
  { id: 'volatile', name: 'VOLÁTIL',  color: '#ffb13e', hp: 1.5, volatile: true },
];

const ENEMY_TYPES = {
  grunt: {
    sprites: ['red1', 'red2', 'red3', 'red5'], scale: 0.78, r: 26, hp: 3, value: 10, scrap: [1, 1], color: PAL.pink, boom: 0.9,
    init(e) { e.vx = -rand(120, 165); e.amp = rand(20, 85); e.freq = rand(1.3, 2.3); e.fireT = rand(1.2, 2.8); },
    update(e, dt) {
      e.y = e.baseY + Math.sin(e.t * e.freq + e.phase) * e.amp;
      e.fireT -= dt * e.fireMul;
      if (e.fireT <= 0) {
        e.fireT = rand(2.3, 3.7);
        if (e.x < VW - 30 && e.x > G.player.x + 90) {
          e.shoot(G.sector >= 2 || e.elite ? e.aim() : Math.PI, 260);
          Sound.play('eshoot');
        }
      }
    },
  },
  swarm: {
    sprites: ['red4'], scale: 0.55, r: 18, hp: 1.2, value: 5, scrap: [0, 1], color: PAL.orange, boom: 0.6,
    init(e, o) { e.vx = -rand(250, 285); e.amp = o.amp || 75; e.freq = 2.6; },
    update(e) { e.y = e.baseY + Math.sin(e.t * e.freq + e.phase) * e.amp; },
  },
  diver: {
    sprites: ['blue4', 'blue5'], scale: 0.75, r: 24, hp: 4, value: 15, scrap: [1, 2], color: PAL.blue, boom: 0.9,
    init(e) { e.targetX = rand(VW * 0.66, VW * 0.86); e.lockA = Math.PI; },
    update(e, dt) {
      if (e.state === 0) {
        e.vx = 0; e.x = damp(e.x, e.targetX, 3, dt);
        if (Math.abs(e.x - e.targetX) < 14) { e.state = 1; e.tel = 0.85; }
      } else if (e.state === 1) {
        e.tel -= dt * e.spd;
        if (e.tel > 0.28) e.lockA = e.aim();
        if (e.tel <= 0) {
          e.state = 2;
          const s = 720 * Director.bspd();
          e.vx = Math.cos(e.lockA) * s; e.vy = Math.sin(e.lockA) * s;
          FX.spark(e.x, e.y, PAL.blue, 8, 300, 0.3, 2, e.lockA + Math.PI, 0.8);
        }
      } else {
        FX.glow(e.x, e.y, PAL.blue, 1, 20, 0.25, 22);
      }
    },
  },
  shooter: {
    sprites: ['blue2', 'blue3'], scale: 0.85, r: 28, hp: 7, value: 25, scrap: [2, 3], color: PAL.cyan, boom: 1.1,
    init(e) { e.targetX = rand(VW * 0.55, VW * 0.86); e.stay = rand(7, 10); e.burst = 0; e.fireT = rand(0.8, 1.6); },
    update(e, dt) {
      if (e.t < e.stay) {
        e.vx = 0; e.x = damp(e.x, e.targetX, 2, dt);
        e.y = damp(e.y, e.baseY + Math.sin(e.t * 1.3 + e.phase) * 45, 4, dt);
        e.fireT -= dt * e.fireMul;
        if (e.fireT <= 0) {
          if (e.burst < 3) { e.shoot(e.aim(), 330, { color: PAL.orange }); e.burst++; e.fireT = 0.13; Sound.play('eshoot'); }
          else { e.burst = 0; e.fireT = rand(1.8, 2.6); }
        }
      } else e.vx = -380;
    },
  },
  tank: {
    sprites: ['black2', 'black3', 'black5'], scale: 1.25, r: 42, hp: 22, value: 60, scrap: [4, 6], color: PAL.purple, boom: 1.8,
    init(e) { e.vx = -52; e.fireT = rand(1.2, 2); e.alt = 0; },
    update(e, dt) {
      e.y = e.baseY + Math.sin(e.t * 0.7 + e.phase) * 25;
      if (e.x > VW - 80) return;
      e.fireT -= dt * e.fireMul;
      if (e.fireT <= 0) {
        e.fireT = 2.8;
        if (e.alt % 2 === 0) { const n = 12; for (let i = 0; i < n; i++) e.shoot((i / n) * TAU + e.alt * 0.13, 170, { color: PAL.purple, r: 9 }); }
        else { const a = e.aim(); for (let i = -2; i <= 2; i++) e.shoot(a + i * 0.22, 235, { color: PAL.pink }); }
        e.alt++;
        Sound.play('eshoot');
      }
    },
  },
};

class Enemy {
  constructor(type, x, y, o = {}) {
    const d = ENEMY_TYPES[type];
    this.type = type; this.d = d;
    this.x = x; this.y = y; this.baseY = y; this.vx = 0; this.vy = 0; this.t = 0;
    this.phase = o.phase != null ? o.phase : rand(TAU);
    this.elite = o.elite || null;
    this.key = o.sprite || pick(d.sprites);
    this.img = IMG[this.key]; this.white = IMG[this.key + 'W'];
    const big = this.elite ? 1.2 : 1;
    this.scale = d.scale * big; this.w = this.img.width * this.scale; this.h = this.img.height * this.scale; this.r = d.r * big;
    this.maxHp = this.hp = d.hp * Director.hpMul() * (this.elite ? this.elite.hp : 1);
    this.spd = (this.elite && this.elite.spd) || 1;
    this.fireMul = Director.fireMul() * ((this.elite && this.elite.fire) || 1);
    this.flash = 0; this.dead = false; this.gone = false; this.state = 0;
    this.value = d.value * (this.elite ? 3 : 1);
    d.init(this, o);
  }
  aim() { const p = G.player; return Math.atan2(p.y - this.y, p.x - this.x); }
  shoot(a, spd, o) { spawnEBullet(this.x - this.w * 0.3, this.y, a, spd, o); }
  update(dt) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.d.update(this, dt * this.spd);
    this.x += this.vx * this.spd * dt; this.y += this.vy * this.spd * dt;
    if (this.x < -160 || this.x > VW + 500 || this.y < -200 || this.y > VH + 200) this.gone = true;
  }
  draw(ctx) {
    const t = performance.now() / 1000;
    ctx.globalCompositeOperation = 'lighter';
    if (this.elite) {
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 6 + this.phase);
      const s = this.r * 4;
      ctx.drawImage(glowSprite(this.elite.color, 128), this.x - s / 2, this.y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    const fl = 0.8 + Math.random() * 0.4, ex = this.x + this.w * 0.45;
    ctx.drawImage(glowSprite(this.d.color), ex - 8, this.y - 12 * fl, 34 * fl, 24 * fl);
    ctx.globalCompositeOperation = 'source-over';

    if (this.type === 'diver' && this.state === 1 && Math.floor(this.tel * 14) % 2 === 0) {
      ctx.strokeStyle = rgba(PAL.red, 0.6); ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x + Math.cos(this.lockA) * 1600, this.y + Math.sin(this.lockA) * 1600); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.imageSmoothingEnabled = false;
    const jx = this.type === 'diver' && this.state === 1 ? rand(-2, 2) : 0;
    ctx.drawImage(this.img, this.x - this.w / 2 + jx, this.y - this.h / 2, this.w, this.h);
    if (this.flash > 0) { ctx.globalAlpha = Math.min(1, this.flash / 0.08); ctx.drawImage(this.white, this.x - this.w / 2, this.y - this.h / 2, this.w, this.h); ctx.globalAlpha = 1; }
    ctx.imageSmoothingEnabled = true;

    if (this.hp < this.maxHp && this.type !== 'swarm') {
      const bw = Math.max(36, this.w * 0.8), bx = this.x - bw / 2, by = this.y - this.h / 2 - 12;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = this.elite ? this.elite.color : PAL.green;
      ctx.fillRect(bx, by, bw * Math.max(0, this.hp / this.maxHp), 4);
    }
    if (this.elite) txt(ctx, this.elite.name, this.x, this.y + this.h / 2 + 12, { size: 10, color: this.elite.color, weight: 'bold', stroke: 3 });
  }
}

function spawnEnemy(type, x, y, o = {}) {
  if (!o.noElite && type !== 'swarm' && Math.random() < Director.eliteChance()) o.elite = pick(ELITES);
  const e = new Enemy(type, x, y, o);
  G.enemies.push(e);
  return e;
}

// ---------- Chefes ----------
const BOSS_SPRITES = ['black1', 'blue3', 'red3', 'black4', 'blue2'];
const BOSS_NAMES = ['DREADNOUGHT X-1', 'COLMEIA RUBRA', 'O VIGIA', 'DEVORADOR', 'RAINHA DO ABISMO'];

class Boss {
  constructor() {
    const s = G.sector, i = (s - 1) % BOSS_SPRITES.length;
    this.isBoss = true; this.key = BOSS_SPRITES[i];
    this.img = IMG[this.key]; this.white = IMG[this.key + 'W'];
    this.scale = 3; this.w = this.img.width * 3; this.h = this.img.height * 3;
    this.r = Math.min(this.w, this.h) * 0.42;
    this.x = VW + this.w; this.homeX = VW - this.w * 0.5 - 70; this.y = VH / 2;
    this.maxHp = this.hp = 420 * (1 + (s - 1) * 0.9);
    this.t = 0; this.flash = 0; this.dead = false; this.dying = 0; this.pattern = null; this.idle = 1; this.last = null;
    this.name = BOSS_NAMES[i] + (s > BOSS_NAMES.length ? ' Ω' : ''); this.entering = true; this.value = 1500 * s;
    this.color = THEMES[(s - 1) % THEMES.length].accent; this.boomT = 0;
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
    this.y = VH / 2 + Math.sin(this.mt * 0.55) * VH * 0.27;
    this.x = this.homeX + Math.sin(this.mt * 0.8) * 40;
    if (this.pattern) {
      this.pattern.t += dt;
      this.pattern.update(dt);
      if (this.pattern.t >= this.pattern.dur) { this.pattern = null; this.idle = this.phase === 3 ? 0.45 : 0.85; }
    } else {
      this.idle -= dt;
      if (this.idle <= 0) this.nextPattern();
    }
  }
  nextPattern() {
    let opts = ['spiral', 'fan', 'ring'];
    if (this.phase >= 2) opts.push('laser', 'summon', 'fan');
    if (this.phase >= 3) opts.push('spiral', 'laser');
    opts = opts.filter((o) => o !== this.last);
    const id = pick(opts);
    this.last = id;
    this.pattern = BOSS_PATTERNS[id](this);
    this.pattern.t = 0;
  }
  draw(ctx) {
    const t = performance.now() / 1000;
    const shake = this.dying ? rand(-6, 6) : 0;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 3);
    const gs = this.w * 2.2;
    ctx.drawImage(glowSprite(this.color, 128), this.x - gs / 2, this.y - gs / 2, gs, gs);
    ctx.globalAlpha = 1;
    const fl = 0.8 + Math.random() * 0.4;
    for (const oy of [-0.25, 0.25]) ctx.drawImage(glowSprite(this.color), this.x + this.w * 0.42, this.y + this.h * oy - 22 * fl, 70 * fl, 44 * fl);
    if (this.pattern && this.pattern.charge) {
      const c = this.pattern.charge();
      ctx.drawImage(glowSprite('#ffffff'), this.x - this.w * 0.35 - c * 40, this.y - c * 40, c * 80, c * 80);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.img, this.x - this.w / 2 + shake, this.y - this.h / 2 + shake, this.w, this.h);
    if (this.flash > 0 || (this.dying && Math.random() < 0.3)) {
      ctx.globalAlpha = this.dying ? 0.6 : Math.min(1, this.flash / 0.08) * 0.8;
      ctx.drawImage(this.white, this.x - this.w / 2 + shake, this.y - this.h / 2 + shake, this.w, this.h);
      ctx.globalAlpha = 1;
    }
    ctx.imageSmoothingEnabled = true;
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
  summon(b) {
    const type = Math.random() < 0.5 ? 'diver' : 'swarm';
    const n = type === 'diver' ? 3 : 6;
    for (let i = 0; i < n; i++) spawnEnemy(type, b.x - b.w * 0.2 + i * 30, clamp(b.y + rand(-140, 140), 60, VH - 60), { noElite: true, phase: i * 0.45 });
    FX.ring(b.x, b.y, b.color, 30, 200, 0.5, 6);
    return { dur: 0.8, update() {} };
  },
};

function drawBeams(ctx) {
  for (const bm of G.beams) {
    const len = 2200, ex = bm.x + Math.cos(bm.a) * len, ey = bm.y + Math.sin(bm.a) * len;
    if (bm.state === 'warn') {
      if (Math.floor(bm.t * 12) % 2 === 0) {
        ctx.strokeStyle = rgba(PAL.red, 0.75); ctx.lineWidth = 2; ctx.setLineDash([16, 10]);
        ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
      }
    } else {
      const w = 1 + Math.sin(performance.now() / 30) * 0.12;
      ctx.globalCompositeOperation = 'lighter';
      for (const [lw, c, a] of [[70, PAL.pink, 0.25], [40, PAL.pink, 0.5], [16, '#ffffff', 0.95]]) {
        ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = lw * w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    }
  }
}
