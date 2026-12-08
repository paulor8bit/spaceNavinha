'use strict';
// ---------- Modo 3D: carregamento do Three.js, modelos em voxels e texturas ----------
// Os modelos 3D são feitos a partir dos próprios sprites em pixel art do jogo:
// cada pixel vira um cubo, e o miolo da nave fica mais grosso que as bordas.

let _threeP = null;
function loadThree() {
  if (window.THREE) return Promise.resolve(true);
  if (_threeP) return _threeP;
  _threeP = new Promise((res) => {
    const s = document.createElement('script');
    s.src = 'vendor/three.min.js';
    s.onload = () => res(!!window.THREE);
    s.onerror = () => res(false);
    document.head.appendChild(s);
  });
  return _threeP;
}

// Lê um sprite numa grade de cols x rows: cada célula é [r,g,b] (0..1) ou null.
function spriteGrid(img, cols, rows, skipOutline) {
  const c = makeCanvas(cols, rows), x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.drawImage(img, 0, 0, img.width, img.height, 0, 0, cols, rows);
  let d;
  try { d = x.getImageData(0, 0, cols, rows).data; } catch (e) { return null; }
  const cells = [];
  for (let i = 0; i < cols * rows; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], a = d[i * 4 + 3];
    if (a < 128 || (skipOutline && r < 40 && g < 30 && b < 60)) cells.push(null);
    else cells.push([r / 255, g / 255, b / 255]);
  }
  return { w: cols, h: rows, cells };
}

