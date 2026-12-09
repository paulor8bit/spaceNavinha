'use strict';
// ---------- Telas de menu: principal, hangar, naves, ajuda e fim de jogo ----------

function drawTitle(ctx, text, x, y, size, color = PAL.pink) {
  ctx.font = `${size}px ${FONT_TITLE}`;
  const mw = ctx.measureText(text).width;
  if (mw > VW * 0.86) size *= (VW * 0.86) / mw;
  const t = performance.now() / 1000, fy = y + Math.sin(t * 1.6) * 4;
  ctx.globalCompositeOperation = 'lighter';
  txt(ctx, text, x - 3, fy, { size, font: FONT_TITLE, color: rgba(PAL.cyan, 0.6) });
  txt(ctx, text, x + 3, fy, { size, font: FONT_TITLE, color: rgba(color, 0.6) });
  ctx.globalCompositeOperation = 'source-over';
  txt(ctx, text, x, fy, { size, font: FONT_TITLE, color: '#fff', glow: 28, glowColor: color });
}

function scrapBadge(ctx, x, y) {
  panel(ctx, x - 190, y - 22, 190, 44, { color: PAL.gold, r: 22 });
  drawIcon(ctx, 'coin', x - 164, y, 22, PAL.gold);
  txt(ctx, fmtNum(SAVE.scrap), x - 20, y + 1, { size: 20, weight: 'bold', align: 'right', color: PAL.gold });
}

function backButton(ctx) {
  return UI.button(ctx, 24, 22, 150, 46, 'VOLTAR', { color: '#b9b4dd', hotkey: 'Escape', size: 16 });
}

function drawShipPreview(ctx, shipId, x, y, scale, locked) {
  const sp = SHIP_SPRITES[shipId], w = sp.img.width * scale, h = sp.img.height * scale;
  const bob = Math.sin(performance.now() / 400 + x) * 5;
  if (!locked) {
    const fl = 0.8 + Math.random() * 0.4;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite(PAL.cyan), x - w * 0.45 - 40 * fl, y + bob - 16 * fl, 60 * fl, 32 * fl);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.imageSmoothingEnabled = false;
  if (locked) { ctx.globalAlpha = 0.85; ctx.drawImage(silhouetteDark(shipId), x - w / 2, y + bob - h / 2, w, h); ctx.globalAlpha = 1; }
  else ctx.drawImage(sp.img, x - w / 2, y + bob - h / 2, w, h);
  ctx.imageSmoothingEnabled = true;
}
const _dark = {};
function silhouetteDark(id) { return _dark[id] || (_dark[id] = silhouette(SHIP_SPRITES[id].img, '#1d1838')); }

// ---------------- Menu principal ----------------
// Estilo clássico: tela de título ("pressione qualquer tecla"), logo à esquerda,
// lista vertical de opções com destaque, nave em evidência à direita e rodapé com atalhos.
function drawLogoLeft(ctx, x, y, size, alpha = 1) {
  const t = performance.now() / 1000, fy = y + Math.sin(t * 1.4) * 3;
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  txt(ctx, 'SPACE', x - 3, fy, { size: size * 0.62, font: FONT_TITLE, align: 'left', color: rgba(PAL.cyan, 0.55) });
  txt(ctx, 'NAVINHA', x - 3, fy + size * 1.0, { size, font: FONT_TITLE, align: 'left', color: rgba(PAL.cyan, 0.55) });
  txt(ctx, 'SPACE', x + 3, fy, { size: size * 0.62, font: FONT_TITLE, align: 'left', color: rgba(PAL.pink, 0.55) });
  txt(ctx, 'NAVINHA', x + 3, fy + size * 1.0, { size, font: FONT_TITLE, align: 'left', color: rgba(PAL.pink, 0.55) });
  ctx.globalCompositeOperation = 'source-over';
  txt(ctx, 'SPACE', x, fy, { size: size * 0.62, font: FONT_TITLE, align: 'left', color: '#fff', glow: 22, glowColor: PAL.cyan });
  txt(ctx, 'NAVINHA', x, fy + size * 1.0, { size, font: FONT_TITLE, align: 'left', color: '#fff', glow: 26, glowColor: PAL.pink });
  ctx.globalAlpha = 1;
}

// cena de fundo dos menus: pintura espacial, planeta grande e a nave em destaque
function drawMenuScene(ctx, t, shipX = VW * 0.7) {
  Background.draw(ctx);
  // planeta com anel
  const m = MAPS[0], px = VW * 0.88, py = VH * 0.24, pr = 150;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35;
  ctx.drawImage(glowSprite(m.accent, 128), px - pr * 2, py - pr * 2, pr * 4, pr * 4);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  g.addColorStop(0, m.planet[0]); g.addColorStop(1, m.planet[1]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
  const sh = ctx.createRadialGradient(px + pr * 0.5, py + pr * 0.5, pr * 0.2, px, py, pr * 1.05);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(3,2,12,0.75)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(m.accent, 0.5); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.32, -0.3, 0, TAU); ctx.stroke();
  // nave em destaque, flutuando e inclinando
  const sx = shipX + Math.sin(t * 0.6) * 18, sy = VH * 0.55 + Math.sin(t * 0.9) * 16;
  if (Math.random() < 0.7) FX.glow(sx - 120, sy + rand(-8, 8), Math.random() < 0.5 ? PAL.cyan : PAL.blue, 1, 26, 0.5, 30, -520, rand(-20, 20));
  FX.drawAbove(ctx);
  const sp = SHIP_SPRITES[SAVE.ship] || SHIP_SPRITES.navinha, sc = 7, w = sp.img.width * sc, h = sp.img.height * sc;
  const fl = 0.8 + Math.random() * 0.4;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glowSprite(PAL.cyan, 128), sx - w * 0.5 - 90 * fl, sy - 40 * fl, 130 * fl, 80 * fl);
  ctx.drawImage(glowSprite('#ffffff'), sx - w * 0.5 - 30 * fl, sy - 14, 50 * fl, 28);
  ctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(t * 0.9) * 0.05);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(sp.img, -w / 2, -h / 2, w, h); ctx.imageSmoothingEnabled = true;
  ctx.restore();
  Background.drawForeground(ctx);
  Background.drawVignette(ctx);
}

