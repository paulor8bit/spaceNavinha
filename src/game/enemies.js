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
  // ---- perigos dos mapas ----
  rock: {
    sprites: [], scale: 1, r: 30, hp: 5, value: 5, scrap: [1, 2], color: '#9a8fb8', boom: 1, hazard: true,
    init(e) { e.vx = -rand(140, 250); e.vy = rand(-35, 35); e.rot = rand(TAU); e.vr = rand(-1.5, 1.5); e.r = e.w * 0.36; },
    update(e, dt) { e.rot += e.vr * dt; },
  },
  mine: {
    sprites: [], scale: 1, r: 20, hp: 3, value: 8, scrap: [1, 1], color: PAL.red, boom: 1, hazard: true,
    init(e) { e.vx = -rand(60, 90); e.armed = 0; e.rot = 0; },
    update(e, dt) {
      e.y = e.baseY + Math.sin(e.t * 1.5 + e.phase) * 18; e.rot += dt * 0.8;
      const p = G.player;
      if (!e.armed && !p.dead && dist2(e.x, e.y, p.x, p.y) < 120 * 120) { e.armed = 0.7; Sound.play('graze'); }
      if (e.armed) {
        e.armed -= dt;
        if (e.armed <= 0) { mineBlast(e); e.dead = true; }
      }
    },
  },
  decoy: {
    sprites: [], scale: 1, r: 40, hp: 10, value: 30, scrap: [1, 2], color: PAL.purple, boom: 1.4, hazard: true,
    init(e) { e.fireT = rand(0.8, 1.6); e.targetX = rand(VW * 0.55, VW * 0.8); e.alpha = 0.55; },
    update(e, dt) {
      e.x = damp(e.x, e.targetX, 2, dt);
      e.y = damp(e.y, e.baseY + Math.sin(e.t * 1.2 + e.phase) * 60, 3, dt);
      e.fireT -= dt;
      if (e.fireT <= 0) { e.fireT = 1.8; const a = e.aim(); for (let i = -1; i <= 1; i++) e.shoot(a + i * 0.2, 250, { color: PAL.purple }); }
    },
  },
};

function mineBlast(e) {
  for (let i = 0; i < 12; i++) spawnEBullet(e.x, e.y, (i / 12) * TAU, 190, { color: PAL.red });
  FX.explode(e.x, e.y, PAL.red, 1.2);
  const p = G.player;
  if (!p.dead && dist2(e.x, e.y, p.x, p.y) < 85 * 85) p.hurt();
  Sound.play('kill');
}

let _mineSpr = null;
function mineSprite() {
  if (_mineSpr) return _mineSpr;
  const c = makeCanvas(56, 56), x = c.getContext('2d');
  x.translate(28, 28);
  x.fillStyle = '#5a5470';
  for (let i = 0; i < 8; i++) { x.save(); x.rotate((i / 8) * TAU); x.fillRect(-3, -26, 6, 12); x.restore(); }
  const g = x.createRadialGradient(-5, -5, 2, 0, 0, 18);
  g.addColorStop(0, '#a8a0c8'); g.addColorStop(1, '#2a2440');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 17, 0, TAU); x.fill();
  x.strokeStyle = '#140c28'; x.lineWidth = 2; x.stroke();
  return (_mineSpr = c);
}

class Enemy {
  constructor(type, x, y, o = {}) {
    const d = ENEMY_TYPES[type];
    this.type = type; this.d = d;
    this.x = x; this.y = y; this.baseY = y; this.vx = 0; this.vy = 0; this.t = 0;
    this.phase = o.phase != null ? o.phase : rand(TAU);
    this.elite = o.elite || null;
    if (o.img) { this.img = o.img; this.white = o.white || silhouette(o.img); }
    else { this.key = o.sprite || pick(d.sprites); this.img = IMG[this.key]; this.white = IMG[this.key + 'W']; }
    const big = this.elite ? 1.2 : 1;
    this.scale = (o.scale || d.scale) * big; this.w = this.img.width * this.scale; this.h = this.img.height * this.scale; this.r = d.r * big;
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
    // inimigo que atravessa a fase pela esquerda causa dano (kamikazes e perigos não contam)
    if (!this.breached && this.x < -this.r && !this.d.hazard && !(this.type === 'diver' && this.state === 2) && this.y > -20 && this.y < VH + 20) {
      this.breached = true;
      G.player.breach(this);
    }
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
    if (!this.d.hazard) ctx.drawImage(glowSprite(this.d.color), ex - 8, this.y - 12 * fl, 34 * fl, 24 * fl);
    ctx.globalCompositeOperation = 'source-over';

    if (this.type === 'diver' && this.state === 1 && Math.floor(this.tel * 14) % 2 === 0) {
      ctx.strokeStyle = rgba(PAL.red, 0.6); ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x + Math.cos(this.lockA) * 1600, this.y + Math.sin(this.lockA) * 1600); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.imageSmoothingEnabled = this.d.hazard && this.type !== 'decoy';
    const jx = this.type === 'diver' && this.state === 1 ? rand(-2, 2) : 0;
    ctx.save();
    ctx.translate(this.x + jx, this.y);
    if (this.rot) ctx.rotate(this.rot);
    if (this.alpha) ctx.globalAlpha = this.alpha * (0.8 + 0.2 * Math.sin(t * 10));
    ctx.drawImage(this.img, -this.w / 2, -this.h / 2, this.w, this.h);
    if (this.flash > 0) { ctx.globalAlpha = Math.min(1, this.flash / 0.08); ctx.drawImage(this.white, -this.w / 2, -this.h / 2, this.w, this.h); }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    if (this.type === 'mine') {
      const on = this.armed ? Math.floor(this.armed * 16) % 2 === 0 : Math.sin(t * 4 + this.phase) > 0;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite(this.armed ? '#ffffff' : PAL.red), this.x - 16, this.y - 16, 32, 32);
      ctx.globalCompositeOperation = 'source-over';
      if (on) { ctx.fillStyle = this.armed ? '#fff' : PAL.red; ctx.beginPath(); ctx.arc(this.x, this.y, 5, 0, TAU); ctx.fill(); }
      if (this.armed) { ctx.strokeStyle = rgba(PAL.red, 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(this.x, this.y, 85, 0, TAU); ctx.stroke(); }
    }

    if (this.hp < this.maxHp && this.type !== 'swarm' && this.type !== 'mine') {
      const bw = Math.max(36, this.w * 0.8), bx = this.x - bw / 2, by = this.y - this.h / 2 - 12;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = this.elite ? this.elite.color : PAL.green;
      ctx.fillRect(bx, by, bw * Math.max(0, this.hp / this.maxHp), 4);
    }
    if (this.elite) txt(ctx, this.elite.name, this.x, this.y + this.h / 2 + 12, { size: 10, color: this.elite.color, weight: 'bold', stroke: 3 });
  }
}

function spawnEnemy(type, x, y, o = {}) {
  if (!o.noElite && type !== 'swarm' && !ENEMY_TYPES[type].hazard && Math.random() < Director.eliteChance()) o.elite = pick(ELITES);
  const e = new Enemy(type, x, y, o);
  G.enemies.push(e);
  return e;
}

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
