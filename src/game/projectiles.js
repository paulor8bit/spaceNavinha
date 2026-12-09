'use strict';
// ---------- Projéteis, coletáveis e Pulso EMP ----------
function spawnPBullet(x, y, ang, mul = 1, kind = 'bolt', w = null) {
  const s = G.stats, crit = Math.random() < s.crit;
  const spd = s.bulletSpeed * (kind === 'drone' ? 0.9 : 1) * (w ? w.spd : 1), sz = (w && w.size) || 1;
  G.pBullets.push({
    x, y, ang, spd, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
    dmg: s.damage * mul * (crit ? s.critMul : 1), crit,
    pierce: kind === 'drone' || kind === 'shard' ? 0 : s.pierce + ((w && w.pierce) || 0), hits: [], r: (kind === 'drone' || kind === 'shard' ? 7 : 10) * sz, kind, life: (w && w.life) || 1.6, dead: false,
    color: w && w.id !== 'blaster' ? w.color : null, size: sz, homing: (w && w.homing) || 0, wave: (w && w.wave) || 0, wt: 0,
  });
}

function spawnMissile(x, y, ang) {
  G.pBullets.push({
    x, y, ang, spd: 240, vx: 0, vy: 0, dmg: G.stats.damage * 1.8, crit: false,
    pierce: 0, hits: [], r: 11, kind: 'missile', life: 4, target: null, dead: false,
  });
}

function spawnEBullet(x, y, ang, spd, o = {}) {
  if (G.eBullets.length > 650) return;
  spd *= Director.bspd();
  G.eBullets.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: o.r || 7, color: o.color || PAL.pink, grazed: false, dead: false });
}