const MenuScreen = {
  t: 0, sel: 0, started: false, titleT: 0,
  enter() {
    this.t = 0; UI.resetFocus(); Sound.playMusic('menu');
    Background.setTheme(MAPS[0], true); Background.warpTarget = 0; Background.speedMul = 1; Background.camTarget = 0; Background.cruise = 1;
  },
  items() {
    const st = SAVE.settings, sh = SHIPS.find((s) => s.id === SAVE.ship);
    const affordable = META.some((m) => metaLvl(m.id) < m.max && SAVE.scrap >= metaCost(m, metaLvl(m.id)));
    const newCard = CARDS.some((c) => !cardUnlocked(c) && SAVE.scrap >= c.unlock);
    return [
      { label: 'JOGAR', info: st.mode3d ? 'Nova corrida · modo 3D (experimental)' : 'Nova corrida · modo 2D', go: () => Trans.go(startRun) },
      { label: 'HANGAR', info: affordable ? 'Há melhorias que você pode comprar!' : 'Atributos permanentes da nave', badge: affordable, go: () => Trans.go(() => Game.set('hangar')) },
      { label: 'NAVES', info: `Selecionada: ${sh ? sh.name : ''}`, go: () => Trans.go(() => Game.set('ships')) },
      { label: 'CARTAS', info: newCard ? 'Há cartas para liberar!' : `${CARDS.filter(cardUnlocked).length}/${CARDS.length} cartas liberadas`, badge: newCard, go: () => Trans.go(() => Game.set('cards')) },
      { label: 'OPÇÕES', info: 'Som, controles, tela cheia e modo 2D/3D', go: () => Trans.go(() => Game.set('options')) },
      { label: 'COMO JOGAR', info: 'Controles, mapa do universo, cartas e sinergias', go: () => Trans.go(() => Game.set('help')) },
    ];
  },
  update(dt) {
    this.t += dt; Background.update(dt); FX.update(dt);
    if (!this.started) {
      this.titleT += dt;
      if (this.titleT > 0.6 && (Input.pressed.size || Input.clicks.length)) { this.started = true; this.t = 0; Sound.play('select'); FX.flash('#ffffff', 0.25); }
      return;
    }
    const items = this.items(), n = items.length;
    if (Input.hit('ArrowDown', 'KeyS')) { this.sel = (this.sel + 1) % n; Sound.play('click'); }
    if (Input.hit('ArrowUp', 'KeyW')) { this.sel = (this.sel - 1 + n) % n; Sound.play('click'); }
    if (Input.hit('Enter', 'Space')) { Sound.play('select'); items[this.sel].go(); }
    for (let i = 0; i < n; i++) {
      const r = this.itemRect(i);
      if (Input.lastType === 'mouse' && UI.inside(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h) && this.sel !== i) { this.sel = i; Sound.play('click'); }
      for (const c of Input.clicks) if (UI.inside(c.x, c.y, r.x, r.y, r.w, r.h) && UI.inside(c.sx, c.sy, r.x, r.y, r.w, r.h)) { this.sel = i; Sound.play('select'); items[i].go(); }
    }
  },
  itemRect(i) { return { x: 70, y: 274 + i * 52, w: 440, h: 46 }; },

  draw(ctx) {
    if (!this.started) return this.drawTitleScreen(ctx);
    drawMenuScene(ctx, this.t);
    // faixa escura à esquerda para leitura
    const g = ctx.createLinearGradient(0, 0, VW * 0.6, 0);
    g.addColorStop(0, 'rgba(3,2,12,0.88)'); g.addColorStop(0.6, 'rgba(3,2,12,0.45)'); g.addColorStop(1, 'rgba(3,2,12,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW * 0.6, VH);

    const k = easeOutCubic(Math.min(1, this.t / 0.8));
    drawLogoLeft(ctx, 70 - (1 - k) * 60, 74, 88, k);
    ctx.globalAlpha = k;
    ctx.fillStyle = PAL.cyan; ctx.fillRect(74, 228, 46, 3);
    txt(ctx, 'ROGUELIKE ESPACIAL', 132, 230, { size: 15, weight: 'bold', align: 'left', color: PAL.cyan });
    ctx.globalAlpha = 1;

    const items = this.items();
    items.forEach((it, i) => {
      const r = this.itemRect(i), on = i === this.sel;
      const e = easeOutCubic(clamp((this.t - 0.15 - i * 0.07) / 0.45, 0, 1));
      const cy = r.y + r.h / 2, x = r.x + (1 - e) * -80 + (on ? 14 : 0);
      ctx.globalAlpha = e;
      if (on) {
        const hg = ctx.createLinearGradient(r.x - 20, 0, r.x + r.w, 0);
        hg.addColorStop(0, rgba(PAL.cyan, 0.38)); hg.addColorStop(0.7, rgba(PAL.cyan, 0.08)); hg.addColorStop(1, rgba(PAL.cyan, 0));
        ctx.fillStyle = hg; ctx.fillRect(r.x - 20, r.y, r.w + 20, r.h);
        ctx.fillStyle = PAL.cyan; ctx.fillRect(r.x - 20, r.y, 4, r.h);
        const ax = r.x - 4 + Math.sin(this.t * 6) * 3;
        ctx.beginPath(); ctx.moveTo(ax, cy - 8); ctx.lineTo(ax + 10, cy); ctx.lineTo(ax, cy + 8); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
      }
      txt(ctx, it.label, x + 18, cy + 1, { size: on ? 32 : 27, weight: 'bold', align: 'left', color: on ? '#ffffff' : '#9e99c8', glow: on ? 14 : 0, glowColor: PAL.cyan });
      if (it.badge) { ctx.beginPath(); ctx.arc(x + 18 + (on ? 200 : 170), cy - 10, 5, 0, TAU); ctx.fillStyle = PAL.gold; ctx.fill(); }
      ctx.globalAlpha = 1;
    });
    // descrição do item selecionado
    const sel = items[this.sel], ly = this.itemRect(items.length - 1).y + 84;
    ctx.fillStyle = rgba(PAL.cyan, 0.5); ctx.fillRect(74, ly - 18, 300, 1);
    txt(ctx, sel.info, 74, ly + 4, { size: 15, align: 'left', color: '#d6d2f5' });

    // canto superior direito: sucata e recordes
    scrapBadge(ctx, VW - 24, 44);
    const s = SAVE.stats;
    if (s.runs > 0) {
      txt(ctx, `RECORDE ${fmtNum(s.bestScore)}`, VW - 26, 92, { size: 14, weight: 'bold', align: 'right', color: '#ffffff', stroke: 3 });
      txt(ctx, `Melhor setor ${s.bestSector} · ${s.runs} corrida${s.runs === 1 ? '' : 's'}`, VW - 26, 112, { size: 12, align: 'right', color: '#b9b4dd', stroke: 3 });
    }
    // rodapé com atalhos
    ctx.fillStyle = 'rgba(3,2,12,0.7)'; ctx.fillRect(0, VH - 40, VW, 40);
    ctx.fillStyle = rgba(PAL.cyan, 0.35); ctx.fillRect(0, VH - 40, VW, 1);
    const hint = Input.lastType === 'touch' ? 'Toque numa opção para selecionar' : '↑ ↓  Navegar      ENTER  Selecionar      Mouse: passe e clique';
    txt(ctx, hint, 28, VH - 19, { size: 13, align: 'left', color: '#b9b4dd' });
    txt(ctx, 'v3.0  ·  Feito com carinho por Paulinho :)', VW - 24, VH - 19, { size: 12, align: 'right', color: '#8884aa' });
  },

  drawTitleScreen(ctx) {
    drawMenuScene(ctx, this.titleT, VW * 0.5);
    ctx.fillStyle = 'rgba(3,2,12,0.35)'; ctx.fillRect(0, 0, VW, VH);
    const k = easeOutCubic(Math.min(1, this.titleT / 1.2));
    drawTitle(ctx, 'Space Navinha', VW / 2, 120 + (1 - k) * -40, 104);
    txt(ctx, 'ROGUELIKE ESPACIAL', VW / 2, 200, { size: 18, weight: 'bold', color: PAL.cyan, alpha: k, glow: 12 });
    const a = 0.45 + 0.55 * Math.abs(Math.sin(this.titleT * 2.2));
    txt(ctx, Input.lastType === 'touch' ? 'TOQUE PARA COMEÇAR' : 'PRESSIONE QUALQUER TECLA', VW / 2, VH - 110, { size: 22, weight: 'bold', alpha: a * k, glow: 14, glowColor: PAL.cyan, stroke: 4 });
    txt(ctx, 'v3.0  ·  Feito com carinho por Paulinho :)', VW / 2, VH - 30, { size: 12, color: '#8884aa', alpha: k });
  },
};

// ---------------- Opções ----------------
const OptionsScreen = {
  sel: 0, t: 0,
  enter() { this.sel = 0; this.t = 0; UI.resetFocus(); },
  rows() {
    const st = SAVE.settings, yes = (v) => (v ? 'SIM' : 'NÃO');
    const flip = (k) => () => { st[k] = !st[k]; };
    return [
      { label: 'Modo de jogo', value: st.mode3d ? '3D (EXPERIMENTAL)' : '2D', color: st.mode3d ? PAL.orange : PAL.cyan, act: flip('mode3d'), info: st.mode3d ? 'Voo livre 360° com mira assistida e mapa 3D do setor.' : 'O modo clássico de nave com rolagem lateral.' },
      { label: 'Sensibilidade 3D', value: ['BAIXA', 'MÉDIA', 'ALTA'][st.sens3d ?? 1], off: !st.mode3d, act: (d) => { st.sens3d = ((st.sens3d ?? 1) + (d || 1) + 3) % 3; }, info: 'Velocidade com que a nave gira no modo 3D.' },
      { label: 'Tiro automático', value: yes(st.autoFire), act: flip('autoFire'), info: 'Desligado: atire segurando Espaço (no celular é sempre automático).' },
      { label: 'Efeitos sonoros', value: yes(st.sfx), act: flip('sfx'), info: 'Tiros, explosões e avisos.' },
      { label: 'Música', value: yes(st.music), act: () => { st.music = !st.music; if (st.music) Sound.resumeMusic(); else Sound.pauseMusic(); }, info: 'Trilha sonora do menu e das fases.' },
      { label: 'Tremor de tela', value: yes(st.shake), act: flip('shake'), info: 'A tela treme com explosões e impactos.' },
      { label: 'Números de dano', value: yes(st.numbers), act: flip('numbers'), info: 'Mostra quanto dano cada tiro causa.' },
      { label: 'Tela cheia', value: document.fullscreenElement ? 'SIM' : 'NÃO', act: toggleFullscreen, info: 'No celular, também trava a tela deitada.' },
      { label: 'VOLTAR', back: true, act: () => Trans.go(() => Game.set('menu')), info: '' },
    ];
  },
  rowRect(i) { return { x: VW / 2 - 330, y: 150 + i * 54, w: 660, h: 46 }; },
  update(dt) {
    this.t += dt; Background.update(dt); FX.update(dt);
    const rows = this.rows(), n = rows.length;
    const step = (d) => { let i = this.sel; do { i = (i + d + n) % n; } while (rows[i].off); this.sel = i; Sound.play('click'); };
    if (Input.hit('ArrowDown', 'KeyS')) step(1);
    if (Input.hit('ArrowUp', 'KeyW')) step(-1);
    const r = rows[this.sel];
    const use = (row, d) => { if (row.off) { Sound.play('deny'); return; } Sound.play('select'); row.act(d); persist(); };
    if (Input.hit('Enter', 'Space')) use(r, 1);
    if (!r.back && Input.hit('ArrowRight', 'KeyD')) use(r, 1);
    if (!r.back && Input.hit('ArrowLeft', 'KeyA')) use(r, -1);
    if (Input.hit('Escape')) { Trans.go(() => Game.set('menu')); return; }
    rows.forEach((row, i) => {
      const q = this.rowRect(i);
      if (Input.lastType === 'mouse' && !row.off && UI.inside(Input.mouse.x, Input.mouse.y, q.x, q.y, q.w, q.h) && this.sel !== i) this.sel = i;
      for (const c of Input.clicks) if (UI.inside(c.x, c.y, q.x, q.y, q.w, q.h) && UI.inside(c.sx, c.sy, q.x, q.y, q.w, q.h)) { this.sel = i; use(row, 1); }
    });
  },
  draw(ctx) {
    drawMenuScene(ctx, performance.now() / 1000, VW * 0.82);
    ctx.fillStyle = 'rgba(3,2,12,0.72)'; ctx.fillRect(0, 0, VW, VH);
    txt(ctx, 'OPÇÕES', VW / 2, 80, { size: 44, weight: 'bold', glow: 18, glowColor: PAL.cyan });
    const rows = this.rows();
    rows.forEach((row, i) => {
      const q = this.rowRect(i), on = i === this.sel, cy = q.y + q.h / 2;
      if (on) {
        const hg = ctx.createLinearGradient(q.x, 0, q.x + q.w, 0);
        hg.addColorStop(0, rgba(PAL.cyan, 0.05)); hg.addColorStop(0.5, rgba(PAL.cyan, 0.25)); hg.addColorStop(1, rgba(PAL.cyan, 0.05));
        ctx.fillStyle = hg; ctx.fillRect(q.x, q.y, q.w, q.h);
        ctx.fillStyle = PAL.cyan; ctx.fillRect(q.x, q.y + q.h - 2, q.w, 2);
      } else { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(q.x, q.y, q.w, q.h); }
      const a = row.off ? 0.35 : 1;
      if (row.back) { txt(ctx, row.label, VW / 2, cy + 1, { size: on ? 22 : 20, weight: 'bold', color: on ? '#fff' : '#b9b4dd' }); return; }
      txt(ctx, row.label, q.x + 24, cy + 1, { size: 19, weight: 'bold', align: 'left', color: on ? '#fff' : '#c9c5ea', alpha: a });
      const vc = row.color || (row.value === 'NÃO' ? '#8a88a8' : PAL.cyan);
      txt(ctx, (on && !row.off ? '◀  ' : '') + row.value + (on && !row.off ? '  ▶' : ''), q.x + q.w - 24, cy + 1, { size: 17, weight: 'bold', align: 'right', color: vc, alpha: a });
    });
    const info = rows[this.sel].info;
    if (info) txt(ctx, info, VW / 2, VH - 70, { size: 15, color: '#d6d2f5' });
    ctx.fillStyle = 'rgba(3,2,12,0.7)'; ctx.fillRect(0, VH - 40, VW, 40);
    txt(ctx, Input.lastType === 'touch' ? 'Toque numa opção para mudar' : '↑ ↓  Navegar      ← →  Mudar      ENTER  Selecionar      ESC  Voltar', 28, VH - 19, { size: 13, align: 'left', color: '#b9b4dd' });
  },
};

// inicia a corrida no modo escolhido nas opções (2D é o padrão; 3D é experimental)
function startRun() {
  if (SAVE.settings.mode3d) Play3D.launch();
  else { Play.start(); Game.set('play'); }
}

function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req) {
    const p = req.call(el);
    if (p && p.then) p.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {});
  }
}

