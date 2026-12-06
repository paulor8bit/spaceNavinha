'use strict';
// ---------- Artes das cartas: ilustrações em pixel art geradas em baixa resolução ----------
const ART_W = 64, ART_H = 46;
const _cardArt = {};

function artRng(seed) {
  let s = 0;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Pequena nave em pixels, virada para a direita (10x7).
const ART_SHIP = ['##........', '.##.......', '.#rrww#...', '##rwwwwww#', '.#rrww#...', '.##.......', '##........'];
const ART_SHIP_COL = { '#': '#c9c5e8', r: '#ff4545', w: '#ffffff' };

const ArtP = {
  circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); },
  ring(c, x, y, r, w, col, a0 = 0, a1 = TAU) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke(); },
  line(c, pts, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); },
  poly(c, x, y, n, r0, r1, rot, col) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? r1 : r0; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fill();
  },
  ship(c, x, y, flame = true) {
    ART_SHIP.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') { c.fillStyle = ART_SHIP_COL[row[i]]; c.fillRect(x + i, y + j, 1, 1); } });
    if (flame) { c.fillStyle = '#3ef2ff'; c.fillRect(x - 3, y + 3, 3, 1); c.fillStyle = '#ffffff'; c.fillRect(x - 1, y + 3, 1, 1); }
  },
  enemy(c, x, y, col) {
    this.circ(c, x, y, 4.5, col);
    c.fillStyle = '#ffffff'; c.fillRect(x - 2, y - 1, 2, 2);
    c.fillStyle = col; c.fillRect(x + 3, y - 4, 2, 2); c.fillRect(x + 3, y + 3, 2, 2);
  },
  glow(f, x, y, r, col, a = 0.8) {
    const g = f.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    f.fillStyle = g; f.fillRect(x - r, y - r, r * 2, r * 2);
  },
};

