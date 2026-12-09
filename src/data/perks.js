'use strict';
// ---------- Perks da corrida (roguelike): escolha 1 entre 3 ao fim de cada onda ----------
const PERKS = [
  { id: 'dmg',       name: 'Poder de Fogo',       icon: 'bolt',    rarity: 'common', max: 8, desc: '+20% de dano.', apply: (s) => { s.damage *= 1.2; } },
  { id: 'rate',      name: 'Gatilho Nervoso',     icon: 'clock',   rarity: 'common', max: 8, desc: '+15% de cadência de tiro.', apply: (s) => { s.fireDelay /= 1.15; } },
  { id: 'speed',     name: 'Pós-combustor',       icon: 'wing',    rarity: 'common', max: 4, desc: '+12% de velocidade da nave.', apply: (s) => { s.speed *= 1.12; } },
  { id: 'hp',        name: 'Blindagem Extra',     icon: 'heart',   rarity: 'common', max: 5, desc: '+1 HP máximo e cura total.', apply: (s, p) => { s.maxHp += 1; p.hp = s.maxHp; } },
  { id: 'magnet',    name: 'Ímã Quântico',        icon: 'magnet',  rarity: 'common', max: 3, desc: '+60% de alcance de coleta.', apply: (s) => { s.magnet *= 1.6; } },
  { id: 'velocity',  name: 'Projéteis Velozes',   icon: 'arrows',  rarity: 'common', max: 3, desc: '+30% vel. dos projéteis e +10% de dano.', apply: (s) => { s.bulletSpeed *= 1.3; s.damage *= 1.1; } },
  { id: 'greed',     name: 'Contrabandista',      icon: 'coin',    rarity: 'common', max: 3, desc: '+35% de sucata nesta corrida.', apply: (s) => { s.scrapMul += 0.35; } },
  { id: 'energy',    name: 'Capacitor',           icon: 'burst',   rarity: 'common', max: 3, desc: '+30% de recarga de energia e +1 energia máxima.', apply: (s) => { s.energyRate *= 1.3; s.energyMax += 1; } },
  { id: 'hand',      name: 'Mão Extra',           icon: 'cards',   rarity: 'epic',   max: 1, desc: '+1 carta na mão.', apply: (s) => { s.handSize += 1; Deck.fill(); } },
  { id: 'multi',     name: 'Multitiro',           icon: 'spread',  rarity: 'rare',   max: 4, desc: '+1 projétil por disparo.', apply: (s) => { s.shots += 1; } },
  { id: 'pierce',    name: 'Perfurante',          icon: 'pierce',  rarity: 'rare',   max: 3, desc: 'Projéteis atravessam +1 inimigo.', apply: (s) => { s.pierce += 1; } },
  { id: 'crit',      name: 'Olho de Águia',       icon: 'crit',    rarity: 'rare',   max: 4, desc: '+10% de chance crítica e +25% de dano crítico.', apply: (s) => { s.crit += 0.1; s.critMul += 0.25; } },
  { id: 'regen',     name: 'Escudo Regenerativo', icon: 'shield',  rarity: 'rare',   max: 3, desc: 'O escudo (1 carga) se recarrega sozinho com o tempo. Pegar de novo acelera.', apply: (s, p) => { s.shieldRegen = s.shieldRegen ? s.shieldRegen * 0.8 : 18; p.shield = 1; } },
  { id: 'rear',      name: 'Canhão Traseiro',     icon: 'rear',    rarity: 'rare',   max: 2, desc: 'Também atira para trás.', apply: (s) => { s.rear += 1; } },
  { id: 'repair',    name: 'Nanorreparo',         icon: 'plus',    rarity: 'rare',   max: 3, desc: 'Cura 1 HP ao fim de cada onda e mais drops de reparo.', apply: (s) => { s.waveHeal += 1; s.healDrop += 0.015; } },
  { id: 'missile',   name: 'Mísseis Teleguiados', icon: 'missile', rarity: 'epic',   max: 4, desc: 'Dispara mísseis que perseguem inimigos.', apply: (s) => { s.missiles += 1; } },
  { id: 'drone',     name: 'Drone Orbital',       icon: 'drone',   rarity: 'epic',   max: 3, desc: 'Um drone orbita a nave, atira e bloqueia balas.', apply: (s) => { s.drones += 1; } },
  { id: 'explosive', name: 'Munição Explosiva',   icon: 'boom',    rarity: 'epic',   max: 3, desc: 'Acertos explodem e causam dano em área.', apply: (s) => { s.explosive += 1; } },
  { id: 'chain',     name: 'Arco Voltaico',       icon: 'chain',   rarity: 'epic',   max: 3, desc: '+20% de chance de raio em cadeia ao acertar.', apply: (s) => { s.chain += 0.2; } },
  { id: 'overdrive', name: 'Sobrecarga',          icon: 'star',    rarity: 'epic',   max: 1, desc: '+40% de dano e cadência, mas -1 HP máximo.', apply: (s, p) => { s.damage *= 1.4; s.fireDelay /= 1.4; s.maxHp = Math.max(1, s.maxHp - 1); p.hp = Math.min(p.hp, s.maxHp); } },
];
const FILLER_PERKS = [
  { id: 'fullrepair', name: 'Reparo Total', icon: 'plus', rarity: 'common', max: 99, desc: 'Recupera todo o HP.', apply: (s, p) => { p.hp = s.maxHp; } },
  { id: 'cache', name: 'Cache de Sucata', icon: 'coin', rarity: 'common', max: 99, desc: '+60 de sucata agora.', apply: () => { G.scrap += 60; } },
];
const PERK_BY_ID = {};
for (const p of PERKS.concat(FILLER_PERKS)) PERK_BY_ID[p.id] = p;