// ---------------- Hangar (atributos permanentes) ----------------
const HangarScreen = {
  scroll: 0, bought: null,
  enter() { UI.resetFocus(); this.scroll = 0; },
  update(dt) { Background.update(dt); FX.update(dt); },
  draw(ctx) {
    Background.draw(ctx);
    ctx.fillStyle = 'rgba(5,3,16,0.55)'; ctx.fillRect(0, 0, VW, VH);
    if (backButton(ctx)) Trans.go(() => Game.set('menu'));
    txt(ctx, 'HANGAR', VW / 2, 46, { size: 44, font: FONT_TITLE, glow: 18, glowColor: PAL.cyan });
    txt(ctx, 'Gaste sucata para melhorar sua nave para sempre', VW / 2, 86, { size: 15, color: '#b9b4dd' });
    scrapBadge(ctx, VW - 24, 46);

    const cols = VW >= 1500 ? 5 : 4, gap = 12;
    const cw = Math.min(290, (VW - 60 - gap * (cols - 1)) / cols), ch = 138;
    const rows = Math.ceil(META.length / cols);
    const gridW = cols * cw + (cols - 1) * gap, x0 = VW / 2 - gridW / 2, top = 108;
    const contentH = rows * (ch + gap), maxScroll = Math.max(0, contentH - (VH - top - 16));
    this.scroll = clamp(this.scroll + Input.wheel * 0.6, 0, maxScroll);
    for (const p of Input.pointers.values()) if (p.type !== 'mouse' && p.lastY != null) this.scroll = clamp(this.scroll - (p.y - p.lastY), 0, maxScroll);
    for (const p of Input.pointers.values()) p.lastY = p.y;

    ctx.save();
    ctx.beginPath(); ctx.rect(0, top - 6, VW, VH - top + 6); ctx.clip();
    META.forEach((m, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const x = x0 + c * (cw + gap), y = top + r * (ch + gap) - this.scroll;
      const lvl = metaLvl(m.id), maxed = lvl >= m.max, cost = metaCost(m, lvl), can = !maxed && SAVE.scrap >= cost;
      const flash = this.bought && this.bought.id === m.id ? Math.max(0, 1 - (performance.now() - this.bought.t) / 500) : 0;
      panel(ctx, x, y, cw, ch, { color: m.color, glow: flash * 30, fill: flash ? rgba(m.color, 0.15 + flash * 0.3) : 'rgba(12,9,34,0.85)' });
      ctx.beginPath(); ctx.arc(x + 34, y + 36, 22, 0, TAU); ctx.fillStyle = rgba(m.color, 0.15); ctx.fill();
      drawIcon(ctx, m.icon, x + 34, y + 36, 26, m.color);
      txt(ctx, m.name, x + 64, y + 26, { size: cw < 260 ? 13 : 15, align: 'left', weight: 'bold' });
      // pips de nível
      const pw = Math.min(14, (cw - 80) / m.max - 3);
      for (let k = 0; k < m.max; k++) {
        roundRect(ctx, x + 64 + k * (pw + 3), y + 42, pw, 7, 2);
        ctx.fillStyle = k < lvl ? m.color : 'rgba(255,255,255,0.12)'; ctx.fill();
      }
      const cur = lvl ? m.fx(lvl) : 'Nenhum bônus ainda';
      drawLines(ctx, maxed ? m.fx(lvl) : `Próximo: ${m.fx(lvl + 1)}`, x + 14, y + 66, cw - 28, { size: 12, align: 'left', color: '#d6d2f5', lh: 1.3 });
      const bw = 116, bh = 32, bx = x + cw - bw - 10, by = y + ch - bh - 10;
      if (!maxed && lvl) drawLines(ctx, `Atual: ${cur}`, x + 14, by + 10, cw - bw - 34, { size: 10, align: 'left', color: '#8884aa', lh: 1.2 });
      if (maxed) txt(ctx, 'MÁXIMO', bx + bw / 2, by + bh / 2, { size: 14, weight: 'bold', color: m.color });
      else if (UI.button(ctx, bx, by, bw, bh, fmtNum(cost), { icon: 'coin', iconColor: PAL.gold, color: can ? PAL.gold : '#5c5a7a', disabled: !can, size: 14, sound: 'buy' })) {
        SAVE.scrap -= cost; SAVE.upgrades[m.id] = lvl + 1; persist();
        this.bought = { id: m.id, t: performance.now() };
        FX.spark(x + cw / 2, y + ch / 2, m.color, 24, 400, 0.6, 2);
        FX.ring(x + 34, y + 36, m.color, 10, 80, 0.5, 4);
      }
    });
    ctx.restore();
    FX.drawAbove(ctx);
  },
};

