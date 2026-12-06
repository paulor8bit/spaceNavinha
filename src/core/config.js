'use strict';
// Resolução virtual: o lado "menor" sempre equivale a 1280x720; o outro se estende.
let VW = 1280, VH = 720, SCALE = 1, DPR = 1;
const IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

const PAL = {
  cyan: '#3ef2ff', pink: '#ff3e9a', yellow: '#ffe14a', green: '#4dff88', orange: '#ff8a3d',
  purple: '#a46bff', white: '#ffffff', red: '#ff4545', gold: '#ffd23e', blue: '#4f8bff', dark: '#07051a',
};

// Mapas: cada setor acontece em um mapa com visual, perigo e chefe próprios.
const MAPS = [
  { id: 'nebula', name: 'Nebulosa Azul', hazard: null, hazardName: 'Nenhum', desc: 'Rota tranquila, sem perigos extras.', boss: 'dread', scrapBonus: 0,
    top: '#060a24', bot: '#1b0f3d', neb: ['#2b4cff', '#8a3dff'], star: '#cfe6ff', planet: ['#58a8ff', '#141e5a'], accent: '#3ef2ff', rocks: 1 },
  { id: 'belt', name: 'Cinturão Carmesim', hazard: 'asteroids', hazardName: 'Chuva de asteroides', desc: 'Asteroides cruzam a rota. Destrua-os antes que batam em você.', boss: 'hive', scrapBonus: 0.15,
    top: '#16040f', bot: '#3d0a22', neb: ['#ff2d6a', '#ff7a2d'], star: '#ffd6e0', planet: ['#ff6a4f', '#3d0816'], accent: '#ff3e9a', rocks: 3 },
  { id: 'solar', name: 'Coroa Solar', hazard: 'flares', hazardName: 'Erupções solares', desc: 'Labaredas varrem faixas inteiras da tela. Saia da faixa marcada!', boss: 'eye', scrapBonus: 0.2,
    top: '#140a02', bot: '#3a1604', neb: ['#ffb13e', '#ff3e3e'], star: '#fff1d6', planet: ['#ffd23e', '#4d2204'], accent: '#ffb13e', rocks: 0.6 },
  { id: 'mines', name: 'Campo Minado Esmeralda', hazard: 'mines', hazardName: 'Minas flutuantes', desc: 'Minas explodem em balas quando você chega perto ou atira nelas.', boss: 'devourer', scrapBonus: 0.2,
    top: '#020f10', bot: '#06281f', neb: ['#1fffb0', '#1f8aff'], star: '#d6fff0', planet: ['#3dffb0', '#08302a'], accent: '#4dff88', rocks: 1.5 },
  { id: 'abyss', name: 'Horizonte de Eventos', hazard: 'gravity', hazardName: 'Buraco negro', desc: 'Um buraco negro puxa sua nave e entorta as balas. Não encoste no núcleo!', boss: 'queen', scrapBonus: 0.25,
    top: '#08020f', bot: '#22062f', neb: ['#c13dff', '#3d5aff'], star: '#efd6ff', planet: ['#c97bff', '#24083f'], accent: '#c97bff', rocks: 0.8 },
  { id: 'storm', name: 'Tempestade Iônica', hazard: 'storm', hazardName: 'Raios iônicos', desc: 'Raios caem nos círculos marcados. Fique fora deles!', boss: 'titan', scrapBonus: 0.25,
    top: '#020c16', bot: '#0b2a3a', neb: ['#3ef2ff', '#4f8bff'], star: '#d6f6ff', planet: ['#7fe9ff', '#082a3a'], accent: '#7fe9ff', rocks: 1 },
];
const MAP_BY_ID = {};
for (const m of MAPS) MAP_BY_ID[m.id] = m;

const RARITY = {
  common: { name: 'COMUM', color: '#7fe9ff', w: 62 },
  rare:   { name: 'RARO',  color: '#b98bff', w: 30 },
  epic:   { name: 'ÉPICO', color: '#ffb13e', w: 8 },
};