function perkLevel(id) { return (G && G.perks[id]) || 0; }

function rollPerks(n, minRarity) {
  const luck = 1 + metaLvl('fortune') * 0.25;
  const wt = { common: RARITY.common.w, rare: RARITY.rare.w * luck, epic: RARITY.epic.w * luck * (1 + (G.sector - 1) * 0.15) };
  let pool = PERKS.filter((p) => perkLevel(p.id) < p.max);
  if (minRarity === 'rare') { const better = pool.filter((p) => p.rarity !== 'common'); if (better.length >= n) pool = better; }
  const out = [];
  while (out.length < n && pool.length) {
    const p = weightedPick(pool, (q) => wt[q.rarity]);
    out.push(p); pool = pool.filter((q) => q !== p);
  }
  let fi = 0;
  while (out.length < n) out.push(FILLER_PERKS[fi++ % FILLER_PERKS.length]);
  return out;
}

function applyPerk(p) {
  G.perks[p.id] = (G.perks[p.id] || 0) + 1;
  p.apply(G.stats, G.player);
  checkSynergies();
}

// ---------- Atributos da nave = nave + Hangar ----------
function buildStats(ship) {
  return {
    maxHp: Math.max(1, 5 + ship.hp + metaLvl('hull')),
    speed: 430 * ship.speed * (1 + 0.06 * metaLvl('thrust')),
    fireDelay: 0.19 / (ship.fire * (1 + 0.07 * metaLvl('trigger'))),
    damage: ship.dmg * (1 + 0.1 * metaLvl('cannons')),
    shots: ship.shots, pierce: 0, bulletSpeed: 980,
    crit: 0.05 + 0.04 * metaLvl('crit'), critMul: 2.5,
    magnet: 120 * (1 + 0.3 * metaLvl('magnet')),
    scrapMul: 1 + 0.12 * metaLvl('greed'),
    shieldStart: Math.min(1, metaLvl('shield')), shieldMax: 1, shieldRegen: 0, // escudo de 1 carga só, não acumula
    rear: 0, missiles: 0, drones: 0, explosive: 0, chain: 0,
    waveHeal: 0, healDrop: 0.025,
    energyRate: 1 + 0.15 * metaLvl('emp'), energyStart: 3 + metaLvl('emp'), energyMax: 6, handSize: 3,
    revive: metaLvl('phoenix') + (ship.revive || 0),
    rerolls: metaLvl('reroll'), choices: 3 + metaLvl('choices'),
  };
}
