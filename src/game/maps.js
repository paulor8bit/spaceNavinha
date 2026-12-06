'use strict';
// ---------- Perigos dos mapas e escolha de rota ----------
const Hazards = {
  t: 2, flare: null, hole: null, flashT: 0,

  reset() {
    this.t = 2.5; this.flare = null; this.flashT = 0;
    this.hole = G.map.hazard === 'gravity' ? { x: VW * 0.62, y: VH / 2, a: 0 } : null;
  },

  active() { return G.phase === 'wave' || G.phase === 'boss'; },

  update(dt) {
    const m = G.map, p = G.player;
    if (this.hole) this.updateHole(dt);
    if (this.flare) this.updateFlare(dt);
    if (m.hazard === 'storm') { this.flashT -= dt; }
    if (!m.hazard || !this.active() || p.dead) return;
    const bossMul = G.phase === 'boss' ? 1.6 : 1;
    this.t -= dt;
    if (this.t > 0) return;
    switch (m.hazard) {
      case 'asteroids': {
        this.t = rand(1.3, 2.6) * bossMul;
        if (G.enemies.filter((e) => e.type === 'rock').length < 6) {
          const r = rand(22, 42), img = Background.makeRockSprite(r);
          const e = spawnEnemy('rock', VW + r * 2, rand(60, VH - 60), { img, scale: 1 });
          e.maxHp = e.hp = (r / 10) * Director.hpMul();
        }
        break;
      }
      case 'mines':
        this.t = rand(2.2, 3.6) * bossMul;
        if (G.enemies.filter((e) => e.type === 'mine').length < 5) spawnEnemy('mine', VW + 40, rand(70, VH - 70), { img: mineSprite(), scale: 1 });
        break;
      case 'flares':
        this.t = rand(7, 10) * bossMul;
        this.flare = { y: clamp(p.y + rand(-50, 50), 70, VH - 70), h: 120, t: 0, warn: 1.5, dur: 0.9 };
        Sound.play('charge');
        break;
      case 'storm':
        this.t = rand(2.4, 3.8) * bossMul;
        spawnStrike(clamp(p.x + rand(-140, 140), 40, VW - 40), clamp(p.y + rand(-100, 100), 40, VH - 40), 70, 1.25, true);
        this.flashT = 0.15;
        break;
    }
  },

  updateFlare(dt) {
    const f = this.flare, p = G.player;
    f.t += dt;
    if (f.t >= f.warn && !f.fired) { f.fired = true; Sound.play('laser'); FX.shake(0.5); FX.flash(PAL.orange, 0.25); }
    if (f.fired && f.t < f.warn + f.dur) {
      if (!p.dead && Math.abs(p.y - f.y) < f.h / 2) p.hurt();
      for (let i = 0; i < 3; i++) FX.spark(rand(VW), f.y + rand(-f.h / 2, f.h / 2), pick([PAL.orange, PAL.yellow]), 1, 500, 0.4, 2, Math.PI, 0.4);
    }
    if (f.t >= f.warn + f.dur) this.flare = null;
  },

  updateHole(dt) {
    const h = this.hole, p = G.player;
    h.a += dt; h.y = VH / 2 + Math.sin(h.a * 0.35) * VH * 0.25;
    if (p.dead || p.entering) return;
    const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy) || 1;
    const f = 150 * clamp(1 - d / 950, 0, 1);
    p.x = clamp(p.x + (dx / d) * f * dt, 46, VW - 60); p.y = clamp(p.y + (dy / d) * f * dt, 34, VH - 34);
    if (d < 42) p.hurt();
    for (const b of G.eBullets) {
      const bx = h.x - b.x, by = h.y - b.y, bd = Math.hypot(bx, by) || 1;
      if (bd < 30) { b.dead = true; continue; }
      const g = 9000 / Math.max(bd, 120);
      b.vx += (bx / bd) * g * dt; b.vy += (by / bd) * g * dt;
    }
  },

  drawBack(ctx) {
    const h = this.hole;
    if (h) {
      const t = performance.now() / 1000;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5;
      ctx.drawImage(glowSprite('#c97bff', 128), h.x - 220, h.y - 220, 440, 440);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = rgba(i % 2 ? '#ff7ae0' : '#9f7bff', 0.5 - i * 0.12);
        ctx.lineWidth = 6 - i * 1.5;
        ctx.beginPath(); ctx.ellipse(h.x, h.y, 90 + i * 30, 28 + i * 9, -0.3 + Math.sin(t * 0.5) * 0.05, t * (1 + i * 0.3), t * (1 + i * 0.3) + Math.PI * 1.6); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(h.x, h.y, 40, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#f2d6ff'; ctx.lineWidth = 2; ctx.stroke();
    }
    if (G.map.hazard === 'flares') {
      // sol gigante na borda
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35;
      ctx.drawImage(glowSprite(PAL.orange, 128), VW - 260, -260, 700, 700);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  },

  drawFront(ctx) {
    const f = this.flare;
    if (f) {
      if (!f.fired) {
        if (Math.floor(f.t * 8) % 2 === 0) {
          ctx.fillStyle = rgba(PAL.orange, 0.14); ctx.fillRect(0, f.y - f.h / 2, VW, f.h);
          ctx.strokeStyle = rgba(PAL.orange, 0.8); ctx.lineWidth = 2; ctx.setLineDash([18, 12]);
          ctx.strokeRect(-5, f.y - f.h / 2, VW + 10, f.h); ctx.setLineDash([]);
          txt(ctx, '! ERUPÇÃO SOLAR !', VW / 2, f.y, { size: 20, weight: 'bold', color: PAL.orange, stroke: 4 });
        }
      } else {
        const g = ctx.createLinearGradient(0, f.y - f.h / 2, 0, f.y + f.h / 2);
        g.addColorStop(0, rgba(PAL.orange, 0)); g.addColorStop(0.3, rgba(PAL.orange, 0.8)); g.addColorStop(0.5, 'rgba(255,250,220,0.95)');
        g.addColorStop(0.7, rgba(PAL.orange, 0.8)); g.addColorStop(1, rgba(PAL.orange, 0));
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g; ctx.fillRect(0, f.y - f.h / 2 + rand(-4, 4), VW, f.h);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    if (this.flashT > 0) { ctx.fillStyle = `rgba(200,240,255,${this.flashT})`; ctx.fillRect(0, 0, VW, VH); }
  },
};

// Duas rotas para o próximo setor (prioriza mapas ainda não visitados nesta corrida).
function rollRoutes() {
  let pool = MAPS.filter((m) => m !== G.map && !G.visited.includes(m.id));
  if (pool.length < 2) pool = MAPS.filter((m) => m !== G.map);
  return shuffle(pool.slice()).slice(0, 2);
}

function mapPreview(ctx, m, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 12); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, m.top); g.addColorStop(1, m.bot);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5;
  ctx.drawImage(glowSprite(m.neb[0], 128), x - w * 0.2, y - h * 0.3, w * 0.9, w * 0.9);
  ctx.drawImage(glowSprite(m.neb[1], 128), x + w * 0.4, y, w * 0.8, w * 0.8);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = m.star;
  for (let i = 0; i < 30; i++) { const sx = (i * 97) % w, sy = (i * 53) % h; ctx.globalAlpha = 0.6; ctx.fillRect(x + sx, y + sy, 2, 2); }
  ctx.globalAlpha = 1;
  const pg = ctx.createRadialGradient(x + w * 0.78 - 15, y + h * 0.55 - 15, 4, x + w * 0.78, y + h * 0.55, 40);
  pg.addColorStop(0, m.planet[0]); pg.addColorStop(1, m.planet[1]);
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.55, 40, 0, TAU); ctx.fill();
  ctx.restore();
}
