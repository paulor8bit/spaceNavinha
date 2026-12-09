'use strict';
// ---------- Cartas de poder: o jogador monta um deck; a mão tem 3 cartas que gastam energia ----------
// base: true = disponível desde o início; unlock = custo em sucata para liberar na coleção.
const CARDS = [
  { id: 'emp',       name: 'Pulso EMP',          icon: 'burst',   color: '#a46bff', cost: 3, rarity: 'common', base: true,
    desc: 'Onda que destrói as balas próximas e causa dano.', play: (p) => triggerEMP(p.x, p.y, 1) },
  { id: 'missiles',  name: 'Salva de Mísseis',   icon: 'missile', color: '#ff8a3d', cost: 2, rarity: 'common', base: true,
    desc: 'Dispara 7 mísseis teleguiados.', play: (p) => { for (let i = 0; i < 7; i++) spawnMissile(p.x, p.y, ((i - 3) / 3) * 1.3); } },
  { id: 'plasma',    name: 'Bomba de Plasma',    icon: 'boom',    color: '#ff5ad1', cost: 1, rarity: 'common', base: true,
    desc: 'Projétil lento que explode em uma grande área.', play: (p) => spawnPlasma(p) },
  { id: 'shield',    name: 'Escudo Instantâneo', icon: 'shield',  color: '#3ef2ff', cost: 2, rarity: 'common', base: true,
    desc: 'Ativa o escudo (1 carga, não acumula). Se já estiver ativo, fica invulnerável por 2s.', play: (p) => { if (p.shield >= 1) p.inv = Math.max(p.inv, 2); p.shield = 1; FX.ring(p.x, p.y, PAL.cyan, 20, 110, 0.5, 6); } },
  { id: 'overclock', name: 'Sobrecarga',         icon: 'clock',   color: '#ffe14a', cost: 1, rarity: 'common', base: true,
    desc: 'Cadência de tiro em dobro por 5 segundos.', play: (p) => { p.overclock = 5; } },
  { id: 'nova',      name: 'Nova',               icon: 'star',    color: '#ffd23e', cost: 1, rarity: 'common', unlock: 60,
    desc: 'Anel de 24 projéteis ao redor da nave.', play: (p) => { for (let i = 0; i < 24; i++) spawnPBullet(p.x, p.y, (i / 24) * TAU, 1.2); } },
  { id: 'repair',    name: 'Nanorreparo',        icon: 'plus',    color: '#4dff88', cost: 3, rarity: 'rare', unlock: 90,
    desc: 'Recupera 1 HP.', play: (p) => { p.hp = Math.min(G.stats.maxHp, p.hp + 1); FX.ring(p.x, p.y, PAL.green, 20, 100, 0.5, 6); Sound.play('heal'); } },
  { id: 'chain',     name: 'Tempestade Voltaica', icon: 'chain',  color: '#9fd8ff', cost: 2, rarity: 'rare', unlock: 100,
    desc: 'Raios saltam entre até 8 inimigos.', play: (p) => chainStorm(p) },
  { id: 'orbital',   name: 'Ataque Orbital',     icon: 'crit',    color: '#ffd23e', cost: 2, rarity: 'rare', unlock: 110,
    desc: 'Um raio do céu atinge o inimigo mais forte com dano massivo.', play: (p) => orbitalStrike(p) },
  { id: 'laser',     name: 'Canhão Laser',       icon: 'arrows',  color: '#ff4545', cost: 3, rarity: 'rare', unlock: 120,
    desc: 'Raio contínuo e perfurante à frente por 2,5 s.', play: (p) => { p.laserT = hasSyn('laserx') ? 4 : 2.5; Sound.play('laser'); } },
  { id: 'blades',    name: 'Lâminas Orbitais',   icon: 'drone',   color: '#ff6b6b', cost: 2, rarity: 'rare', unlock: 130,
    desc: 'Lâminas giram ao redor da nave por 6 s, cortando inimigos e balas.', play: (p) => { p.blades = 6; } },
  { id: 'timewarp',  name: 'Dobra Temporal',     icon: 'clock',   color: '#7fe9ff', cost: 2, rarity: 'rare', unlock: 140,
    desc: 'Balas inimigas ficam 70% mais lentas por 4 s.', play: () => { G.timewarp = 4; FX.flash('#7fe9ff', 0.25); } },
  { id: 'turret',    name: 'Torreta',            icon: 'box',     color: '#4f8bff', cost: 2, rarity: 'epic', unlock: 160,
    desc: 'Implanta uma torreta que atira sozinha por 8 s.', play: (p) => { G.turrets.push({ x: p.x + 50, y: p.y, t: 8, fireT: 0 }); } },
  { id: 'singularity', name: 'Singularidade',   icon: 'phoenix', color: '#c97bff', cost: 3, rarity: 'epic', unlock: 220,
    desc: 'Cria um buraco negro que suga e tritura inimigos e balas.', play: (p) => { G.vortices.push({ x: Math.min(p.x + 320, VW - 120), y: p.y, t: 4, tick: 0 }); Sound.play('charge'); } },
];
const CARD_BY_ID = {};
for (const c of CARDS) CARD_BY_ID[c.id] = c;

