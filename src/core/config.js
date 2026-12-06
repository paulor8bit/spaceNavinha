'use strict';
// Resolução virtual: o lado "menor" sempre equivale a 1280x720; o outro se estende.
let VW = 1280, VH = 720, SCALE = 1, DPR = 1;
const IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

const PAL = {
  cyan: '#3ef2ff', pink: '#ff3e9a', yellow: '#ffe14a', green: '#4dff88', orange: '#ff8a3d',
  purple: '#a46bff', white: '#ffffff', red: '#ff4545', gold: '#ffd23e', blue: '#4f8bff', dark: '#07051a',
};

const THEMES = [
  { name: 'Nebulosa Azul',     top: '#060a24', bot: '#1b0f3d', neb: ['#2b4cff', '#8a3dff'], star: '#cfe6ff', planet: ['#58a8ff', '#141e5a'], accent: '#3ef2ff' },
  { name: 'Cinturão Carmesim', top: '#16040f', bot: '#3d0a22', neb: ['#ff2d6a', '#ff7a2d'], star: '#ffd6e0', planet: ['#ff6a4f', '#3d0816'], accent: '#ff3e9a' },
  { name: 'Vazio Esmeralda',   top: '#020f10', bot: '#06281f', neb: ['#1fffb0', '#1f8aff'], star: '#d6fff0', planet: ['#3dffb0', '#08302a'], accent: '#4dff88' },
  { name: 'Coroa Solar',       top: '#140a02', bot: '#3a1604', neb: ['#ffb13e', '#ff3e3e'], star: '#fff1d6', planet: ['#ffd23e', '#4d2204'], accent: '#ffb13e' },
  { name: 'Abismo Violeta',    top: '#08020f', bot: '#22062f', neb: ['#c13dff', '#3d5aff'], star: '#efd6ff', planet: ['#c97bff', '#24083f'], accent: '#c97bff' },
];

const RARITY = {
  common: { name: 'COMUM', color: '#7fe9ff', w: 62 },
  rare:   { name: 'RARO',  color: '#b98bff', w: 30 },
  epic:   { name: 'ÉPICO', color: '#ffb13e', w: 8 },
};
