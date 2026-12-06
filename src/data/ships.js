'use strict';
// ---------- Naves jogáveis (desbloqueadas com conquistas entre corridas) ----------
const SHIPS = [
  {
    id: 'navinha', name: 'Navinha', color: '#ff4545',
    desc: 'Equilibrada e confiável. A clássica.',
    perm: null, hp: 0, speed: 1, fire: 1, dmg: 1, shots: 1,
    deck: ['emp', 'missiles', 'plasma', 'shield', 'overclock'],
    unlock: null,
  },
  {
    id: 'vespa', name: 'Vespa', color: '#4f8bff',
    desc: 'Muito rápida e de tiro veloz, mas frágil.',
    perm: [2, 1, 0], hp: -1, speed: 1.2, fire: 1.35, dmg: 0.8, shots: 1,
    deck: ['overclock', 'overclock', 'missiles', 'plasma', 'emp'],
    unlock: { text: 'Alcance o Setor 3', progress: (s) => [s.stats.bestSector, 3] },
  },
  {
    id: 'bastiao', name: 'Bastião', color: '#4dff88',
    desc: 'Pesada: tiro triplo e casco grosso, porém lenta.',
    perm: [1, 0, 2], hp: 2, speed: 0.85, fire: 0.75, dmg: 0.85, shots: 3,
    deck: ['shield', 'shield', 'plasma', 'plasma', 'emp'],
    unlock: { text: 'Derrote 3 chefes', progress: (s) => [s.stats.bossKills, 3] },
  },
  {
    id: 'fenix', name: 'Fênix', color: '#ffe14a',
    desc: 'Começa com mísseis teleguiados e renasce uma vez.',
    perm: [0, 2, 1], hp: 0, speed: 1.05, fire: 1, dmg: 1, shots: 1, revive: 1, startPerks: ['missile'],
    deck: ['missiles', 'missiles', 'emp', 'repair', 'plasma'],
    unlock: { text: 'Elimine 1500 inimigos (total)', progress: (s) => [s.stats.kills, 1500] },
  },
];

function shipUnlocked(ship) { return !ship.unlock || !!SAVE.ships[ship.id]; }

// Verifica conquistas; retorna as naves recém-desbloqueadas.
function checkUnlocks() {
  const fresh = [];
  for (const s of SHIPS) {
    if (!s.unlock || SAVE.ships[s.id]) continue;
    const [cur, tgt] = s.unlock.progress(SAVE);
    if (cur >= tgt) { SAVE.ships[s.id] = true; fresh.push(s); }
  }
  return fresh;
}
