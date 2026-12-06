'use strict';
// ---------- Efeitos: partículas, anéis, textos, explosões, tremor de tela ----------
const FX = {
  parts: [], rings: [], texts: [], booms: [], bolts: [],
  trauma: 0, flashA: 0, flashC: '#fff', hitstop: 0,

  reset() { this.parts = []; this.rings = []; this.texts = []; this.booms = []; this.bolts = []; this.trauma = 0; this.flashA = 0; this.hitstop = 0; },

  add(p) { if (this.parts.length < 1100) this.parts.push(p); },

  // k: 0 faísca (linha), 1 brilho, 2 detrito, 3 fumaça
  spark(x, y, color, n = 8, spd = 300, life = 0.4, size = 2, dir = null, spread = TAU) {
    for (let i = 0; i < n; i++) {
      const a = dir == null ? rand(TAU) : dir + rand(-spread / 2, spread / 2), s = rand(spd * 0.3, spd), l = rand(life * 0.5, life);
      this.add({ k: 0, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, size, color, drag: 3 });
    }
  },
  glow(x, y, color, n, spd, life, size, vx0 = 0, vy0 = 0) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), s = rand(0, spd), l = rand(life * 0.6, life);
      this.add({ k: 1, x, y, vx: Math.cos(a) * s + vx0, vy: Math.sin(a) * s + vy0, life: l, max: l, size: rand(size * 0.6, size), color, drag: 2 });
    }
  },
  debris(x, y, color, n, spd = 260) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), s = rand(spd * 0.3, spd), l = rand(0.5, 1.1);
      this.add({ k: 2, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, size: rand(2, 5), color, drag: 1.5, rot: rand(TAU), vr: rand(-10, 10) });
    }
  },
  smoke(x, y, n, size = 20) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), s = rand(10, 70), l = rand(0.6, 1.2);
      this.add({ k: 3, x: x + rand(-10, 10), y: y + rand(-10, 10), vx: Math.cos(a) * s - 40, vy: Math.sin(a) * s, life: l, max: l, size: rand(size * 0.5, size), color: '#000', drag: 1.5 });
    }
  },
  ring(x, y, color, r0, r1, life, w = 4) { if (this.rings.length < 80) this.rings.push({ x, y, color, r0, r1, t: 0, life, w }); },
  text(x, y, s, color = '#fff', size = 18, life = 0.8) {
    if (this.texts.length > 70) this.texts.shift();
    this.texts.push({ x: x + rand(-8, 8), y, s, color, size, t: 0, life });
  },
  boom(x, y, scale = 1) { if (this.booms.length < 40) this.booms.push({ x, y, scale, t: 0, dur: 0.65, rot: rand(TAU) }); },
  lightning(pts, color) { this.bolts.push({ pts, color, t: 0, life: 0.2 }); },

  explode(x, y, color, scale = 1) {
    this.boom(x, y, scale);
    this.spark(x, y, '#ffffff', Math.round(8 * scale), 520 * scale, 0.35, 2.5);
    this.spark(x, y, color, Math.round(12 * scale), 380 * scale, 0.6, 2);
    this.glow(x, y, color, Math.round(5 * scale), 120 * scale, 0.5, 34 * scale);
    this.debris(x, y, color, Math.round(6 * scale), 240 * scale);
    this.smoke(x, y, Math.round(3 * scale), 26 * scale);
    this.ring(x, y, color, 8, 70 * scale, 0.4, 5);
    this.shake(0.1 * scale);
  },

  shake(a) { if (SAVE.settings.shake) this.trauma = Math.min(1, this.trauma + a); },
  flash(c, a) { this.flashC = c; this.flashA = Math.max(this.flashA, a); },
  offset() { const s = this.trauma * this.trauma * 20; return { x: rand(-s, s), y: rand(-s, s) }; },

  update(dt) {
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.life -= dt;
      if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
    }
    for (const arr of [this.rings, this.texts, this.bolts]) {
      for (let i = arr.length - 1; i >= 0; i--) { arr[i].t += dt; if (arr[i].t >= arr[i].life) arr.splice(i, 1); }
    }
    for (let i = this.booms.length - 1; i >= 0; i--) { const b = this.booms[i]; b.t += dt; if (b.t >= b.dur) this.booms.splice(i, 1); }
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.flashA = Math.max(0, this.flashA - dt * 2.5);
  },

  drawBelow(ctx) {
    // fumaça e detritos (blend normal)
    for (const p of this.parts) {
      const a = p.life / p.max;
      if (p.k === 3) {
        ctx.globalAlpha = a * 0.35;
        ctx.fillStyle = '#1a1230';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, TAU); ctx.fill();
      } else if (p.k === 2) {
        ctx.globalAlpha = Math.min(1, a * 1.5);
        ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    // explosões em sprite
    const img = IMG.explosion;
    if (img) {
      for (const b of this.booms) {
        const f = Math.min(80, Math.floor((b.t / b.dur) * 81)), s = 140 * b.scale;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.drawImage(img, (f % 9) * 100, Math.floor(f / 9) * 100, 100, 100, -s / 2, -s / 2, s, s);
        ctx.restore();
      }
    }
  },

  drawAbove(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      const a = p.life / p.max;
      if (p.k === 0) {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
      } else if (p.k === 1) {
        ctx.globalAlpha = a * 0.9;
        const s = p.size * (0.4 + a * 0.6);
        ctx.drawImage(glowSprite(p.color), p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    for (const r of this.rings) {
      const t = r.t / r.life;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color; ctx.lineWidth = r.w * (1 - t) + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r0, r.r1, easeOutCubic(t)), 0, TAU); ctx.stroke();
    }
    for (const b of this.bolts) {
      ctx.globalAlpha = 1 - b.t / b.life;
      for (const [w, c] of [[5, b.color], [1.5, '#ffffff']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath();
        for (let i = 0; i < b.pts.length - 1; i++) {
          const [x0, y0] = b.pts[i], [x1, y1] = b.pts[i + 1];
          if (i === 0) ctx.moveTo(x0, y0);
          for (let s = 1; s <= 4; s++) { const t = s / 4; ctx.lineTo(lerp(x0, x1, t) + (s < 4 ? rand(-9, 9) : 0), lerp(y0, y1, t) + (s < 4 ? rand(-9, 9) : 0)); }
        }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      const k = t.t / t.life, pop = k < 0.15 ? easeOutBack(k / 0.15) : 1;
      txt(ctx, t.s, t.x, t.y - easeOutCubic(k) * 40, { size: t.size * pop, color: t.color, weight: 'bold', stroke: 4, alpha: k > 0.7 ? (1 - k) / 0.3 : 1 });
    }
  },

  drawFlash(ctx) {
    if (this.flashA > 0) { ctx.globalAlpha = this.flashA; ctx.fillStyle = this.flashC; ctx.fillRect(-50, -50, VW + 100, VH + 100); ctx.globalAlpha = 1; }
  },
};
