'use strict';
// ---------- Atributos permanentes do Hangar (comprados com sucata entre corridas) ----------
const META = [
  { id: 'hull',     name: 'Casco Reforçado',   icon: 'heart',   color: '#ff3e9a', max: 5,  base: 50,  growth: 1.75, fx: (l) => `+${l} HP máximo` },
  { id: 'cannons',  name: 'Canhões Pesados',   icon: 'bolt',    color: '#ffe14a', max: 10, base: 40,  growth: 1.42, fx: (l) => `+${l * 10}% de dano` },
  { id: 'trigger',  name: 'Gatilho Rápido',    icon: 'clock',   color: '#3ef2ff', max: 8,  base: 45,  growth: 1.48, fx: (l) => `+${l * 7}% de cadência` },
  { id: 'thrust',   name: 'Propulsores',       icon: 'wing',    color: '#4dff88', max: 5,  base: 35,  growth: 1.5,  fx: (l) => `+${l * 6}% de velocidade` },
  { id: 'shield',   name: 'Gerador de Escudo', icon: 'shield',  color: '#7fd4ff', max: 1,  base: 90,  growth: 2.0,  fx: (l) => (l ? 'Começa a corrida com o escudo ativo' : 'Começa a corrida sem escudo') },
  { id: 'crit',     name: 'Mira Assistida',    icon: 'crit',    color: '#ff8a3d', max: 5,  base: 70,  growth: 1.6,  fx: (l) => `+${l * 4}% de chance crítica` },
  { id: 'magnet',   name: 'Ímã de Sucata',     icon: 'magnet',  color: '#ff6b6b', max: 5,  base: 30,  growth: 1.5,  fx: (l) => `+${l * 30}% de alcance de coleta` },
  { id: 'greed',    name: 'Contrato Mercenário', icon: 'coin',  color: '#ffd23e', max: 10, base: 50,  growth: 1.45, fx: (l) => `+${l * 12}% de sucata ganha` },
  { id: 'emp',      name: 'Reator de Energia', icon: 'burst',   color: '#a46bff', max: 4,  base: 60,  growth: 1.6,  fx: (l) => `+${l * 15}% de recarga de energia e começa com ${3 + l}` },
  { id: 'fortune',  name: 'Sorte Cósmica',     icon: 'clover',  color: '#4dff88', max: 5,  base: 80,  growth: 1.6,  fx: (l) => `Perks raros/épicos +${l * 25}% mais comuns` },
  { id: 'reroll',   name: 'Rerrolagem',        icon: 'dice',    color: '#b98bff', max: 3,  base: 80,  growth: 2.0,  fx: (l) => `${l} rerrolagem${l === 1 ? '' : 's'} de perks por corrida` },
  { id: 'arsenal',  name: 'Arsenal Inicial',   icon: 'box',     color: '#7fe9ff', max: 2,  base: 150, growth: 2.2,  fx: (l) => `Começa a corrida com ${l} perk${l === 1 ? '' : 's'} aleatório${l === 1 ? '' : 's'}` },
  { id: 'phoenix',  name: 'Protocolo Fênix',   icon: 'phoenix', color: '#ffb13e', max: 2,  base: 300, growth: 3.0,  fx: (l) => `Renasce ${l} vez${l === 1 ? '' : 'es'} por corrida` },
  { id: 'choices',  name: 'Matriz de Escolha', icon: 'cards',   color: '#ff3e9a', max: 1,  base: 600, growth: 1,    fx: (l) => (l ? '4 opções de perk' : '3 opções de perk') },
];

function metaCost(m, lvl) { return Math.round((m.base * Math.pow(m.growth, lvl)) / 5) * 5; }