function nearestEnemy(x, y, maxD = 1e9, exclude) {
  let best = null, bd = maxD * maxD;
  for (const e of G.enemies) {
    if (e.dead || e.dying || e.entering || (exclude && exclude.includes(e)) || e.x > VW + 20) continue;
    const d = dist2(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function updateProjectiles(dt) {
  for (const b of G.pBullets) {
    if (b.kind === 'missile') {
      if (!b.target || b.target.dead || b.target.dying) b.target = nearestEnemy(b.x, b.y);
      if (b.target) b.ang += clamp(angleDiff(b.ang, Math.atan2(b.target.y - b.y, b.target.x - b.x)), -6 * dt, 6 * dt);
      b.spd = Math.min(b.spd + 1100 * dt, 850);
      b.vx = Math.cos(b.ang) * b.spd; b.vy = Math.sin(b.ang) * b.spd;
      FX.glow(b.x - b.vx * 0.02, b.y - b.vy * 0.02, PAL.orange, 1, 30, 0.3, 16);
    }
    if (b.homing) { // agulhas teleguiadas
      if (!b.target || b.target.dead || b.target.dying) b.target = nearestEnemy(b.x, b.y, 520);
      if (b.target) { b.ang += clamp(angleDiff(b.ang, Math.atan2(b.target.y - b.y, b.target.x - b.x)), -b.homing * dt, b.homing * dt); b.vx = Math.cos(b.ang) * b.spd; b.vy = Math.sin(b.ang) * b.spd; }
    }
    if (b.wave) { // onda: oscila de lado enquanto avança
      b.wt += dt;
      const pv = Math.cos(b.wt * 13) * 330;
      b.x -= Math.sin(b.ang) * pv * dt; b.y += Math.cos(b.ang) * pv * dt;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.kind === 'plasma') { FX.glow(b.x, b.y, '#ff5ad1', 1, 40, 0.3, 26); if (b.life <= 0) { explodePlasma(b); continue; } }
    if (b.life <= 0 || b.x > VW + 60 || b.x < -60 || b.y < -60 || b.y > VH + 60) b.dead = true;
  }
  const slow = G.timewarp > 0 ? 0.3 : 1;
  for (const b of G.eBullets) {
    b.x += b.vx * dt * slow; b.y += b.vy * dt * slow;
    if (b.x < -40 || b.x > VW + 120 || b.y < -40 || b.y > VH + 40) b.dead = true;
  }
}

function drawPBullets(ctx) {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of G.pBullets) {
    if (b.kind === 'plasma') {
      const s = 46 + Math.sin(performance.now() / 50) * 6;
      ctx.drawImage(glowSprite('#ff5ad1', 128), b.x - s, b.y - s, s * 2, s * 2);
      ctx.drawImage(glowSprite('#ffffff'), b.x - 16, b.y - 16, 32, 32);
      continue;
    }
    if (b.kind === 'charge') {
      const s = b.r * 2.2 + Math.sin(performance.now() / 40) * 4, col = b.k >= 1 ? PAL.yellow : PAL.cyan;
      ctx.drawImage(glowSprite(col, 128), b.x - s, b.y - s, s * 2, s * 2);
      ctx.drawImage(glowSprite('#ffffff'), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      continue;
    }
    if (b.kind === 'missile') {
      ctx.drawImage(glowSprite(PAL.orange), b.x - 20, b.y - 20, 40, 40);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(-9, -3, 16, 6);
      ctx.fillStyle = PAL.orange; ctx.beginPath(); ctx.moveTo(7, -3); ctx.lineTo(13, 0); ctx.lineTo(7, 3); ctx.fill();
      ctx.restore();
      continue;
    }
    const sz = b.size || 1;
    const spr = b.kind === 'drone' ? boltSprite(PAL.purple, 16, 5) : b.kind === 'shard' ? boltSprite(PAL.orange, 14, 5) : b.crit ? boltSprite(PAL.yellow, Math.round(30 * sz), Math.round(7 * sz)) : boltSprite(b.color || PAL.cyan, Math.round(28 * sz * (sz > 1.5 ? 1.8 : 1)), Math.round(6 * sz));
    if (b.homing || b.wave) { const a = b.homing ? b.ang : b.ang + Math.atan2(Math.cos(b.wt * 13) * 330, b.spd); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a); ctx.drawImage(spr, -spr.width / 2, -spr.height / 2); ctx.restore(); }
    else if (b.ang === 0) ctx.drawImage(spr, b.x - spr.width / 2, b.y - spr.height / 2);
    else { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang); ctx.drawImage(spr, -spr.width / 2, -spr.height / 2); ctx.restore(); }
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawEBullets(ctx) {
  for (const b of G.eBullets) {
    const spr = orbSprite(b.color, b.r);
    ctx.drawImage(spr, b.x - spr.width / 2, b.y - spr.height / 2);
  }
}

// ---------- Coletáveis ----------
function spawnPickup(type, x, y, value = 1) {
  G.pickups.push({ type, x, y, vx: rand(-60, 140), vy: rand(-140, 140), value, t: 0, life: 14, mag: false, dead: false, spin: rand(TAU) });
}

function dropScrap(x, y, amount) {
  while (amount > 0) {
    const v = amount >= 10 ? 5 : 1;
    spawnPickup('scrap', x + rand(-10, 10), y + rand(-10, 10), v);
    amount -= v;
  }
}

function updatePickups(dt) {
  const p = G.player, mr = G.stats.magnet;
  for (const k of G.pickups) {
    k.t += dt; k.spin += dt * 4;
    const d = Math.sqrt(dist2(k.x, k.y, p.x, p.y));
    if (!p.dead && (G.magnetAll || d < mr)) k.mag = true;
    if (k.mag && !p.dead) {
      const a = Math.atan2(p.y - k.y, p.x - k.x);
      k.vx += Math.cos(a) * 3000 * dt; k.vy += Math.sin(a) * 3000 * dt;
      const f = Math.exp(-4 * dt); k.vx *= f; k.vy *= f;
    } else {
      k.vx = damp(k.vx, -55, 2, dt); k.vy = damp(k.vy, 0, 2, dt);
    }
    k.x += k.vx * dt; k.y += k.vy * dt;
    k.y = clamp(k.y, 10, VH - 10);
    if (!p.dead && d < 36) { collectPickup(k); k.dead = true; }
    else if (k.t > k.life || k.x < -40) k.dead = true;
  }
}

function collectPickup(k) {
  const p = G.player, s = G.stats;
  switch (k.type) {
    case 'scrap': G.scrap += k.value * s.scrapMul * (1 + (G.map.scrapBonus || 0) + (G.scrapExtra || 0)); Sound.play('pickup'); FX.glow(k.x, k.y, PAL.gold, 2, 60, 0.3, 18); break;
    case 'heal':
      if (p.hp < s.maxHp) { p.hp++; FX.text(p.x, p.y - 50, '+1 HP', PAL.green, 20); } else { G.score += 200; FX.text(p.x, p.y - 50, '+200', PAL.green, 18); }
      FX.ring(p.x, p.y, PAL.green, 20, 80, 0.4, 4); Sound.play('heal'); break;
    case 'shield':
      p.shield = Math.min(s.shieldMax, p.shield + 1);
      FX.text(p.x, p.y - 50, 'ESCUDO', PAL.cyan, 20); FX.ring(p.x, p.y, PAL.cyan, 20, 100, 0.5, 4); Sound.play('shieldUp'); break;
    case 'star':
      p.star = 6; FX.text(p.x, p.y - 50, 'INVENCÍVEL!', PAL.gold, 24); FX.ring(p.x, p.y, PAL.gold, 20, 140, 0.5, 6); Sound.play('powerup'); break;
  }
}

function drawPickups(ctx) {
  for (const k of G.pickups) {
    if (k.t > k.life - 3 && Math.floor(k.t * 8) % 2 === 0) continue;
    const bob = Math.sin(k.t * 5) * 3;
    if (k.type === 'scrap') {
      const s = k.value >= 5 ? 11 : 7, sq = Math.abs(Math.cos(k.spin));
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite(PAL.gold), k.x - s * 2.2, k.y + bob - s * 2.2, s * 4.4, s * 4.4);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = k.value >= 5 ? '#fff1a8' : PAL.gold;
      ctx.beginPath(); ctx.moveTo(k.x, k.y + bob - s); ctx.lineTo(k.x + s * 0.75 * sq + 1, k.y + bob); ctx.lineTo(k.x, k.y + bob + s); ctx.lineTo(k.x - s * 0.75 * sq - 1, k.y + bob); ctx.closePath(); ctx.fill();
    } else {
      const img = k.type === 'heal' ? IMG.icHeal : k.type === 'shield' ? IMG.icArmor : IMG.icStar;
      const col = k.type === 'heal' ? PAL.green : k.type === 'shield' ? PAL.cyan : PAL.gold;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite(col), k.x - 34, k.y + bob - 34, 68, 68);
      ctx.globalCompositeOperation = 'source-over';
      if (img) { const sz = 36, ar = img.height / img.width; ctx.drawImage(img, k.x - sz / 2, k.y + bob - (sz * ar) / 2, sz, sz * ar); }
    }
  }
}

// ---------- Pulso EMP (bomba) ----------
function triggerEMP(x, y, power) {
  G.emp = { x, y, r: 0, max: 560 * power, hit: [], dmg: 10 * G.stats.damage * power };
  G.player.inv = Math.max(G.player.inv, 0.8);
  FX.flash('#b98bff', 0.35); FX.shake(0.5);
  FX.ring(x, y, PAL.purple, 10, 560 * power, 0.6, 14);
  FX.ring(x, y, '#ffffff', 10, 400 * power, 0.45, 6);
  Sound.play('bomb');
}

function updateEMP(dt) {
  const e = G.emp;
  if (!e) return;
  e.r += 1500 * dt;
  const r2 = e.r * e.r;
  for (const b of G.eBullets) {
    if (!b.dead && dist2(b.x, b.y, e.x, e.y) < r2) { b.dead = true; G.score += 5; FX.glow(b.x, b.y, PAL.purple, 1, 40, 0.3, 14); }
  }
  for (const en of G.enemies) {
    if (en.dead || en.dying || e.hit.includes(en)) continue;
    if (dist2(en.x, en.y, e.x, e.y) < r2 + en.r * en.r) { e.hit.push(en); damageEnemy(en, en.isBoss ? e.dmg * 0.6 : e.dmg, false, en.x, en.y); }
  }
  if (e.r >= e.max) G.emp = null;
}