// ---------------- Seleção de naves ----------------
const ShipsScreen = {
  enter() { UI.resetFocus(); },
  update(dt) { Background.update(dt); FX.update(dt); },
  draw(ctx) {
    Background.draw(ctx);
    ctx.fillStyle = 'rgba(5,3,16,0.5)'; ctx.fillRect(0, 0, VW, VH);
    if (backButton(ctx)) Trans.go(() => Game.set('menu'));
    txt(ctx, 'NAVES', VW / 2, 46, { size: 44, font: FONT_TITLE, glow: 18, glowColor: PAL.pink });
    txt(ctx, 'Desbloqueie novas naves cumprindo conquistas nas corridas', VW / 2, 86, { size: 15, color: '#b9b4dd' });
    const n = SHIPS.length, gap = 18, cw = Math.min(300, (VW - 60 - gap * (n - 1)) / n), ch = Math.min(540, VH - 140);
    const x0 = VW / 2 - (n * cw + (n - 1) * gap) / 2, y = 118;
    SHIPS.forEach((s, i) => {
      const x = x0 + i * (cw + gap), un = shipUnlocked(s), sel = SAVE.ship === s.id;
      panel(ctx, x, y, cw, ch, { color: sel ? PAL.gold : un ? s.color : '#5c5a7a', glow: sel ? 22 : 0, lw: sel ? 3 : 2 });
      drawShipPreview(ctx, s.id, x + cw / 2, y + 95, Math.min(5, cw / 50), !un);
      if (!un) drawIcon(ctx, 'lock', x + cw / 2, y + 95, 40, '#b9b4dd');
      txt(ctx, s.name.toUpperCase(), x + cw / 2, y + 180, { size: 22, weight: 'bold', color: un ? '#fff' : '#8884aa' });
      drawLines(ctx, s.desc, x + cw / 2, y + 212, cw - 30, { size: 13, color: '#c9c4ea' });
      const st = buildStats(s), base = buildStats(SHIPS[0]);
      const bars = [
        ['HP', st.maxHp / 9], ['VELOCIDADE', st.speed / 700], ['CADÊNCIA', (base.fireDelay / st.fireDelay) / 1.8], ['DANO', (st.damage * st.shots) / 3.2],
      ];
      bars.forEach(([lb, v], j) => {
        const by = y + 272 + j * 34;
        txt(ctx, lb, x + 18, by, { size: 11, align: 'left', color: '#a8a4cc', weight: 'bold' });
        roundRect(ctx, x + 18, by + 10, cw - 36, 7, 3); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
        roundRect(ctx, x + 18, by + 10, (cw - 36) * clamp(v, 0.05, 1), 7, 3); ctx.fillStyle = un ? s.color : '#5c5a7a'; ctx.fill();
      });
      const by = y + ch - 62;
      if (un) {
        if (sel) txt(ctx, 'SELECIONADA', x + cw / 2, by + 24, { size: 16, weight: 'bold', color: PAL.gold, glow: 10 });
        else if (UI.button(ctx, x + 20, by, cw - 40, 48, 'SELECIONAR', { color: s.color })) { SAVE.ship = s.id; persist(); Sound.play('select'); }
      } else {
        const [cur, tgt] = s.unlock.progress(SAVE);
        drawLines(ctx, s.unlock.text, x + cw / 2, by - 8, cw - 30, { size: 13, color: '#e8e4ff', weight: 'bold' });
        roundRect(ctx, x + 20, by + 22, cw - 40, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
        roundRect(ctx, x + 20, by + 22, (cw - 40) * clamp(cur / tgt, 0, 1), 10, 5); ctx.fillStyle = PAL.gold; ctx.fill();
        txt(ctx, `${fmtNum(Math.min(cur, tgt))} / ${fmtNum(tgt)}`, x + cw / 2, by + 46, { size: 12, color: '#a8a4cc' });
      }
    });
  },
};

// ---------------- Coleção de cartas ----------------
const CardsScreen = {
  enter() { UI.resetFocus(); },
  update(dt) { Background.update(dt); FX.update(dt); },
  draw(ctx) {
    Background.draw(ctx);
    ctx.fillStyle = 'rgba(5,3,16,0.6)'; ctx.fillRect(0, 0, VW, VH);
    if (backButton(ctx)) Trans.go(() => Game.set('menu'));
    txt(ctx, 'CARTAS', VW / 2, 46, { size: 44, font: FONT_TITLE, glow: 18, glowColor: PAL.purple });
    txt(ctx, 'Cartas liberadas podem aparecer como recompensa nas corridas', VW / 2, 86, { size: 15, color: '#b9b4dd' });
    scrapBadge(ctx, VW - 24, 46);

    const cols = 7, gap = 12, cw = Math.min(160, (VW - 60 - gap * (cols - 1)) / cols), ch = cw * 1.36;
    const x0 = VW / 2 - (cols * cw + (cols - 1) * gap) / 2, y0 = 112;
    CARDS.forEach((c, i) => {
      const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap);
      const un = cardUnlocked(c), can = !un && SAVE.scrap >= c.unlock;
      if (UI.button(ctx, x, y, cw, ch, '', { color: un ? c.color : '#5c5a7a', r: 14, sound: un ? 'click' : null })) {
        if (can) {
          SAVE.scrap -= c.unlock; SAVE.cards[c.id] = true; persist();
          Sound.play('unlock'); FX.ring(x + cw / 2, y + ch / 2, c.color, 20, 160, 0.6, 8); FX.glow(x + cw / 2, y + ch / 2, c.color, 12, 200, 0.6, 30);
        } else if (!un) Sound.play('deny');
      }
      drawCard(ctx, c, x, y, cw, ch, { locked: !un, dim: !un && !can });
      if (!un) {
        const px = x + 46, pw = cw - 54, py = y + 10;
        roundRect(ctx, px, py, pw, 24, 12);
        ctx.fillStyle = can ? 'rgba(60,45,0,0.85)' : 'rgba(0,0,0,0.7)'; ctx.fill();
        ctx.strokeStyle = can ? PAL.gold : '#5c5a7a'; ctx.lineWidth = 1.5; ctx.stroke();
        drawIcon(ctx, can ? 'coin' : 'lock', px + 14, py + 12, 13, can ? PAL.gold : '#8884aa');
        txt(ctx, can ? `LIBERAR ${c.unlock}` : String(c.unlock), px + pw / 2 + 8, py + 13, { size: 11, weight: 'bold', color: can ? PAL.gold : '#8884aa' });
      }
    });
    FX.drawAbove(ctx);

    // deck inicial da nave selecionada
    const sh = SHIPS.find((s) => s.id === SAVE.ship) || SHIPS[0];
    const dy = y0 + 2 * (ch + gap) + 22;
    txt(ctx, `DECK INICIAL · ${sh.name}`, VW / 2, dy, { size: 16, weight: 'bold', color: PAL.cyan });
    const dw = 70, dh = 94, n = sh.deck.length, dx0 = VW / 2 - (n * dw + (n - 1) * 8) / 2;
    sh.deck.forEach((id, i) => drawCard(ctx, CARD_BY_ID[id], dx0 + i * (dw + 8), dy + 16, dw, dh, {}));
  },
};