// Cada arte desenha em "s" (sujeito: vira pixel art com contorno) e "f" (brilhos suaves).
const CARD_ARTS = {
  emp(s, f, col) {
    ArtP.glow(f, 18, 24, 30, col, 0.6);
    for (const [r, w] of [[11, 2], [18, 1.6], [25, 1.3]]) ArtP.ring(s, 18, 24, r, w, r > 20 ? '#c9a8ff' : col, -1.2, 1.2);
    ArtP.ship(s, 12, 21);
    s.fillStyle = '#ffffff'; for (const [x, y] of [[40, 10], [44, 30], [36, 38], [48, 20]]) s.fillRect(x, y, 2, 2);
  },
  missiles(s, f, col) {
    const m = (x, y) => {
      ArtP.line(f, [[x - 18, y + 12], [x, y]], 4, col);
      s.save(); s.translate(x, y); s.rotate(-0.6);
      s.fillStyle = '#e8e4ff'; s.fillRect(-6, -1.5, 9, 3);
      s.fillStyle = '#ff4545'; s.fillRect(3, -1.5, 3, 3);
      s.fillStyle = '#8a86b0'; s.fillRect(-7, -3.5, 3, 2); s.fillRect(-7, 1.5, 3, 2);
      s.fillStyle = '#ffd23e'; s.fillRect(-10, -1, 3, 2);
      s.restore();
    };
    m(18, 38); m(32, 26); m(46, 14); m(22, 18);
    ArtP.glow(f, 56, 8, 12, '#ffd23e', 0.9);
    ArtP.poly(s, 56, 8, 5, 6, 2.5, 0.3, '#ffd23e');
  },
  plasma(s, f, col) {
    ArtP.glow(f, 34, 23, 32, col, 0.9);
    ArtP.circ(s, 34, 23, 13, col);
    ArtP.circ(s, 34, 23, 9, '#ff9be6');
    ArtP.circ(s, 31, 20, 4, '#ffffff');
    ArtP.ring(s, 34, 23, 17, 1.5, '#ffb8ee', 0.4, 1.6);
    ArtP.ring(s, 34, 23, 17, 1.5, '#ffb8ee', 3.5, 4.7);
    s.fillStyle = '#ffffff'; for (const [x, y] of [[12, 10], [56, 36], [14, 36], [54, 8]]) s.fillRect(x, y, 2, 2);
  },
  shield(s, f, col) {
    ArtP.glow(f, 32, 23, 24, col, 0.45);
    f.fillStyle = rgba(col, 0.25); f.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.lineTo(32 + Math.cos(a) * 19, 23 + Math.sin(a) * 19); }
    f.fill();
    s.strokeStyle = col; s.lineWidth = 2; s.beginPath();
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU; s.lineTo(32 + Math.cos(a) * 19, 23 + Math.sin(a) * 19); }
    s.stroke();
    ArtP.ring(s, 32, 23, 13, 1, '#bff9ff', -2.4, -1.2);
    ArtP.ship(s, 27, 20);
    for (const [x, y] of [[56, 10], [58, 30]]) { ArtP.circ(s, x, y, 2, '#ff4545'); }
  },
  overclock(s, f, col) {
    ArtP.ship(s, 4, 20);
    ArtP.glow(f, 16, 23, 10, col, 1);
    ArtP.poly(s, 16, 23, 4, 5, 1.5, 0, '#ffffff');
    for (let row = -1; row <= 1; row++) for (let i = 0; i < 6; i++) {
      const x = 21 + i * 7 + (row === 0 ? 3 : 0), y = 23 + row * 6;
      s.fillStyle = i % 2 ? col : '#fff4b0'; s.fillRect(x, y - 1, 5, 2);
      f.fillStyle = rgba(col, 0.4); f.fillRect(x - 2, y - 2, 9, 4);
    }
    // raio
    ArtP.glow(f, 52, 9, 10, col, 0.8);
    s.fillStyle = col; s.beginPath(); s.moveTo(54, 2); s.lineTo(47, 11); s.lineTo(52, 11); s.lineTo(49, 18); s.lineTo(57, 8); s.lineTo(52, 8); s.closePath(); s.fill();
  },
  nova(s, f, col) {
    ArtP.glow(f, 32, 23, 30, col, 0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, x = 32 + Math.cos(a) * 18, y = 23 + Math.sin(a) * 15;
      ArtP.line(f, [[32 + Math.cos(a) * 8, 23 + Math.sin(a) * 7], [x, y]], 2, col);
      s.fillStyle = i % 2 ? '#ffffff' : col; s.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    }
    ArtP.ship(s, 27, 20);
  },
  repair(s, f, col) {
    ArtP.glow(f, 32, 23, 26, col, 0.7);
    s.fillStyle = col; s.fillRect(28, 10, 8, 26); s.fillRect(19, 19, 26, 8);
    s.fillStyle = '#c8ffd9'; s.fillRect(29, 11, 2, 10); s.fillRect(20, 20, 8, 2);
    for (const [x, y] of [[10, 10], [52, 34], [50, 10], [12, 34]]) { s.fillStyle = '#c8ffd9'; s.fillRect(x - 2, y, 5, 1); s.fillRect(x, y - 2, 1, 5); }
  },
  chain(s, f, col) {
    const pts = [[8, 36], [22, 12], [38, 30], [56, 10]];
    ArtP.enemy(s, 22, 12, '#ff3e9a'); ArtP.enemy(s, 38, 30, '#ff3e9a'); ArtP.enemy(s, 56, 10, '#ff3e9a');
    const zig = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      for (let k = 0; k <= 4; k++) zig.push([x0 + ((x1 - x0) * k) / 4 + (k % 2 ? 2 : -2), y0 + ((y1 - y0) * k) / 4 + (k % 2 ? -2 : 2)]);
    }
    ArtP.line(f, zig, 5, col);
    ArtP.line(s, zig, 1.5, '#ffffff');
    s.fillStyle = col; s.fillRect(5, 34, 5, 5);
  },
  orbital(s, f, col) {
    f.fillStyle = rgba(col, 0.45); f.fillRect(31, 0, 12, 38);
    ArtP.glow(f, 37, 36, 20, '#ff8a3d', 1);
    s.fillStyle = '#fff6c8'; s.fillRect(35, 4, 4, 30);
    s.fillStyle = '#8a86b0'; s.fillRect(31, 0, 12, 3);
    ArtP.poly(s, 37, 36, 7, 10, 4, 0.2, '#ff8a3d');
    ArtP.circ(s, 37, 36, 5, '#ffd23e');
    ArtP.ring(s, 37, 36, 14, 1, col, 0.2, 1.2); ArtP.ring(s, 37, 36, 14, 1, col, 3.3, 4.3);
    s.fillStyle = '#c9c5e8'; for (const [x, y] of [[20, 30], [54, 28], [24, 40], [50, 42]]) s.fillRect(x, y, 2, 2);
  },
  laser(s, f, col) {
    f.fillStyle = rgba(col, 0.5); f.fillRect(14, 17, 50, 14);
    s.fillStyle = col; s.fillRect(15, 20, 49, 8);
    s.fillStyle = '#ffb3b3'; s.fillRect(15, 22, 49, 4);
    s.fillStyle = '#ffffff'; s.fillRect(15, 23, 49, 2);
    ArtP.ship(s, 4, 21, false);
    ArtP.glow(f, 16, 24, 10, '#ffffff', 0.9);
    ArtP.enemy(s, 54, 10, '#4dff88'); ArtP.enemy(s, 50, 38, '#4dff88');
    s.fillStyle = '#ffd23e'; for (const [x, y] of [[40, 17], [46, 30], [58, 18]]) s.fillRect(x, y, 2, 2);
  },
  blades(s, f, col) {
    ArtP.ring(f, 32, 23, 17, 4, rgba(col, 0.35));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU - 0.5, x = 32 + Math.cos(a) * 17, y = 23 + Math.sin(a) * 15;
      ArtP.glow(f, x, y, 8, col, 0.9);
      ArtP.poly(s, x, y, 4, 7, 2, a, '#ffe0e0');
      ArtP.circ(s, x, y, 1.5, col);
    }
    ArtP.ship(s, 27, 20);
  },
  timewarp(s, f, col) {
    ArtP.glow(f, 32, 23, 28, col, 0.5);
    ArtP.circ(s, 32, 23, 14, '#0c2a3a');
    ArtP.ring(s, 32, 23, 14, 2.5, col);
    s.fillStyle = '#bff9ff';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; s.fillRect(Math.round(32 + Math.cos(a) * 11), Math.round(23 + Math.sin(a) * 11), 1, 1); }
    ArtP.line(s, [[32, 23], [32, 14]], 2, '#ffffff');
    ArtP.line(s, [[32, 23], [38, 26]], 2, '#ffffff');
    for (const [x, y] of [[8, 10], [12, 36], [56, 12], [54, 36], [6, 24]]) { ArtP.circ(s, x, y, 2.5, '#ff3e9a'); ArtP.ring(f, x, y, 4, 1.5, col); }
  },
  turret(s, f, col) {
    s.fillStyle = '#5c5a7a'; s.fillRect(20, 34, 3, 9); s.fillRect(33, 34, 3, 9); s.fillRect(26, 36, 4, 7);
    s.save(); s.translate(28, 28); s.rotate(-0.45);
    s.fillStyle = '#cfe0ff'; s.fillRect(0, -2.5, 20, 5);
    s.fillStyle = '#8a86b0'; s.fillRect(16, -3.5, 4, 7);
    s.restore();
    s.fillStyle = col; s.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s.lineTo(28 + Math.cos(a) * 9, 28 + Math.sin(a) * 9); } s.closePath(); s.fill();
    ArtP.circ(s, 28, 28, 3, '#ffffff');
    ArtP.glow(f, 47, 19, 9, '#ffffff', 0.9);
    ArtP.poly(s, 47, 19, 4, 4, 1.5, 0, '#ffffff');
    for (let i = 0; i < 3; i++) { const x = 52 + i * 5, y = 16 - i * 2.3; s.fillStyle = '#9fc2ff'; s.fillRect(x, y, 3, 2); }
  },
  singularity(s, f, col) {
    ArtP.glow(f, 32, 23, 32, col, 0.9);
    s.save(); s.translate(32, 23); s.rotate(-0.35);
    for (const [rx, ry, w, c] of [[24, 7, 2.5, '#ff7ae0'], [18, 5, 2, col], [13, 4, 1.5, '#ffd6ff']]) { s.strokeStyle = c; s.lineWidth = w; s.beginPath(); s.ellipse(0, 0, rx, ry, 0, 0, TAU); s.stroke(); }
    s.restore();
    ArtP.circ(s, 32, 23, 8, '#000000');
    ArtP.ring(s, 32, 23, 8.5, 1, '#ffffff', 3.4, 6);
    s.fillStyle = '#c9c5e8'; for (const [x, y] of [[8, 8], [54, 40], [12, 38], [58, 6], [46, 34]]) s.fillRect(x, y, 2, 2);
  },
};

