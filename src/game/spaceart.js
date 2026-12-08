'use strict';
// ---------- Pinturas espaciais procedurais (fundo do 2D e céu do 3D) ----------
// Nebulosas com ruído fractal periódico na horizontal (a imagem emenda sem costura),
// faixas de poeira escura, estrelas com brilho e uma galáxia espiral distante.
const _paint = {};

function makeValueNoise(seed) {
  const rnd = artRng(seed), T = new Float32Array(512), P = new Uint16Array(512);
  for (let i = 0; i < 256; i++) { T[i] = rnd(); P[i] = i; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) { P[i + 256] = P[i]; T[i + 256] = T[i]; }
  const h = (x, y) => T[P[(P[y & 255] + x) & 255]];
  // ruído de valor 2D, periódico em x com período px
  function noise(x, y, px) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h(x0, yi), b = h(x1, yi), c = h(x0, yi + 1), d = h(x1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  return function fbm(x, y, px, oct = 5) {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let o = 0; o < oct; o++) { s += noise(x * f, y * f, px * f) * amp; norm += amp; amp *= 0.5; f *= 2; }
    return s / norm;
  };
}

const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function spacePainting(m, W, H, o = {}) {
  const key = m.id + W + 'x' + H;
  if (_paint[key]) return _paint[key];
  const rnd = artRng('sky-' + m.id + (o.sky ? '3d' : ''));
  const fbmA = makeValueNoise(m.id + 'a'), fbmB = makeValueNoise(m.id + 'b'), fbmC = makeValueNoise(m.id + 'c');
  const c0 = hexToRgb(m.neb[0]), c1 = hexToRgb(m.neb[1]), top = hexToRgb(m.top), bot = hexToRgb(m.bot);
  const acc = hexToRgb(m.accent);

  // 1) nebulosa em baixa resolução (suave), depois ampliada
  const lw = Math.ceil(W / 4), lh = Math.ceil(H / 4);
  const low = makeCanvas(lw, lh), lx = low.getContext('2d');
  const img = lx.createImageData(lw, lh), d = img.data;
  const PX = 5, sy = (PX * lh) / lw;                  // células de ruído na horizontal
  const ox = rnd() * 50, oy = rnd() * 50;
  for (let y = 0; y < lh; y++) {
    const v = y / lh, Y = v * sy;
    for (let x = 0; x < lw; x++) {
      const X = (x / lw) * PX;
      let n = fbmA(X, Y + oy, PX, 6);
      const mixc = sstep(0.35, 0.65, fbmB(X * 1.3, Y * 1.3 + ox, Math.round(PX * 1.3), 4));
      const dust = sstep(0.52, 0.72, fbmC(X * 2, Y * 2, PX * 2, 5));
      // faixa principal mais densa no meio (como uma via láctea)
      const band = o.sky ? 1 - Math.abs(v - 0.5) * 1.4 : 1 - Math.abs(v - 0.45) * 0.9;
      n = n * (0.65 + 0.55 * band);
      const cloud = sstep(0.42, 0.85, n) * (1 - dust * 0.85);
      const core = Math.pow(sstep(0.62, 0.95, n), 2) * (1 - dust);
      const i = (y * lw + x) * 4;
      for (let k = 0; k < 3; k++) {
        const base = top[k] + (bot[k] - top[k]) * v;
        const neb = c0[k] + (c1[k] - c0[k]) * mixc;
        d[i + k] = clamp(base * 0.55 + neb * cloud * 0.75 + 255 * core * 0.35 + acc[k] * core * 0.25, 0, 255);
      }
      d[i + 3] = 255;
    }
  }
  lx.putImageData(img, 0, 0);

  const out = makeCanvas(W, H), x = out.getContext('2d');
  x.imageSmoothingEnabled = true;
  // desenha três vezes deslocado para a emenda horizontal ficar perfeita após a ampliação
  for (const dx of [-W, 0, W]) x.drawImage(low, dx, 0, W, H);

  // 2) galáxia espiral distante
  const gx = W * (0.15 + rnd() * 0.7), gy = H * (o.sky ? 0.3 + rnd() * 0.4 : 0.15 + rnd() * 0.5), gs = Math.min(W, H) * (0.06 + rnd() * 0.04);
  const tilt = 0.35 + rnd() * 0.3, rot = rnd() * TAU;
  x.save(); x.translate(gx, gy); x.rotate(rot); x.scale(1, tilt);
  x.globalCompositeOperation = 'lighter';
  const core = x.createRadialGradient(0, 0, 0, 0, 0, gs * 0.5);
  core.addColorStop(0, 'rgba(255,244,220,0.9)'); core.addColorStop(1, 'rgba(255,220,180,0)');
  x.fillStyle = core; x.fillRect(-gs, -gs, gs * 2, gs * 2);
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 160; i++) {
      const t = i / 160, a = arm * Math.PI + t * 4.2, r = gs * (0.12 + t * 1.1);
      const px = Math.cos(a) * r + (rnd() - 0.5) * gs * 0.15, py = Math.sin(a) * r + (rnd() - 0.5) * gs * 0.15;
      x.fillStyle = `rgba(${170 + (rnd() * 85) | 0},${190 + (rnd() * 60) | 0},255,${0.35 * (1 - t)})`;
      x.fillRect(px, py, 1.6, 1.6);
    }
  }
  x.restore();

  // 3) estrelas
  x.globalCompositeOperation = 'lighter';
  const nStars = Math.round((W * H) / 1400);
  for (let i = 0; i < nStars; i++) {
    const sx = rnd() * W, sy2 = rnd() * H, b = Math.pow(rnd(), 3);
    const tint = rnd();
    const col = tint < 0.15 ? '255,200,170' : tint < 0.3 ? '170,200,255' : '255,255,255';
    x.fillStyle = `rgba(${col},${0.25 + b * 0.75})`;
    const s = b > 0.7 ? 2 : 1;
    x.fillRect(sx, sy2, s, s);
  }
  // estrelas brilhantes com halo e cruz de difração
  for (let i = 0; i < Math.round(W / 110); i++) {
    const sx = rnd() * W, sy2 = rnd() * H, r = 3 + rnd() * 6, col = rnd() < 0.5 ? m.star : '#ffffff';
    const g = x.createRadialGradient(sx, sy2, 0, sx, sy2, r * 3);
    g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(0.25, rgba(col, 0.3)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(sx - r * 3, sy2 - r * 3, r * 6, r * 6);
    x.strokeStyle = rgba(col, 0.55); x.lineWidth = 1;
    x.beginPath(); x.moveTo(sx - r * 4, sy2); x.lineTo(sx + r * 4, sy2); x.moveTo(sx, sy2 - r * 4); x.lineTo(sx, sy2 + r * 4); x.stroke();
    x.fillStyle = '#ffffff'; x.fillRect(sx - 1, sy2 - 1, 2, 2);
  }
  x.globalCompositeOperation = 'source-over';
  _paint[key] = out;
  return out;
}

// gera as pinturas dos mapas aos poucos, sem travar o jogo
function prewarmPaintings() {
  const list = MAPS.slice();
  const step = () => { const m = list.shift(); if (!m) return; spacePainting(m, 1280, 720); setTimeout(step, 30); };
  setTimeout(step, 50);
}
