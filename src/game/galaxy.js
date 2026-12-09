'use strict';
// ---------- Mapa do universo: sistemas estelares ligados por rotas ----------
// Cada corrida gera uma galáxia em camadas. Depois de cada chefe o jogador escolhe,
// entre os sistemas ligados ao atual, para onde viajar. Cada sistema usa um dos mapas.
const STAR_NAMES = ['Órion', 'Vega', 'Lyra', 'Draco', 'Kepler', 'Sirius', 'Altair', 'Andrômeda', 'Cygnus', 'Hydra', 'Ceti', 'Rigel', 'Polaris', 'Tau', 'Zeta', 'Antares', 'Deneb', 'Mira', 'Atlas', 'Electra', 'Nyx', 'Hélios', 'Talos', 'Lumen'];
const STAR_SUFFIX = ['Prime', 'IV', 'Nova', 'B', 'Maior', 'Menor', 'VII', 'X', 'Delta', 'Sigma', 'II', 'Ômega'];

function newGalaxy() {
  const g = { layers: [], cur: null, used: new Set() };
  const start = { layer: 0, y: 0.5, map: MAPS[0], name: 'Sol Azul', next: [], visited: true, rich: false, type: 'fight' };
  g.layers.push([start]);
  g.cur = start;
  for (let i = 0; i < 6; i++) galaxyGrow(g);
  return g;
}

function systemName(g) {
  for (let k = 0; k < 40; k++) {
    const n = pick(STAR_NAMES) + ' ' + pick(STAR_SUFFIX);
    if (!g.used.has(n)) { g.used.add(n); return n; }
  }
  return 'Sistema ' + (g.used.size + 1);
}

function galaxyGrow(g) {
  const prev = g.layers[g.layers.length - 1], L = g.layers.length;
  const m = randInt(2, 4), layer = [];
  for (let j = 0; j < m; j++) {
    const y = (j + 0.5) / m + rand(-0.06, 0.06);
    const opts = MAPS.filter((mp) => mp !== MAPS[0] || L > 2);
    // tipo do sistema: combate (setor com ondas e chefe), loja ou evento
    const r = Math.random(), type = r < 0.17 ? 'shop' : r < 0.34 ? 'event' : r < 0.43 ? 'rest' : r < 0.55 && L >= 2 ? 'elite' : 'fight';
    layer.push({ layer: L, y: clamp(y, 0.1, 0.9), map: pick(opts), name: systemName(g), next: [], visited: false, rich: type === 'fight' && Math.random() < 0.22, type });
  }
  // sempre há pelo menos um combate na camada; lojas aparecem com frequência
  if (!layer.some((n) => n.type === 'fight')) layer[randInt(0, m - 1)].type = 'fight';
  if (L % 2 === 1 && !layer.some((n) => n.type === 'shop')) { const c = layer.filter((n) => n.type !== 'fight'); if (c.length) c[0].type = 'shop'; else if (m > 2) layer[m - 1].type = 'shop'; }
  for (const n of layer) {
    if (n.type === 'fight') continue;
    n.rich = false;
    const pre = { shop: 'Estação ', event: 'Anomalia ', rest: 'Nebulosa ', elite: 'Fortaleza ' }[n.type];
    n.name = pre + n.name.split(' ')[0];
    if (n.type === 'elite') n.eliteBoss = pick(Object.keys(BOSSES).filter((k) => k !== n.map.boss));
  }
  const n = prev.length, link = (a, b) => { if (!a.next.includes(b)) a.next.push(b); };
  for (let j = 0; j < m; j++) link(prev[Math.round((j * (n - 1)) / Math.max(1, m - 1))], layer[j]);
  for (let i = 0; i < n; i++) {
    const c = Math.round((i * (m - 1)) / Math.max(1, n - 1));
    link(prev[i], layer[c]);
    if (Math.random() < 0.45 && c + 1 < m) link(prev[i], layer[c + 1]);
    else if (Math.random() < 0.3 && c > 0) link(prev[i], layer[c - 1]);
  }
  // sistemas vizinhos com mapas diferentes, quando possível
  for (const a of prev) if (a.next.length > 1 && a.next[0].map === a.next[1].map) a.next[1].map = pick(MAPS.filter((mp) => mp !== a.next[0].map));
  g.layers.push(layer);
}

