'use strict';
// ---------- Deck da corrida: compra, mão, descarte e energia ----------
const Deck = {
  pile: [], discard: [], hand: [], energy: 0,

  init(ids) {
    this.pile = shuffle(ids.slice()); this.discard = []; this.hand = [];
    this.energy = G.stats.energyStart;
    this.fill();
  },
  size() { return G.stats.handSize; },
  all() { return this.hand.filter(Boolean).map((h) => h.id).concat(this.pile, this.discard); },
  next() {
    if (!this.pile.length) { this.pile = shuffle(this.discard); this.discard = []; }
    return this.pile.length ? { id: this.pile.pop(), t: 0, deny: 0 } : null;
  },
  fill() {
    for (let i = 0; i < this.size(); i++) if (!this.hand[i]) this.hand[i] = this.next();
    this.hand.length = this.size();
  },
  add(id) { this.discard.push(id); this.fill(); checkSynergies(); },
  remove(id) { // tira uma cópia da carta do deck (loja / eventos)
    for (const arr of [this.pile, this.discard]) { const i = arr.indexOf(id); if (i >= 0) { arr.splice(i, 1); return; } }
    const h = this.hand.findIndex((x) => x && x.id === id);
    if (h >= 0) { this.hand[h] = null; this.fill(); }
  },
  gain(v) { this.energy = Math.min(G.stats.energyMax, this.energy + v); },

  update(dt) {
    this.gain(0.4 * G.stats.energyRate * dt);
    for (const h of this.hand) if (h) { h.t += dt; h.deny = Math.max(0, h.deny - dt); }
  },

  play(i) {
    const h = this.hand[i], p = G.player;
    if (!h || p.dead || p.entering) return;
    const c = CARD_BY_ID[h.id];
    if (this.energy < c.cost) { h.deny = 0.35; Sound.play('deny'); return; }
    this.energy -= c.cost;
    this.discard.push(h.id);
    this.hand[i] = null;
    if (G.mode3d) Play3D.playCard(c); else c.play(p);
    G.cardsPlayed++;
    FX.text(p.x, p.y - 70 - (G.cardsPlayed % 3) * 24, c.name.toUpperCase(), c.color, 20, 1);
    FX.ring(p.x, p.y, c.color, 16, 90, 0.4, 5);
    Sound.play('card');
    this.hand[i] = this.next();
  },
};

// ---------- Efeitos das cartas ----------
function spawnPlasma(p) {
  G.pBullets.push({ x: p.x + 50, y: p.y, ang: 0, spd: 430, vx: 430, vy: 0, dmg: 0, crit: false, pierce: 0, hits: [], r: 18, kind: 'plasma', life: 1.1, dead: false });
}

function explodePlasma(b) {
  if (b.exploded) return;
  b.exploded = true; b.dead = true;
  const R = 170, dmg = 9 * G.stats.damage;
  FX.explode(b.x, b.y, '#ff5ad1', 2.4);
  FX.ring(b.x, b.y, '#ffffff', 10, R, 0.4, 10);
  FX.hitstop = Math.max(FX.hitstop, 0.05);
  Sound.play('bomb');
  for (const e of G.enemies) if (!e.dead && dist2(e.x, e.y, b.x, b.y) < (R + e.r) ** 2) damageEnemy(e, dmg, true, e.x, e.y);
  for (const eb of G.eBullets) if (dist2(eb.x, eb.y, b.x, b.y) < R * R) eb.dead = true;
}

function chainStorm(p) {
  const used = [], pts = [[p.x, p.y]];
  let cx = p.x, cy = p.y;
  for (let i = 0; i < 8; i++) {
    const n = nearestEnemy(cx, cy, 700, used);
    if (!n) break;
    used.push(n); pts.push([n.x, n.y]);
    damageEnemy(n, 4 * G.stats.damage, false, n.x, n.y);
    cx = n.x; cy = n.y;
  }
  if (pts.length > 1) FX.lightning(pts, '#9fd8ff');
  Sound.play('laser');
}

function orbitalStrike(p) {
  let best = null;
  for (const e of G.enemies) if (!e.dead && !e.dying && !e.entering && e.x < VW && (!best || e.hp > best.hp)) best = e;
  if (!best) { Deck.gain(CARD_BY_ID.orbital.cost); return; }
  spawnStrike(best.x, best.y, 90, 0.55, false, 30 * G.stats.damage, best);
}

