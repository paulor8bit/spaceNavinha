'use strict';
// ---------- Progresso permanente (localStorage) ----------
const SAVE_KEY = 'spaceNavinha.save.v2';
let SAVE = null;

function defaultSave() {
  return {
    scrap: 0,
    upgrades: {},
    ships: { navinha: true },
    cards: {},
    ship: 'navinha',
    stats: { runs: 0, kills: 0, bossKills: 0, elites: 0, bestSector: 0, bestScore: 0, bestCombo: 0, totalScrap: 0, playTime: 0 },
    settings: { autoFire: true, sfx: true, music: true, shake: true, mode3d: false, sens3d: 1, numbers: true },
  };
}

function deepMerge(t, s) {
  for (const k in s) {
    if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && t[k] && typeof t[k] === 'object') deepMerge(t[k], s[k]);
    else t[k] = s[k];
  }
}

function loadSave() {
  const d = defaultSave();
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) deepMerge(d, JSON.parse(raw)); } catch (e) { /* ignora */ }
  SAVE = d;
  // o escudo virou 1 carga só: níveis extras do Gerador de Escudo viram sucata de volta
  const sl = SAVE.upgrades.shield || 0;
  if (sl > 1) { SAVE.scrap += [0, 0, 180, 540][Math.min(3, sl)]; SAVE.upgrades.shield = 1; persist(); }
}

function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* ignora */ } }
function metaLvl(id) { return SAVE.upgrades[id] || 0; }