// ---------------- Como jogar ----------------
const HelpScreen = {
  enter() { UI.resetFocus(); },
  update(dt) { Background.update(dt); },
  draw(ctx) {
    Background.draw(ctx);
    ctx.fillStyle = 'rgba(5,3,16,0.6)'; ctx.fillRect(0, 0, VW, VH);
    if (backButton(ctx)) Trans.go(() => Game.set('menu'));
    txt(ctx, 'COMO JOGAR', VW / 2, 46, { size: 40, font: FONT_TITLE, glow: 18, glowColor: PAL.cyan });
    const colW = Math.min(580, (VW - 100) / 2), x1 = VW / 2 - colW - 15, x2 = VW / 2 + 15, y = 100, h = Math.min(VH - 130, 520);
    panel(ctx, x1, y, colW, h, { color: PAL.cyan });
    panel(ctx, x2, y, colW, h, { color: PAL.pink });
    const sec = (x, yy, title, lines, col) => {
      txt(ctx, title, x + 24, yy, { size: 21, weight: 'bold', align: 'left', color: col });
      let cy = yy + 36;
      for (const l of lines) { cy += drawLines(ctx, l, x + 24, cy, colW - 48, { size: 16, align: 'left', color: '#e0dcff' }) + 10; }
      return cy;
    };
    let cy = sec(x1, y + 30, 'COMPUTADOR', [
      '• WASD ou setas: mover   • Shift: modo precisão (mais lento)',
      '• Tiro automático (ou Espaço, se desligado nas opções)',
      '• 1, 2, 3 (ou J, K, L): usar as cartas da mão',
      '• Segure C (ou botão direito): TIRO CARREGADO   • R: trocar de arma',
      '• Esc / P / Enter: pausar   • 1–4: escolher recompensa',
    ], PAL.cyan);
    sec(x1, cy + 22, 'CELULAR', [
      '• Jogue com o celular deitado (paisagem)',
      '• Arraste o dedo em QUALQUER lugar para mover — a nave segue o movimento',
      '• O tiro é automático   • Toque nas cartas (embaixo) para usar poderes',
      '• Segure CARGA (canto) para o tiro carregado   • ⇄ troca de arma',
      '• MODO 3D (experimental, em Opções): mouse/WASD giram a nave 360°, Q/E inclinam, Shift = turbo; no celular, joystick + botão turbo. A mira puxa sozinha para o inimigo à frente; ajuste a SENSIBILIDADE 3D nas opções ou na pausa. M (ou tocar no radar) abre o MAPA 3D do setor.',
    ], PAL.cyan);
    cy = sec(x2, y + 30, 'ROGUELIKE', [
      '• Cada setor tem 4 ondas e um CHEFE com habilidade própria. Depois dele, escolha o destino no MAPA DO UNIVERSO: sistemas de combate, LOJAS, EVENTOS (?), DESCANSO (♥) e ELITES (!).',
      '• SINERGIAS: certos pares de aprimoramentos viram um efeito novo (veja na pausa).',
      '• No 2D, inimigo que ESCAPA pela esquerda tira 1 de vida!',
      '• Após cada onda escolha um aprimoramento ou uma CARTA nova para o deck.',
      '• CARTAS: a mão tem 3 cartas; usar gasta energia, que recarrega com o tempo, abates e raspões.',
    ], PAL.pink);
    sec(x2, cy + 22, 'PROGRESSÃO', [
      '• A sucata coletada é sua mesmo se você morrer: use no HANGAR para melhorar atributos permanentes.',
      '• Conquistas desbloqueiam NAVES (cada uma com seu deck inicial). Libere novas CARTAS com sucata.',
      '• A bolinha rosa no centro da nave é o único ponto vulnerável!',
    ], PAL.pink);
  },
};

