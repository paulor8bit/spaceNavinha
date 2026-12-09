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
const MenuScreen = {
  t: 0,
  enter() { this.t = 0; UI.resetFocus(); Sound.playMusic('menu'); Background.setTheme(MAPS[0], true); Background.warpTarget = 0; Background.speedMul = 1; Background.camTarget = 0; Background.cruise = 1; },
  update(dt) { this.t += dt; Background.update(dt); FX.update(dt); },
  draw(ctx) {
    Background.draw(ctx);
    // nave voando no menu
    const sx = VW * 0.2 + Math.sin(this.t * 0.7) * 40, sy = VH * 0.62 + Math.sin(this.t * 1.1) * 30;
    if (Math.random() < 0.6) FX.glow(sx - 50, sy, Math.random() < 0.5 ? PAL.cyan : PAL.blue, 1, 20, 0.5, 26, -320, rand(-20, 20));
    FX.drawAbove(ctx);
    drawShipPreview(ctx, SAVE.ship, sx, sy, 4.5, false);
    Background.drawForeground(ctx);
    Background.drawVignette(ctx);

    const k = easeOutCubic(Math.min(1, this.t / 1.2));
    drawTitle(ctx, 'Space Navinha', VW / 2, 60 + k * 60, 96);
    txt(ctx, 'ROGUELIKE ESPACIAL', VW / 2, 200, { size: 18, weight: 'bold', color: PAL.cyan, alpha: k, glow: 12 });

    const w = 340, h = 54, x = VW / 2 - w / 2;
    let y = 238;
    if (UI.button(ctx, x, y, w, h, 'JOGAR', { primary: true, color: PAL.pink, size: 24 })) Trans.go(startRun);
    y += h + 12;
    const affordable = META.some((m) => metaLvl(m.id) < m.max && SAVE.scrap >= metaCost(m, metaLvl(m.id)));
    if (UI.button(ctx, x, y, w, h, 'HANGAR', { sub: affordable ? 'Há melhorias disponíveis!' : 'Atributos permanentes', subColor: affordable ? PAL.gold : null })) Trans.go(() => Game.set('hangar'));
    y += h + 12;
    const sh = SHIPS.find((s) => s.id === SAVE.ship);
    if (UI.button(ctx, x, y, w, h, 'NAVES', { sub: `Selecionada: ${sh ? sh.name : ''}` })) Trans.go(() => Game.set('ships'));
    y += h + 12;
    const newCard = CARDS.some((c) => !cardUnlocked(c) && SAVE.scrap >= c.unlock);
    if (UI.button(ctx, x, y, w, h, 'CARTAS', { sub: newCard ? 'Há cartas para liberar!' : `${CARDS.filter(cardUnlocked).length}/${CARDS.length} liberadas`, subColor: newCard ? PAL.gold : null })) Trans.go(() => Game.set('cards'));
    y += h + 12;
    if (UI.button(ctx, x, y, w, h, 'COMO JOGAR', {})) Trans.go(() => Game.set('help'));

    // opções rápidas
    const st = SAVE.settings, ow = 200, oh = 42, oy = VH - 70;
    const opts = [
      [`AUTO-TIRO: ${st.autoFire ? 'SIM' : 'NÃO'}`, () => { st.autoFire = !st.autoFire; }],
      [`SOM: ${st.sfx ? 'SIM' : 'NÃO'}`, () => { st.sfx = !st.sfx; }],
      [`MÚSICA: ${st.music ? 'SIM' : 'NÃO'}`, () => { st.music = !st.music; if (st.music) Sound.resumeMusic(); else Sound.pauseMusic(); }],
      [document.fullscreenElement ? 'SAIR DA TELA CHEIA' : 'TELA CHEIA', toggleFullscreen],
      [st.mode3d ? 'MODO: 3D (EXPERIMENTAL)' : 'MODO: 2D', () => { st.mode3d = !st.mode3d; }],
    ];
    const ws = opts.map((o, i) => (i === opts.length - 1 ? 250 : ow - 20));
    const tw = ws.reduce((a, b) => a + b, 0) + (opts.length - 1) * 10;
    let ox = VW / 2 - tw / 2;
    opts.forEach(([label, fn], i) => {
      const mode = i === opts.length - 1;
      if (UI.button(ctx, ox, oy, ws[i], oh, label, { size: 12, color: mode ? (st.mode3d ? PAL.orange : PAL.cyan) : '#9a95c8', sound: 'select' })) { fn(); persist(); }
      ox += ws[i] + 10;
    });
    if (st.mode3d) {
      txt(ctx, 'Modo 3D experimental: voo livre 360°. Pilote com o mouse/WASD ou arrastando o dedo.', VW / 2, oy - 14, { size: 12, color: PAL.orange });
      const sv = st.sens3d ?? 1;
      if (UI.button(ctx, VW / 2 - 130, oy - 66, 260, 34, `SENSIBILIDADE 3D: ${['BAIXA', 'MÉDIA', 'ALTA'][sv]}`, { size: 12, color: PAL.orange, sound: 'select' })) { st.sens3d = (sv + 1) % 3; persist(); }
    }

    scrapBadge(ctx, VW - 24, 44);
    const s = SAVE.stats;
    if (s.runs > 0) {
      txt(ctx, `Recorde: ${fmtNum(s.bestScore)}  ·  Melhor setor: ${s.bestSector}  ·  Corridas: ${s.runs}`, 24, VH - 108, { size: 13, align: 'left', color: '#a8a4cc' });
    }
    txt(ctx, 'Feito com carinho por Paulinho :)', VW - 20, VH - 16, { size: 12, align: 'right', color: '#8884aa', font: FONT_TITLE });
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
      '• Esc / P / Enter: pausar   • 1–4: escolher recompensa',
    ], PAL.cyan);
    sec(x1, cy + 22, 'CELULAR', [
      '• Jogue com o celular deitado (paisagem)',
      '• Arraste o dedo em QUALQUER lugar para mover — a nave segue o movimento',
      '• O tiro é automático   • Toque nas cartas (embaixo) para usar poderes',
      '• MODO 3D (experimental, em Opções): mouse/WASD giram a nave 360°, Q/E inclinam, Shift = turbo; no celular, joystick + botão turbo. A mira puxa sozinha para o inimigo à frente; ajuste a SENSIBILIDADE 3D nas opções ou na pausa. M (ou tocar no radar) abre o MAPA 3D do setor.',
    ], PAL.cyan);
    cy = sec(x2, y + 30, 'ROGUELIKE', [
      '• Cada setor tem 4 ondas e um CHEFE com habilidade própria. Depois dele, escolha o destino no MAPA DO UNIVERSO: sistemas de combate, LOJAS (armas automáticas, cartas, reparos) e EVENTOS (?) com escolhas arriscadas.',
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
