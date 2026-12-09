'use strict';
// ---------- Armas de tiro automático (compradas nas lojas do mapa do universo) ----------
// Cada arma muda o tiro principal: cadência (delay), dano por tiro (dmg), velocidade (spd),
// leque (fan), espalhamento (jitter), alcance (life), perfuração, curva teleguiada e onda.
const WEAPONS = [
  { id: 'blaster', name: 'Blaster', color: '#3ef2ff', price: 0,
    desc: 'O canhão padrão: tiro reto e equilibrado.', delay: 1, dmg: 1, spd: 1 },
  { id: 'vulcan', name: 'Metralhadora Vulcan', color: '#ffe14a', price: 90,
    desc: 'Cospe tiros sem parar. Cada tiro é fraco e espalha um pouco.', delay: 0.42, dmg: 0.5, spd: 1.15, jitter: 0.07, size: 0.8 },
  { id: 'scatter', name: 'Espalhador', color: '#ff8a3d', price: 100,
    desc: 'Leque de 5 tiros de curto alcance. Devastador de perto.', delay: 1.35, dmg: 0.6, spd: 0.95, fan: 5, fanAng: 0.55, life: 0.6 },
  { id: 'rail', name: 'Canhão Trilho', color: '#b98bff', price: 120,
    desc: 'Lento, mas cada disparo é enorme e atravessa várias naves.', delay: 2.3, dmg: 3.4, spd: 1.8, pierce: 3, size: 1.7 },
  { id: 'seeker', name: 'Agulhas Teleguiadas', color: '#4dff88', price: 110,
    desc: 'Tiros que fazem curva sozinhos até o inimigo mais próximo.', delay: 0.85, dmg: 0.75, spd: 0.75, homing: 4, life: 2.2 },
  { id: 'wave', name: 'Canhão de Onda', color: '#ff7ae0', price: 100,
    desc: 'Tiros ondulantes e largos que cobrem mais área e atravessam 1 nave.', delay: 1.1, dmg: 0.95, spd: 0.9, wave: 1, pierce: 1, size: 1.3 },
];
const WEAPON_BY_ID = {};
for (const w of WEAPONS) WEAPON_BY_ID[w.id] = w;
function weaponDef() { return WEAPON_BY_ID[(G && G.weapon) || 'blaster'] || WEAPONS[0]; }

// resumo curto dos números da arma em relação ao Blaster
function weaponStats(w) {
  const rate = 1 / w.delay, out = [];
  out.push(`Cadência ×${rate.toFixed(1).replace('.', ',')}`);
  out.push(`Dano ×${(w.dmg * (w.fan || 1)).toFixed(1).replace('.', ',')}${w.fan ? ' (leque)' : ''}`);
  if (w.pierce) out.push(`Atravessa ${w.pierce}`);
  if (w.homing) out.push('Teleguiado');
  if (w.life && w.life < 1) out.push('Curto alcance');
  return out.join(' · ');
}

// pequena animação do padrão de tiro (usada na loja e nos eventos)
function drawWeaponPreview(ctx, w, x, y, wd, h) {
  const t = performance.now() / 1000;
  ctx.save();
  roundRect(ctx, x, y, wd, h, 8); ctx.fillStyle = 'rgba(4,3,14,0.85)'; ctx.fill();
  ctx.clip();
  const sx = x + 22, sy = y + h / 2;
  const sp = SHIP_SPRITES[SAVE.ship] || SHIP_SPRITES.navinha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sp.img, sx - sp.img.width * 0.75, sy - sp.img.height * 0.75, sp.img.width * 1.5, sp.img.height * 1.5);
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = 'lighter';
  const period = Math.min(0.55, 0.4 * w.delay), range = (wd - 40) * Math.min(1, (w.life || 1.6) / 1.6);
  const spd = 220 * w.spd, n = Math.ceil((range / spd) / period) + 1;
  const sz = w.size || 1, spr = boltSprite(w.color, Math.round(22 * sz), Math.round(5 * sz));
  for (let k = 0; k < n; k++) {
    const age = ((t % period) + k * period);
    const d = age * spd;
    if (d > range) continue;
    const lanes = w.fan ? w.fan : 1;
    for (let j = 0; j < lanes; j++) {
      const a = w.fan ? (j / (lanes - 1) - 0.5) * w.fanAng : 0;
      let px = sx + 14 + Math.cos(a) * d, py = sy + Math.sin(a) * d;
      if (w.wave) py += Math.sin(age * 14) * 12;
      if (w.homing) py += Math.sin(k * 1.7) * Math.min(1, d / 80) * 14 * (1 - d / range);
      if (w.jitter) py += Math.sin(k * 12.9898 + Math.floor(t / period)) * d * 0.06;
      ctx.drawImage(spr, px - spr.width / 2, py - spr.height / 2);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
