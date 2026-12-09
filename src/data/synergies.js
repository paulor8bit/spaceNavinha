'use strict';
// ---------- Sinergias: duas peças juntas viram um efeito novo ----------
// Uma sinergia liga sozinha quando o jogador tem todos os aprimoramentos (ou a carta, com
// o prefixo "card:") da lista. Algumas mudam atributos na hora; outras são lidas no combate
// com hasSyn(id).
const SYNERGIES = [
  { id: 'frag', name: 'Mísseis de Fragmentação', color: '#ff8a3d', needs: ['missile', 'explosive'],
    desc: 'Mísseis estouram em 6 estilhaços ao acertar.' },
  { id: 'stormdrone', name: 'Drone-Raio', color: '#9fd8ff', needs: ['drone', 'chain'],
    desc: 'Todo tiro de drone solta um raio em cadeia.' },
  { id: 'critboom', name: 'Tiro Fatal', color: '#ffe14a', needs: ['crit', 'explosive'],
    desc: 'Acertos críticos causam uma grande explosão.' },
  { id: 'laserx', name: 'Laser Supremo', color: '#ff4545', needs: ['pierce', 'card:laser'],
    desc: 'O Canhão Laser dura 4 s, é mais largo e causa o dobro de dano.' },
  { id: 'fortress', name: 'Fortaleza', color: '#3ef2ff', needs: ['regen', 'hp'],
    desc: 'O escudo regenera 2× mais rápido e, ao quebrar, destrói as balas próximas.',
    apply: (s) => { if (s.shieldRegen) s.shieldRegen *= 0.5; } },
  { id: 'barrage', name: 'Barragem', color: '#ff7ae0', needs: ['multi', 'rate'],
    desc: '+1 projétil por disparo e +20% de cadência.',
    apply: (s) => { s.shots += 1; s.fireDelay /= 1.2; } },
  { id: 'sniper', name: 'Olho de Falcão', color: '#ffd23e', needs: ['crit', 'velocity'],
    desc: '+15% de chance crítica e +50% de dano crítico.',
    apply: (s) => { s.crit += 0.15; s.critMul += 0.5; } },
  { id: 'escort', name: 'Escolta', color: '#b98bff', needs: ['drone', 'rear'],
    desc: 'Ganha mais um drone orbital.',
    apply: (s) => { s.drones += 1; } },
  { id: 'midas', name: 'Toque de Midas', color: '#ffd23e', needs: ['greed', 'magnet'],
    desc: '+30% de sucata e o ímã alcança 50% mais longe.',
    apply: (s) => { s.scrapMul += 0.3; s.magnet *= 1.5; } },
  { id: 'reactor', name: 'Reator Tático', color: '#a46bff', needs: ['energy', 'hand'],
    desc: '+2 de energia máxima e +30% de recarga de energia.',
    apply: (s) => { s.energyMax += 2; s.energyRate *= 1.3; } },
];
const SYN_BY_ID = {};
for (const sy of SYNERGIES) SYN_BY_ID[sy.id] = sy;

function hasSyn(id) { return !!(G && G.syn && G.syn[id]); }
function synNeedMet(n) { return n.startsWith('card:') ? Deck.all().includes(n.slice(5)) : perkLevel(n) > 0; }
function synNeedName(n) { return n.startsWith('card:') ? 'carta ' + CARD_BY_ID[n.slice(5)].name : PERK_BY_ID[n].name; }

// liga as sinergias completas (chamado depois de pegar perk ou carta)
function checkSynergies() {
  if (!G) return;
  G.syn = G.syn || {};
  for (const sy of SYNERGIES) {
    if (G.syn[sy.id] || !sy.needs.every(synNeedMet)) continue;
    G.syn[sy.id] = true;
    if (sy.apply) sy.apply(G.stats, G.player);
    Director.banner('SINERGIA!', sy.name.toUpperCase() + ' · ' + sy.desc, sy.color, 3);
    Sound.play('unlock');
  }
}

// sinergias que este perk / carta completaria (para avisar na escolha)
function synergiesCompletedBy(need) {
  if (!G) return [];
  G.syn = G.syn || {};
  return SYNERGIES.filter((sy) => !G.syn[sy.id] && sy.needs.includes(need) && sy.needs.every((n) => n === need || synNeedMet(n)));
}
// sinergias em que o perk / carta entra, mas ainda faltam outras peças
function synergiesWith(need) {
  if (!G) return [];
  G.syn = G.syn || {};
  return SYNERGIES.filter((sy) => !G.syn[sy.id] && sy.needs.includes(need));
}

// selo "⚡ SINERGIA" desenhado em cima das opções de recompensa e da loja
function drawSynergyTag(ctx, need, x, y, w) {
  const done = synergiesCompletedBy(need);
  if (done.length) {
    const sy = done[0];
    roundRect(ctx, x + 8, y - 14, w - 16, 26, 8); ctx.fillStyle = rgba(sy.color, 0.9); ctx.fill();
    txt(ctx, '⚡ SINERGIA: ' + sy.name.toUpperCase(), x + w / 2, y - 1, { size: 11, weight: 'bold', color: '#140a26' });
    return true;
  }
  const part = synergiesWith(need);
  if (part.length) {
    const sy = part[0], miss = sy.needs.filter((n) => n !== need && !synNeedMet(n)).map(synNeedName);
    txt(ctx, '⚡ ' + sy.name + ' (falta: ' + miss.join(', ') + ')', x + w / 2, y - 1, { size: 10, weight: 'bold', color: rgba(sy.color, 0.85), stroke: 3 });
  }
  return false;
}