// ---------------- Fim de jogo ----------------
const GameOverScreen = {
  res: null, t: 0,
  enter(res) {
    this.res = res; this.t = 0; UI.resetFocus();
    FX.reset();
    Sound.pauseMusic(); Sound.play('gameover');
    setTimeout(() => { if (Game.screen === this) Sound.playMusic('menu'); }, 2500);
    if (res.unlocked.length) setTimeout(() => Sound.play('unlock'), 1200);
  },
  update(dt) { this.t += dt; Background.update(dt); FX.update(dt); },
  draw(ctx) {
    const r = this.res;
    Background.draw(ctx);
    ctx.fillStyle = 'rgba(8,2,14,0.55)'; ctx.fillRect(0, 0, VW, VH);
    const k = easeOutCubic(Math.min(1, this.t / 0.8));
    drawTitle(ctx, r.quit ? 'Fim da Missao' : 'Game Over', VW / 2, 30 + k * 40, Math.min(84, VW / 14), PAL.red);

    const pw = Math.min(620, VW - 80), px = VW / 2 - pw / 2, py = 130, ph = 330;
    panel(ctx, px, py, pw, ph, { color: PAL.pink });
    const rows = [
      ['Nave', r.ship.name],
      ['Setor alcançado', `${r.sector}  (onda ${Math.max(1, r.wave)})`, r.newSector],
      ['Inimigos destruídos', fmtNum(r.kills)],
      ['Elites / Chefes', `${r.elites} / ${r.bosses}`],
      ['Maior combo', String(r.combo)],
      ['Tempo', fmtTime(r.time)],
    ];
    rows.forEach(([a, b, nw], i) => {
      const yy = py + 34 + i * 34, show = this.t > 0.3 + i * 0.12;
      if (!show) return;
      txt(ctx, a, px + 30, yy, { size: 16, align: 'left', color: '#b9b4dd' });
      txt(ctx, b, px + pw - 30, yy, { size: 17, align: 'right', weight: 'bold', color: nw ? PAL.gold : '#fff' });
    });
    const yy = py + 34 + rows.length * 34 + 10;
    const cnt = Math.min(1, Math.max(0, (this.t - 1.1) / 1));
    txt(ctx, 'PONTUAÇÃO', px + 30, yy, { size: 18, align: 'left', weight: 'bold', color: PAL.cyan });
    txt(ctx, fmtNum(r.score * cnt), px + pw - 30, yy, { size: 26, align: 'right', weight: 'bold', color: '#fff', glow: 12, glowColor: PAL.cyan });
    if (r.newBest && cnt >= 1) txt(ctx, 'NOVO RECORDE!', VW / 2, yy + 30, { size: 16, weight: 'bold', color: PAL.gold, glow: 14, alpha: 0.6 + 0.4 * Math.sin(this.t * 8) });
    const yy2 = yy + 58;
    drawIcon(ctx, 'coin', px + 40, yy2, 20, PAL.gold);
    txt(ctx, `+${fmtNum(r.scrap * cnt)} sucata`, px + 60, yy2, { size: 18, align: 'left', weight: 'bold', color: PAL.gold });
    txt(ctx, `Total: ${fmtNum(SAVE.scrap)}`, px + pw - 30, yy2, { size: 15, align: 'right', color: '#d9c98a' });

    let by = py + ph + 22;
    if (r.unlocked.length && this.t > 1.2) {
      const nm = r.unlocked.map((s) => s.name).join(', ');
      txt(ctx, `NOVA NAVE DESBLOQUEADA: ${nm.toUpperCase()}!`, VW / 2, by + 4, { size: 20, weight: 'bold', color: PAL.gold, glow: 18, alpha: 0.7 + 0.3 * Math.sin(this.t * 6) });
      by += 34;
    } else if (META.some((m) => metaLvl(m.id) < m.max && SAVE.scrap >= metaCost(m, metaLvl(m.id)))) {
      txt(ctx, 'Você tem sucata para novas melhorias no Hangar!', VW / 2, by + 4, { size: 15, color: PAL.gold });
      by += 30;
    }
    if (this.t < 0.9) return;
    const bw = 230, bh = 54, gap = 16, tot = bw * 3 + gap * 2, bx = VW / 2 - tot / 2;
    by = Math.min(by + 6, VH - bh - 16);
    if (UI.button(ctx, bx, by, bw, bh, 'JOGAR DE NOVO', { primary: true, color: PAL.pink, size: 17 })) Trans.go(startRun);
    if (UI.button(ctx, bx + bw + gap, by, bw, bh, 'HANGAR', { color: PAL.gold, size: 17 })) Trans.go(() => Game.set('hangar'));
    if (UI.button(ctx, bx + (bw + gap) * 2, by, bw, bh, 'MENU', { size: 17 })) Trans.go(() => Game.set('menu'));
  },
};