// Constrói a malha de voxels (só faces expostas).
// Convenção 3D: frente = +Z, cima = +Y, esquerda = +X.
// mode 'top': o sprite é a vista de cima (nave do jogador; facing = 1 se olha para a direita).
// mode 'front': o sprite é a "cara" do modelo, virada para +Z, com profundidade (inimigos).
function voxelGeometry(grid, size, facing, maxT = 3, mode = 'top') {
  const { w, h, cells } = grid, at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? cells[y * w + x] : null);
  // espessura pela distância até a borda
  const thick = new Array(w * h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!at(x, y)) continue;
    let d = 1;
    while (d < maxT) {
      let ok = true;
      for (let k = -d; k <= d && ok; k++) if (!at(x + k, y - d) || !at(x + k, y + d) || !at(x - d, y + k) || !at(x + d, y + k)) ok = false;
      if (!ok) break;
      d++;
    }
    thick[y * w + x] = d;
  }
  const occ = new Set(), key = (x, y2, z) => x + ',' + y2 + ',' + z;
  const vox = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = thick[y * w + x];
    for (let k = 0; k < t; k++) { const y2 = 2 * k - (t - 1); occ.add(key(x, y2, y)); vox.push([x, y2, y, cells[y * w + x], k, t]); }
  }
  const front = mode === 'front';
  const FACES = front ? [
    { g: [1, 0, 0], n: [-1, 0, 0], s: 0.85 }, { g: [-1, 0, 0], n: [1, 0, 0], s: 0.85 },
    { g: [0, 0, 1], n: [0, -1, 0], s: 0.6 }, { g: [0, 0, -1], n: [0, 1, 0], s: 1.05 },
    { g: [0, 2, 0], n: [0, 0, 1], s: 1.1 }, { g: [0, -2, 0], n: [0, 0, -1], s: 0.7 },
  ] : [
    { g: [1, 0, 0], n: [0, 0, facing], s: 0.9 }, { g: [-1, 0, 0], n: [0, 0, -facing], s: 0.8 },
    { g: [0, 0, 1], n: [-1, 0, 0], s: 0.85 }, { g: [0, 0, -1], n: [1, 0, 0], s: 0.85 },
    { g: [0, 2, 0], n: [0, 1, 0], s: 1.08 }, { g: [0, -2, 0], n: [0, -1, 0], s: 0.55 },
  ];
  const pos = [], nor = [], col = [];
  let maxR = 0;
  for (const [gx, y2, gz, c, k, t] of vox) {
    const cx = front ? (w / 2 - (gx + 0.5)) * size : (h / 2 - (gz + 0.5)) * size;
    const cy = front ? (h / 2 - (gz + 0.5)) * size : (y2 / 2) * size;
    const cz = front ? (y2 / 2) * size : facing * (gx + 0.5 - w / 2) * size;
    maxR = Math.max(maxR, Math.hypot(cx, cy, cz));
    const layerShade = t > 1 ? 0.8 + 0.2 * (k / (t - 1)) : 1;
    for (const f of FACES) {
      if (occ.has(key(gx + f.g[0], y2 + f.g[1], gz + f.g[2]))) continue;
      const n = f.n, a = n[0] !== 0 ? [0, 1, 0] : [1, 0, 0];
      const u = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
      const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const hs = size / 2, corner = (su, sv) => [cx + (n[0] + su * u[0] + sv * v[0]) * hs, cy + (n[1] + su * u[1] + sv * v[1]) * hs, cz + (n[2] + su * u[2] + sv * v[2]) * hs];
      const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      const sh = f.s * layerShade;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(q[i][0], q[i][1], q[i][2]); nor.push(n[0], n[1], n[2]);
        col.push(Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  geo.userData.radius = maxR;
  geo.userData.palette = cells.filter(Boolean);
  return geo;
}

const _geoCache = {};
function shipGeometry(shipId) {
  const k = 'ship_' + shipId;
  if (_geoCache[k]) return _geoCache[k];
  const sp = SHIP_SPRITES[shipId] || SHIP_SPRITES.navinha;
  const grid = spriteGrid(sp.img, sp.img.width, sp.img.height, true);
  return (_geoCache[k] = grid ? voxelGeometry(grid, 0.24, 1, 5) : fallbackGeometry(2.5, '#ffffff'));
}
function enemyGeometry(key, size) {
  const k = 'en_' + key + size;
  if (_geoCache[k]) return _geoCache[k];
  const grid = IMG[key] ? spriteGrid(IMG[key], 21, 21, false) : null;
  return (_geoCache[k] = grid ? voxelGeometry(grid, size, -1, 4, 'front') : fallbackGeometry(size * 10, '#ff3e6a'));
}
function fallbackGeometry(r, color) {
  const g = new THREE.ConeGeometry(r * 0.5, r * 1.6, 6); g.rotateX(Math.PI / 2);
  const c = new THREE.Color(color), cols = [];
  for (let i = 0; i < g.attributes.position.count; i++) cols.push(c.r, c.g, c.b);
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.userData.radius = r; g.userData.palette = [[c.r, c.g, c.b]];
  return g;
}

// ---------- Texturas ----------
const _tex3 = {};
function glowTexture() {
  if (_tex3.glow) return _tex3.glow;
  const c = makeCanvas(64, 64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (_tex3.glow = new THREE.CanvasTexture(c));
}
function skyTexture(m) {
  const k = 'sky_' + m.id;
  if (_tex3[k]) return _tex3[k];
  return (_tex3[k] = new THREE.CanvasTexture(spacePainting(m, 2048, 1024, { sky: true })));
}
function planetTexture(m) {
  const k = 'pl_' + m.id;
  if (_tex3[k]) return _tex3[k];
  const W = 256, H = 128, c = makeCanvas(W, H), x = c.getContext('2d'), fbm = makeValueNoise('planet' + m.id);
  const a = hexToRgb(m.planet[0]), b = hexToRgb(m.planet[1]), img = x.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    const n = fbm((xx / W) * 8, (y / H) * 4 + fbm((xx / W) * 4, (y / H) * 4, 4, 3) * 2, 8, 5);
    const band = 0.5 + 0.5 * Math.sin((y / H) * 18 + n * 6);
    const t = clamp(n * 0.7 + band * 0.4, 0, 1), i = (y * W + xx) * 4;
    for (let k2 = 0; k2 < 3; k2++) d[i + k2] = b[k2] + (a[k2] - b[k2]) * t;
    d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return (_tex3[k] = new THREE.CanvasTexture(c));
}
function diskTexture() {
  if (_tex3.disk) return _tex3.disk;
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.08, 'rgba(255,240,220,1)'); g.addColorStop(0.3, 'rgba(255,122,224,0.85)');
  g.addColorStop(0.6, 'rgba(159,123,255,0.45)'); g.addColorStop(1, 'rgba(60,20,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return (_tex3.disk = new THREE.CanvasTexture(c));
}

// Pontos que brilham (faíscas, chamas, halos): um único draw call para milhares de partículas.
class Glow3 {
  constructor(scene, cap, size) {
    this.cap = cap; this.n = 0;
    this.p = []; // {x,y,z,vx,vy,vz,life,max,r,g,b,drag}
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    this.mesh = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, life, color, drag = 1.5) {
    if (this.p.length >= this.cap) this.p.shift();
    const c = typeof color === 'string' ? new THREE.Color(color) : color;
    this.p.push({ x, y, z, vx, vy, vz, life, max: life, r: c.r, g: c.g, b: c.b, drag });
  }
  update(dt) {
    let j = 0;
    for (const q of this.p) {
      q.life -= dt;
      if (q.life <= 0) continue;
      const k = Math.exp(-q.drag * dt);
      q.vx *= k; q.vy *= k; q.vz *= k;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      this.p[j++] = q;
    }
    this.p.length = j;
    for (let i = 0; i < j; i++) {
      const q = this.p[i], f = q.life / q.max;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 3] = q.r * f; this.col[i * 3 + 1] = q.g * f; this.col[i * 3 + 2] = q.b * f;
    }
    this.geo.setDrawRange(0, j);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
  clear() { this.p.length = 0; this.geo.setDrawRange(0, 0); }
}