// Fundo: galáxia espiral vista de cima (cache)
let _galBg = null;
function galaxyBackdrop() {
  if (_galBg) return _galBg;
  const W = 1280, H = 720, c = makeCanvas(W, H), x = c.getContext('2d'), rnd = artRng('galaxia');
  x.fillStyle = '#03020b'; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter';
  const cx = W * 0.5, cy = H * 0.52;
  const halo = x.createRadialGradient(cx, cy, 0, cx, cy, W * 0.5);
  halo.addColorStop(0, 'rgba(120,90,200,0.35)'); halo.addColorStop(0.4, 'rgba(60,40,140,0.15)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = halo; x.fillRect(0, 0, W, H);
  const cols = ['#9f7bff', '#3ef2ff', '#ff7ae0', '#ffffff', '#8ab4ff'];
  for (let arm = 0; arm < 4; arm++) {
    for (let i = 0; i < 1400; i++) {
      const t = Math.pow(rnd(), 0.8), a = arm * (TAU / 4) + t * 5.2 + (rnd() - 0.5) * 0.5;
      const r = 30 + t * W * 0.55, sp = (rnd() - 0.5) * (20 + t * 70);
      const px = cx + Math.cos(a) * r + sp, py = cy + (Math.sin(a) * r + sp) * 0.5;
      const col = cols[(rnd() * cols.length) | 0];
      x.fillStyle = rgba(col, (0.15 + rnd() * 0.5) * (1 - t * 0.6));
      const s = rnd() < 0.08 ? 2 : 1;
      x.fillRect(px, py, s, s);
      if (rnd() < 0.02) { x.globalAlpha = 0.18 * (1 - t); x.drawImage(glowSprite(col, 64), px - 14, py - 10, 28, 20); x.globalAlpha = 1; }
    }
  }
  const core = x.createRadialGradient(cx, cy, 0, cx, cy, 120);
  core.addColorStop(0, 'rgba(255,240,220,0.85)'); core.addColorStop(0.3, 'rgba(255,200,160,0.3)'); core.addColorStop(1, 'rgba(0,0,0,0)');
  x.save(); x.translate(cx, cy); x.scale(1, 0.55); x.translate(-cx, -cy);
  x.fillStyle = core; x.fillRect(cx - 140, cy - 140, 280, 280);
  x.restore();
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; x.fillRect(rnd() * W, rnd() * H, 1, 1); }
  x.globalCompositeOperation = 'source-over';
  return (_galBg = c);
}

// pequeno planeta que representa o sistema no mapa
const STOP_INFO = {
  shop: { color: '#ffd23e', title: 'LOJA ESPACIAL', desc: 'Uma estação de comércio. Gaste a sucata desta corrida em novas armas de tiro automático, cartas, aprimoramentos e reparos.' },
  rest: { color: '#4dff88', title: 'NEBULOSA DE DESCANSO', desc: 'Um lugar calmo, longe dos inimigos. Recupere a nave, treine um aprimoramento ou revise o seu deck.' },
  elite: { color: '#ff4545', title: 'COMBATE DE ELITE', desc: 'Uma nave de elite guarda este sistema. Só ela, sem ondas: vença e ganhe um aprimoramento raro e muita sucata. Não avança o setor.' },
  event: { color: '#c97bff', title: 'SINAL DESCONHECIDO', desc: 'Algo estranho foi detectado neste sistema. Pode ser sorte grande... ou uma armadilha. Você decide o que fazer quando chegar.' },
};
function drawSystem(ctx, nd, x, y, r, o = {}) {
  const m = nd.map, t = performance.now() / 1000;
  if (nd.type && nd.type !== 'fight') { // estação (loja) ou sinal desconhecido (evento)
    const info = STOP_INFO[nd.type], col = info.color;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = o.dim ? 0.15 : 0.5 + (o.pulse ? 0.3 * Math.sin(t * 5) : 0);
    ctx.drawImage(glowSprite(col, 64), x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    ctx.globalAlpha = o.dim ? 0.45 : 1; ctx.globalCompositeOperation = 'source-over';
    if (nd.type === 'rest') {
      ctx.fillStyle = 'rgba(10,40,24,0.9)'; ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, TAU); ctx.fill();
      ctx.strokeStyle = o.sel ? '#ffffff' : col; ctx.lineWidth = o.sel ? 3 : 2; ctx.stroke();
      drawIcon(ctx, 'heart', x, y, r * 0.95, col);
    } else if (nd.type === 'elite') {
      ctx.fillStyle = 'rgba(50,8,14,0.92)'; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, rr = i % 2 ? r * 0.55 : r * 1.05; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = o.sel ? '#ffffff' : col; ctx.lineWidth = o.sel ? 3 : 2; ctx.stroke();
      txt(ctx, '!', x, y + 1, { size: r * 1.1, weight: 'bold', color: col });
    } else if (nd.type === 'shop') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.6);
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2, r * 0.5, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#2a2140'; ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, TAU); ctx.fill();
      ctx.strokeStyle = o.sel ? '#ffffff' : col; ctx.lineWidth = o.sel ? 3 : 2; ctx.stroke();
      drawIcon(ctx, 'coin', x, y, r * 0.9, col);
    } else {
      ctx.fillStyle = 'rgba(40,16,60,0.9)'; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 0.4; ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = o.sel ? '#ffffff' : col; ctx.lineWidth = o.sel ? 3 : 2; ctx.stroke();
      txt(ctx, '?', x, y + 1, { size: r * 1.1, weight: 'bold', color: col });
    }
    ctx.globalAlpha = 1;
    return;
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = o.dim ? 0.15 : 0.5 + (o.pulse ? 0.3 * Math.sin(t * 5) : 0);
  ctx.drawImage(glowSprite(m.accent, 64), x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, m.planet[0]); g.addColorStop(1, m.planet[1]);
  ctx.globalAlpha = o.dim ? 0.45 : 1;
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = o.sel ? '#ffffff' : rgba(m.accent, 0.9); ctx.lineWidth = o.sel ? 3 : 1.5; ctx.stroke();
  if (m.hazard) { // anel do perigo
    ctx.strokeStyle = rgba(PAL.orange, 0.8); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.55, r * 0.45, -0.35, 0, TAU); ctx.stroke();
  }
  if (nd.rich) drawIcon(ctx, 'coin', x + r * 0.95, y - r * 0.95, 14, PAL.gold);
  ctx.globalAlpha = 1;
}