function updatePowers(dt) {
  const p = G.player, s = G.stats;
  if (G.timewarp > 0) G.timewarp -= dt;

  // laser
  if (p.laserT > 0 && !p.dead) {
    p.laserT -= dt; p.laserTick = (p.laserTick || 0) - dt;
    const sup = hasSyn('laserx'), band = sup ? 46 : 26;
    for (const b of G.eBullets) if (b.x > p.x && Math.abs(b.y - p.y) < band) b.dead = true;
    if (p.laserTick <= 0) {
      p.laserTick = 0.08;
      for (const e of G.enemies) if (!e.dead && e.x > p.x && Math.abs(e.y - p.y) < band + e.r) damageEnemy(e, (sup ? 2.4 : 1.2) * s.damage, false, e.x - e.r, p.y);
    }
  }

  // lâminas orbitais
  if (p.blades > 0 && !p.dead) {
    p.blades -= dt; p.bladeA = (p.bladeA || 0) + dt * 7;
    for (let i = 0; i < 3; i++) {
      const a = p.bladeA + (i / 3) * TAU, bx = p.x + Math.cos(a) * 95, by = p.y + Math.sin(a) * 95;
      for (const b of G.eBullets) if (dist2(b.x, b.y, bx, by) < (b.r + 18) ** 2) { b.dead = true; FX.spark(b.x, b.y, '#ff6b6b', 3, 200, 0.2, 2); }
      for (const e of G.enemies) {
        if (e.dead || (e.bladeCd || 0) > G.time || dist2(e.x, e.y, bx, by) > (e.r + 20) ** 2) continue;
        e.bladeCd = G.time + 0.2;
        damageEnemy(e, 2.2 * s.damage, false, bx, by);
      }
    }
  }

  // torretas
  for (const t of G.turrets) {
    t.t -= dt; t.fireT -= dt;
    const tg = nearestEnemy(t.x, t.y, 900);
    if (tg) t.a = Math.atan2(tg.y - t.y, tg.x - t.x);
    if (tg && t.fireT <= 0) { t.fireT = 0.18; spawnPBullet(t.x + Math.cos(t.a) * 18, t.y + Math.sin(t.a) * 18, t.a, 0.7, 'drone'); }
  }
  G.turrets = G.turrets.filter((t) => t.t > 0);

  // singularidades
  for (const v of G.vortices) {
    v.t -= dt; v.tick -= dt;
    for (const e of G.enemies) {
      if (e.dead || e.isBoss) continue;
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d < 320) { e.x += (dx / d) * 220 * dt; e.y += (dy / d) * 220 * dt; e.baseY = e.y; }
    }
    for (const b of G.eBullets) {
      const dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d < 40) b.dead = true;
      else if (d < 340) { b.vx += (dx / d) * 1400 * dt; b.vy += (dy / d) * 1400 * dt; }
    }
    if (v.tick <= 0) {
      v.tick = 0.15;
      for (const e of G.enemies) if (!e.dead && dist2(e.x, e.y, v.x, v.y) < (90 + e.r) ** 2) damageEnemy(e, 1.6 * s.damage, false, e.x, e.y);
    }
    if (v.t <= 0) { FX.explode(v.x, v.y, '#c97bff', 2); Sound.play('bigboom'); }
  }
  G.vortices = G.vortices.filter((v) => v.t > 0);
}

function drawPowers(ctx) {
  const p = G.player, t = performance.now() / 1000;
  ctx.globalCompositeOperation = 'lighter';
  if (p.laserT > 0 && !p.dead) {
    const w = 1 + Math.sin(t * 40) * 0.15, x0 = p.x + 40;
    for (const [lw, c, a] of [[64, '#ff4545', 0.25], [34, '#ff7a7a', 0.55], [12, '#ffffff', 0.95]]) {
      ctx.globalAlpha = a * Math.min(1, p.laserT * 3); ctx.fillStyle = c;
      ctx.fillRect(x0, p.y - (lw * w) / 2, VW - x0 + 20, lw * w);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(glowSprite('#ff7a7a', 128), x0 - 50, p.y - 50, 100, 100);
  }
  if (p.blades > 0 && !p.dead) {
    for (let i = 0; i < 3; i++) {
      const a = p.bladeA + (i / 3) * TAU, bx = p.x + Math.cos(a) * 95, by = p.y + Math.sin(a) * 95;
      ctx.globalAlpha = Math.min(1, p.blades * 2);
      ctx.drawImage(glowSprite('#ff6b6b'), bx - 26, by - 26, 52, 52);
      ctx.save(); ctx.translate(bx, by); ctx.rotate(p.bladeA * 3);
      ctx.fillStyle = '#ffe0e0';
      ctx.beginPath(); for (let k = 0; k < 8; k++) { const aa = (k / 8) * TAU, r = k % 2 ? 6 : 16; ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); } ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  for (const v of G.vortices) {
    const k = Math.min(1, v.t);
    ctx.globalAlpha = 0.6 * k;
    ctx.drawImage(glowSprite('#c97bff', 128), v.x - 160, v.y - 160, 320, 320);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = rgba(i % 2 ? '#ff7ae0' : '#9f7bff', 0.7 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(v.x, v.y, 40 + i * 22, t * (4 - i) + i, t * (4 - i) + i + 4); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const v of G.vortices) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(v.x, v.y, 30, 0, TAU); ctx.fill(); }
  for (const tu of G.turrets) {
    ctx.globalAlpha = tu.t < 1 && Math.floor(tu.t * 10) % 2 ? 0.4 : 1;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite('#4f8bff'), tu.x - 30, tu.y - 30, 60, 60);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(tu.x, tu.y); ctx.rotate(tu.a || 0);
    ctx.fillStyle = '#cfe0ff'; ctx.fillRect(0, -4, 24, 8);
    ctx.fillStyle = '#4f8bff'; ctx.beginPath(); for (let k = 0; k < 6; k++) { const aa = (k / 6) * TAU; ctx.lineTo(Math.cos(aa) * 14, Math.sin(aa) * 14); } ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  if (G.timewarp > 0) { ctx.fillStyle = `rgba(80,200,255,${Math.min(0.12, G.timewarp * 0.05)})`; ctx.fillRect(0, 0, VW, VH); }
}