function cardArt(c) {
  if (_cardArt[c.id]) return _cardArt[c.id];
  const W = ART_W, H = ART_H, rnd = artRng(c.id);
  const out = makeCanvas(W, H), o = out.getContext('2d');
  // fundo: céu escuro tingido pela cor da carta, nebulosa e estrelas
  o.fillStyle = '#07041a'; o.fillRect(0, 0, W, H);
  const g = o.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, rgba(c.color, 0.4)); g.addColorStop(1, rgba(c.color, 0.05));
  o.fillStyle = g; o.fillRect(0, 0, W, H);
  ArtP.glow(o, rnd() * W, rnd() * H, 26, c.color, 0.25);
  for (let i = 0; i < 22; i++) { o.fillStyle = rnd() < 0.3 ? '#ffffff' : 'rgba(220,215,255,0.5)'; o.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 1, 1); }
  // camadas
  const sc = makeCanvas(W, H), s = sc.getContext('2d'), fc = makeCanvas(W, H), f = fc.getContext('2d');
  (CARD_ARTS[c.id] || (() => {}))(s, f, c.color);
  // pixeliza o sujeito: alfa binário
  const d = s.getImageData(0, 0, W, H), px = d.data;
  for (let i = 3; i < px.length; i += 4) px[i] = px[i] > 110 ? 255 : 0;
  s.putImageData(d, 0, 0);
  // contorno escuro de 1 pixel
  const ol = makeCanvas(W, H), l = ol.getContext('2d');
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.drawImage(sc, dx, dy);
  l.globalCompositeOperation = 'source-in'; l.fillStyle = '#0a0618'; l.fillRect(0, 0, W, H);
  o.globalCompositeOperation = 'lighter'; o.drawImage(fc, 0, 0); o.globalCompositeOperation = 'source-over';
  o.drawImage(ol, 0, 0);
  o.drawImage(sc, 0, 0);
  _cardArt[c.id] = out;
  return out;
}

// Desenha a arte no retângulo dado, cortando para preencher (pixels nítidos).
function drawCardArt(ctx, c, x, y, w, h, locked) {
  const art = cardArt(c), k = Math.max(w / ART_W, h / ART_H);
  const sw = w / k, sh = h / k;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (locked) ctx.filter = 'grayscale(1) brightness(0.55)';
  ctx.drawImage(art, (ART_W - sw) / 2, (ART_H - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}