function cardUnlocked(c) { return c.base || !!(SAVE.cards && SAVE.cards[c.id]); }

// Desenho de uma carta (usado na mão, nas recompensas e na coleção).
function drawCard(ctx, c, x, y, w, h, o = {}) {
  const col = c.color, small = w < 110, r = small ? 9 : 14, pad = small ? 4 : 7;
  ctx.save();
  if (o.dim) ctx.globalAlpha *= 0.55;
  // moldura
  roundRect(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(col, 0.32)); g.addColorStop(0.5, 'rgba(14,10,36,0.95)'); g.addColorStop(1, 'rgba(8,6,22,0.98)');
  ctx.fillStyle = g; ctx.fill();
  if (o.glow) { ctx.shadowColor = col; ctx.shadowBlur = o.glow; }
  ctx.lineWidth = small ? 2 : 2.5; ctx.strokeStyle = o.locked ? '#5c5a7a' : col; ctx.stroke();
  ctx.shadowBlur = 0;
  // arte
  const ax = x + pad, ay = y + pad, aw = w - pad * 2, ah = Math.round(h * (small ? 0.6 : 0.47));
  ctx.save();
  roundRect(ctx, ax, ay, aw, ah, r - 3); ctx.clip();
  drawCardArt(ctx, c, ax, ay, aw, ah, o.locked);
  ctx.restore();
  roundRect(ctx, ax, ay, aw, ah, r - 3);
  ctx.strokeStyle = o.locked ? 'rgba(92,90,122,0.8)' : rgba(col, 0.8); ctx.lineWidth = 1.5; ctx.stroke();
  // custo de energia
  const gr = small ? 11 : 15;
  ctx.fillStyle = '#7fe9ff'; ctx.strokeStyle = '#0a0618'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + gr + 3, y + 3); ctx.lineTo(x + gr * 2 + 3, y + gr + 3); ctx.lineTo(x + gr + 3, y + gr * 2 + 3); ctx.lineTo(x + 3, y + gr + 3); ctx.closePath();
  ctx.fill(); ctx.stroke();
  txt(ctx, String(c.cost), x + gr + 3, y + gr + 4, { size: small ? 13 : 17, weight: 'bold', color: '#06101c' });
  // textos
  const ty = ay + ah;
  if (small) {
    drawLines(ctx, c.name, x + w / 2, ty + (y + h - ty) / 2, w - 8, { size: 11, weight: 'bold', lh: 1.1, valign: 'middle' });
  } else {
    let ns = Math.min(18, w / 10);
    ctx.font = `bold ${ns}px ${FONT_UI}`;
    const mw = ctx.measureText(c.name).width;
    if (mw > w - 16) ns *= (w - 16) / mw;
    txt(ctx, c.name, x + w / 2, ty + Math.max(16, h * 0.08), { size: ns, weight: 'bold', color: o.locked ? '#a8a4cc' : '#ffffff' });
    drawLines(ctx, c.desc, x + w / 2, ty + Math.max(36, h * 0.18), w - 22, { size: Math.min(14, w / 15), color: '#d6d2f5' });
  }
  if (o.key) {
    ctx.beginPath(); ctx.arc(x + w - 13, y + 13, 9, 0, TAU); ctx.fillStyle = 'rgba(8,6,24,0.8)'; ctx.fill();
    txt(ctx, o.key, x + w - 13, y + 14, { size: 11, weight: 'bold', color: '#e8e4ff' });
  }
  ctx.restore();
}
