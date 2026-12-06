'use strict';
// ---------- Carregamento e pré-processamento de imagens ----------
const IMG = {};
const SHIP_SPRITES = {};
const ENEMY_DIR = 'assets/images/enemies/';
const IMG_SRC = {
  ship: 'assets/images/ships/greenShip.png',
  shieldFx: 'assets/images/ships/shieldBarrier.png',
  explosion: 'assets/images/explosion.png',
  menuBg: 'assets/images/menus/mainMenu.jpg',
  red1: ENEMY_DIR + 'enemyRed1.png', red2: ENEMY_DIR + 'enemyRed2.png', red3: ENEMY_DIR + 'enemyRed3.png', red4: ENEMY_DIR + 'enemyRed4.png', red5: ENEMY_DIR + 'enemyRed5.png',
  blue2: ENEMY_DIR + 'enemyBlue2.png', blue3: ENEMY_DIR + 'enemyBlue3.png', blue4: ENEMY_DIR + 'enemyBlue4.png', blue5: ENEMY_DIR + 'enemyBlue5.png',
  black1: ENEMY_DIR + 'enemyBlack1.png', black2: ENEMY_DIR + 'enemyBlack2.png', black3: ENEMY_DIR + 'enemyBlack3.png', black4: ENEMY_DIR + 'enemyBlack4.png', black5: ENEMY_DIR + 'enemyBlack5.png',
  icHeal: 'assets/images/upgrades/HP_Bonus.png',
  icArmor: 'assets/images/upgrades/Armor_Bonus.png',
  icStar: 'assets/images/upgrades/Invencible_Bonus.png',
};
const SND_SRC = {
  explosion: 'assets/sounds/explosion.mp3', shieldDown: 'assets/sounds/end_shield.mp3', upgrade: 'assets/sounds/upgradeAdded.ogg',
  life: 'assets/sounds/life.mp3', gameOver: 'assets/sounds/game-over.mp3',
};
const ENEMY_KEYS = ['red1', 'red2', 'red3', 'red4', 'red5', 'blue2', 'blue3', 'blue4', 'blue5', 'black1', 'black2', 'black3', 'black4', 'black5'];

function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function withTimeout(p, ms) { return Promise.race([p, new Promise((r) => setTimeout(r, ms))]); }

async function loadAssets(onProgress) {
  let done = 0;
  const jobs = [];
  const tick = () => onProgress(++done / total);
  for (const k in IMG_SRC) jobs.push(() => loadImg(IMG_SRC[k]).then((i) => { IMG[k] = i; }));
  for (const k in SND_SRC) jobs.push(() => withTimeout(Sound.loadBuffer(k, SND_SRC[k]), 8000));
  if (document.fonts && document.fonts.load) {
    jobs.push(() => withTimeout(document.fonts.load('20px Orbitron').catch(() => {}), 5000));
    jobs.push(() => withTimeout(document.fonts.load('20px Guardians').catch(() => {}), 5000));
  }
  const total = jobs.length;
  await Promise.all(jobs.map((j) => j().then(tick)));
  Sound.addMusic('menu', 'assets/sounds/menu.mp3', 0.5);
  Sound.addMusic('game', 'assets/sounds/inGame.mp3', 0.4);
  processAssets();
}

function silhouette(img, color = '#ffffff') {
  const c = makeCanvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

// A nave original é pixel art gigante (4167x3168, grade 25x19). Reamostramos para a grade
// real e adicionamos um contorno escuro: fica nítida em qualquer escala.
function pixelizeShip(img) {
  const cols = 25, rows = 19;
  const small = makeCanvas(cols, rows), sx = small.getContext('2d');
  sx.imageSmoothingEnabled = false;
  sx.drawImage(img, 0, 0, img.width, img.height, 0, 0, cols, rows);
  const out = makeCanvas(cols + 2, rows + 2), ox = out.getContext('2d');
  ox.drawImage(small, 1, 1);
  const d = ox.getImageData(0, 0, out.width, out.height), p = d.data, W = out.width, H = out.height;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && p[(y * W + x) * 4 + 3] > 128;
  const mark = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (p[i + 3] > 128) { p[i + 3] = 255; continue; }
    p[i + 3] = 0;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) mark.push(i);
  }
  for (const i of mark) { p[i] = 22; p[i + 1] = 12; p[i + 2] = 44; p[i + 3] = 255; }
  ox.putImageData(d, 0, 0);
  return out;
}

function permuteColors(src, perm) {
  const c = makeCanvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2], ch = [r, g, b];
    p[i] = ch[perm[0]]; p[i + 1] = ch[perm[1]]; p[i + 2] = ch[perm[2]];
  }
  x.putImageData(d, 0, 0);
  return c;
}

function fallbackSprite(w, h, color) {
  const c = makeCanvas(w, h), x = c.getContext('2d');
  x.fillStyle = color; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, 0); x.lineTo(w * 0.7, h / 2); x.lineTo(w, h); x.fill();
  return c;
}

function safe(fn, fallback) { try { return fn(); } catch (e) { return fallback; } }

function processAssets() {
  // Ao abrir via file:// o navegador bloqueia getImageData; nesse caso usamos versões simples.
  const base = IMG.ship ? safe(() => pixelizeShip(IMG.ship), null) : null;
  const raw = base || (IMG.ship ? safe(() => { const c = makeCanvas(27, 21), x = c.getContext('2d'); x.drawImage(IMG.ship, 0, 0, IMG.ship.width, IMG.ship.height, 1, 1, 25, 19); return c; }, null) : null) || fallbackSprite(27, 21, '#fff');
  for (const s of SHIPS) {
    const img = s.perm ? safe(() => permuteColors(raw, s.perm), raw) : raw;
    SHIP_SPRITES[s.id] = { img, white: silhouette(img) };
  }
  for (const k of ENEMY_KEYS) {
    if (!IMG[k]) IMG[k] = fallbackSprite(84, 84, '#ff3e6a');
    IMG[k + 'W'] = silhouette(IMG[k]);
  }
}

// ---------- Sprites procedurais (cache) ----------
const _spr = {};
function glowSprite(color, size = 64) {
  const k = 'g' + color + size;
  if (_spr[k]) return _spr[k];
  const c = makeCanvas(size, size), x = c.getContext('2d'), h = size / 2;
  const g = x.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, rgba(color, 1)); g.addColorStop(0.22, rgba(color, 0.5)); g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return (_spr[k] = c);
}
function orbSprite(color, r) {
  const k = 'o' + color + r;
  if (_spr[k]) return _spr[k];
  const s = Math.ceil(r * 5), c = makeCanvas(s, s), x = c.getContext('2d'), h = s / 2;
  const g = x.createRadialGradient(h, h, r * 0.5, h, h, h);
  g.addColorStop(0, rgba(color, 0.7)); g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.fillStyle = color; x.beginPath(); x.arc(h, h, r, 0, TAU); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(h, h, r * 0.55, 0, TAU); x.fill();
  return (_spr[k] = c);
}
function boltSprite(color, len, th) {
  const k = 'b' + color + len + th;
  if (_spr[k]) return _spr[k];
  const pad = th * 3, c = makeCanvas(len + pad * 2, th + pad * 2), x = c.getContext('2d');
  x.shadowColor = color; x.shadowBlur = pad;
  x.fillStyle = color;
  roundRect(x, pad, pad, len, th, th / 2); x.fill();
  x.shadowBlur = 0; x.fillStyle = '#fff';
  roundRect(x, pad + len * 0.25, pad + th * 0.25, len * 0.7, th * 0.5, th / 4); x.fill();
  return (_spr[k] = c);
}