// ---------------- Tela do mapa ----------------
const GalaxyUI = {
  sel: null, t: 0,
  open() {
    const g = G.galaxy;
    while (g.layers.length < g.cur.layer + 5) galaxyGrow(g);
    this.sel = g.cur.next[0]; this.t = 0;
  },

  layout() {
    const g = G.galaxy, L0 = Math.max(0, g.cur.layer - 1), cols = 5;
    const top = 120, bottom = VH - 190, left = 90, right = VW - 90;
    const colW = (right - left) / (cols - 1);
    const pos = new Map();
    for (let L = L0; L < Math.min(g.layers.length, L0 + cols); L++) {
      for (const nd of g.layers[L]) pos.set(nd, { x: left + (L - L0) * colW, y: top + nd.y * (bottom - top) });
    }
    return pos;
  },

  draw(ctx) {
    this.t += Game.dt;
    const g = G.galaxy, pos = this.layout(), reach = g.cur.next, now = performance.now() / 1000;
    // fundo
    ctx.fillStyle = '#03020b'; ctx.fillRect(0, 0, VW, VH);
    const bg = galaxyBackdrop(), s = Math.max(VW / bg.width, VH / bg.height);
    ctx.save(); ctx.translate(VW / 2, VH / 2); ctx.rotate(now * 0.01); ctx.drawImage(bg, -bg.width * s * 0.6, -bg.height * s * 0.6, bg.width * s * 1.2, bg.height * s * 1.2); ctx.restore();
    ctx.fillStyle = 'rgba(3,2,11,0.35)'; ctx.fillRect(0, 0, VW, VH);
    const k = easeOutCubic(clamp(this.t / 0.5, 0, 1));
    txt(ctx, 'MAPA DO UNIVERSO', VW / 2, 52, { size: 34, weight: 'bold', glow: 18, glowColor: PAL.cyan, alpha: k });
    txt(ctx, (g.cur.type === 'fight' ? `Setor ${G.sector} concluído · ` : g.cur.type === 'elite' ? 'Elite derrotada · ' : '') + 'escolha o próximo sistema · sucata da corrida: ' + Math.floor(G.scrap), VW / 2, 88, { size: 15, color: '#b9b4dd', alpha: k });

    // rotas
    for (const [nd, p] of pos) {
      for (const nx of nd.next) {
        const q = pos.get(nx); if (!q) continue;
        const traveled = nd.visited && nx.visited, avail = nd === g.cur;
        ctx.strokeStyle = traveled ? rgba(PAL.cyan, 0.9) : avail ? rgba(nx === this.sel ? '#ffffff' : nx.map.accent, 0.85) : 'rgba(180,170,230,0.18)';
        ctx.lineWidth = traveled ? 3 : avail ? 2.5 : 1.5;
        if (avail) { ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 30; }
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    // sistemas
    let clicked = null;
    for (const [nd, p] of pos) {
      const isReach = reach.includes(nd), isCur = nd === g.cur;
      const r = isCur ? 20 : isReach ? 18 : 12;
      drawSystem(ctx, nd, p.x, p.y, r, { dim: !isReach && !isCur && !nd.visited, pulse: isReach, sel: nd === this.sel });
      if (isReach || isCur) txt(ctx, nd.name, p.x, p.y + r + 18, { size: 13, weight: 'bold', color: isCur ? PAL.cyan : '#ffffff', stroke: 3 });
      if (isReach) {
        const n = reach.indexOf(nd) + 1;
        if (Input.lastType !== 'touch') txt(ctx, `[${n}]`, p.x, p.y - r - 14, { size: 12, color: '#a8a4cc', stroke: 3 });
        for (const c of Input.clicks) if (dist2(c.x, c.y, p.x, p.y) < (r + 22) ** 2) clicked = nd;
        if (dist2(Input.mouse.x, Input.mouse.y, p.x, p.y) < (r + 22) ** 2 && this.sel !== nd && Input.lastType === 'mouse') { this.sel = nd; }
      }
      if (isCur) { // navinha orbitando o sistema atual
        const a = now * 1.6, sx = p.x + Math.cos(a) * 34, sy = p.y + Math.sin(a) * 18, sp = SHIP_SPRITES[SAVE.ship] || SHIP_SPRITES.navinha;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + Math.PI / 2); ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sp.img, -sp.img.width, -sp.img.height, sp.img.width * 2, sp.img.height * 2); ctx.restore(); ctx.imageSmoothingEnabled = true;
      }
    }
    if (clicked) { if (clicked === this.sel && this.t > 0.4) return this.travel(); this.sel = clicked; Sound.play('select'); }
    for (let i = 0; i < reach.length; i++) if (Input.hit('Digit' + (i + 1))) { this.sel = reach[i]; Sound.play('select'); }
    if (Input.hit('ArrowDown', 'ArrowRight', 'KeyS', 'KeyD')) { this.sel = reach[(reach.indexOf(this.sel) + 1) % reach.length]; Sound.play('click'); }
    if (Input.hit('ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA')) { this.sel = reach[(reach.indexOf(this.sel) - 1 + reach.length) % reach.length]; Sound.play('click'); }

    // painel do sistema selecionado
    const nd = this.sel, m = nd.map, b = BOSSES[m.boss];
    const pw = Math.min(900, VW - 60), ph = 150, px = VW / 2 - pw / 2, py = VH - ph - 18;
    if (nd.type && nd.type !== 'fight') {
      const info = STOP_INFO[nd.type];
      panel(ctx, px, py, pw, ph, { color: info.color });
      drawSystem(ctx, nd, px + 90, py + ph / 2, 34, { pulse: true });
      txt(ctx, nd.name, px + 190, py + 30, { size: 22, weight: 'bold', align: 'left', glow: 10, glowColor: info.color });
      txt(ctx, info.title + (nd.type === 'elite' ? '  ·  MINICHEFE: ' + BOSSES[nd.eliteBoss].name.toUpperCase() : '  ·  SEM COMBATE'), px + 190, py + 58, { size: 13, weight: 'bold', align: 'left', color: info.color });
      drawLines(ctx, info.desc, px + 190, py + 84, pw - 190 - 240, { size: 13, align: 'left', color: '#d6d2f5' });
      if (UI.button(ctx, px + pw - 214, py + ph - 76, 196, 58, 'VIAJAR', { primary: true, color: info.color, hotkey: 'Enter', icon: 'arrows' })) this.travel();
      return;
    }
    panel(ctx, px, py, pw, ph, { color: m.accent });
    mapPreview(ctx, m, px + 14, py + 14, 200, ph - 28);
    const tx = px + 232, tw = pw - 232 - 230;
    txt(ctx, nd.name, tx, py + 30, { size: 22, weight: 'bold', align: 'left', glow: 10, glowColor: m.accent });
    txt(ctx, m.name + (m.hazard ? '  ·  PERIGO: ' + m.hazardName.toUpperCase() : '  ·  SEM PERIGOS'), tx, py + 58, { size: 13, weight: 'bold', align: 'left', color: m.hazard ? PAL.orange : PAL.green });
    drawLines(ctx, m.desc, tx, py + 84, tw, { size: 13, align: 'left', color: '#d6d2f5' });
    txt(ctx, 'CHEFE: ' + b.name, tx, py + ph - 18, { size: 13, weight: 'bold', align: 'left', color: b.color });
    const bonus = Math.round((m.scrapBonus + (nd.rich ? 0.3 : 0)) * 100);
    if (bonus) txt(ctx, `+${bonus}% sucata` + (nd.rich ? ' (sistema rico)' : ''), px + pw - 130, py + 34, { size: 13, weight: 'bold', color: PAL.gold });
    if (UI.button(ctx, px + pw - 214, py + ph - 76, 196, 58, 'VIAJAR', { primary: true, color: m.accent, hotkey: 'Enter', icon: 'arrows' })) this.travel();
  },

  travel() {
    const nd = this.sel;
    nd.visited = true; G.galaxy.cur = nd;
    Sound.play('select');
    if (nd.type === 'shop' || nd.type === 'event' || nd.type === 'rest') return Stops.open(nd);
    G.scrapExtra = nd.rich ? 0.3 : 0;
    Play.chooseRoute(nd);
  },
};
