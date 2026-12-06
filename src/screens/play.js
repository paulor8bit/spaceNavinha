'use strict';
// ---------- Tela de jogo: loop da corrida, HUD, escolha de perks e pausa ----------
const Play = {
  overlay: null, choices: [], perkT: 0, hintT: 0,

  start() {
    createRun();
    FX.reset();
    this.overlay = null; this.hintT = 0;
    Background.speedMul = 1;
    Director.start();
    Sound.setDuck(1);
    Sound.playMusic('game');
  },

  enter() {},

  pauseRect() { return { x: VW - 74, y: 16, w: 58, h: 58 }; },
  bombPos() { return { x: VW - 112, y: VH - 112, r: 62 }; },
  touchUI() { return Input.lastType === 'touch'; },

  pause() {
    if (this.overlay || G.phase === 'dying') return;
    this.overlay = 'pause'; UI.resetFocus();
    Sound.setDuck(0.35);
  },
  resume() { this.overlay = null; Sound.setDuck(1); },

  openPerks(minRarity) {
    this.overlay = 'perk';
    this.minRarity = minRarity;
    this.choices = rollPerks(G.stats.choices, minRarity);
    this.perkT = 0; UI.resetFocus();
    Sound.setDuck(0.5);
  },
  choosePerk(p) {
    applyPerk(p);
    Sound.play('powerup');
    const pl = G.player;
    FX.ring(pl.x, pl.y, RARITY[p.rarity].color, 20, 160, 0.6, 8);
    FX.glow(pl.x, pl.y, RARITY[p.rarity].color, 10, 200, 0.6, 30);
    FX.text(pl.x, pl.y - 60, p.name.toUpperCase(), RARITY[p.rarity].color, 20, 1.2);
    this.overlay = null; Sound.setDuck(1);
    Director.afterPerk();
  },

  endRun(quit) {
    if (G.ended) return;
    G.ended = true;
    const st = SAVE.stats;
    const scrap = Math.floor(G.scrap);
    const res = {
      sector: G.sector, wave: G.wave, kills: G.kills, elites: G.elites, bosses: G.bosses, time: G.time,
      score: Math.floor(G.score), combo: G.bestCombo, scrap, ship: G.ship, quit: !!quit,
      newBest: G.score > st.bestScore && G.score > 0, newSector: G.sector > st.bestSector,
    };
    SAVE.scrap += scrap;
    st.runs++; st.kills += G.kills; st.bossKills += G.bosses; st.elites += G.elites;
    st.bestSector = Math.max(st.bestSector, G.sector); st.bestScore = Math.max(st.bestScore, res.score);
    st.bestCombo = Math.max(st.bestCombo, G.bestCombo); st.totalScrap += scrap; st.playTime += G.time;
    res.unlocked = checkUnlocks();
    persist();
    Sound.setDuck(1);
    Trans.go(() => Game.set('gameover', res));
  },

  update(dt) {
    // entradas de toque / clique (botão de pausa, EMP e arraste para mover)
    for (const p of Input.downs) {
      const pr = this.pauseRect();
      if (!this.overlay && UI.inside(p.x, p.y, pr.x, pr.y, pr.w, pr.h)) { p.role = 'ui'; this.pause(); Sound.play('click'); continue; }
      if (this.overlay || p.type === 'mouse') continue;
      const b = this.bombPos();
      if (dist2(p.x, p.y, b.x, b.y) < (b.r + 10) ** 2) { p.role = 'ui'; if (!G.player.useBomb()) Sound.play('deny'); continue; }
      if (Input.moveId == null) { Input.moveId = p.id; p.role = 'move'; }
    }
    if (!this.overlay && Input.hit('Escape', 'KeyP', 'Enter')) { this.pause(); return; }
    if (this.overlay === 'pause' && Input.hit('Escape', 'KeyP')) { this.resume(); return; }
    if (this.overlay) { Background.update(dt * 0.15); return; }

    if (Input.hit('KeyX', 'KeyK', 'KeyE', 'KeyQ')) { if (!G.player.useBomb()) Sound.play('deny'); }

    let sdt = dt;
    if (FX.hitstop > 0) { FX.hitstop -= dt; sdt = 0; }
    if (G.phase === 'dying') sdt *= 0.4;
    if (G.phase === 'bossDead' && G.boss && !G.boss.dead) sdt *= 0.6;
    if (!G.player.dead) G.time += sdt;
    this.hintT += dt;

    Background.follow(G.player, sdt);
    Background.update(sdt);
    G.player.update(sdt);
    Director.update(sdt);
    for (const e of G.enemies) e.update(sdt);
    updateProjectiles(sdt);
    updatePickups(sdt);
    updateEMP(sdt);
    Combat.update();
    if (G.comboT > 0) { G.comboT -= sdt; if (G.comboT <= 0) G.combo = 0; }
    if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.dur) G.banner = null; }
    FX.update(sdt);

    G.enemies = G.enemies.filter((e) => !e.dead && !e.gone);
    G.pBullets = G.pBullets.filter((b) => !b.dead);
    G.eBullets = G.eBullets.filter((b) => !b.dead);
    G.pickups = G.pickups.filter((k) => !k.dead);
    G.beams = G.beams.filter((b) => !b.dead);
  },

  draw(ctx) {
    const o = FX.offset();
    ctx.save();
    ctx.translate(o.x, o.y);
    Background.draw(ctx);
    drawPickups(ctx);
    for (const e of G.enemies) e.draw(ctx);
    drawPBullets(ctx);
    G.player.draw(ctx);
    FX.drawBelow(ctx);
    drawEBullets(ctx);
    drawBeams(ctx);
    FX.drawAbove(ctx);
    Background.drawForeground(ctx);
    if (G.emp) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 * (1 - G.emp.r / G.emp.max);
      ctx.fillStyle = PAL.purple; ctx.beginPath(); ctx.arc(G.emp.x, G.emp.y, G.emp.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    Background.drawVignette(ctx);
    FX.drawFlash(ctx);
    if (G.player.hp === 1 && !G.player.dead) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(performance.now() / 150);
      ctx.drawImage(lowHpOverlay(), 0, 0, VW, VH); ctx.globalAlpha = 1;
    }

    this.drawHUD(ctx);
    this.drawBanner(ctx);
    if (this.overlay === 'perk') this.drawPerks(ctx);
    else if (this.overlay === 'pause') this.drawPause(ctx);
  },

  // ---------------- HUD ----------------
  drawHUD(ctx) {
    const p = G.player, s = G.stats;
    const x0 = 22, y0 = 22;
    // HP
    for (let i = 0; i < s.maxHp; i++) {
      const x = x0 + i * 30, full = i < p.hp;
      roundRect(ctx, x, y0, 24, 18, 5);
      if (full) {
        ctx.shadowColor = PAL.pink; ctx.shadowBlur = 10;
        ctx.fillStyle = p.hp === 1 ? (Math.floor(performance.now() / 200) % 2 ? PAL.red : '#ffffff') : PAL.pink;
        ctx.fill(); ctx.shadowBlur = 0;
      } else { ctx.fillStyle = 'rgba(20,10,40,0.7)'; ctx.fill(); ctx.strokeStyle = rgba(PAL.pink, 0.5); ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    // Escudo
    let y = y0 + 26;
    for (let i = 0; i < s.shieldMax; i++) {
      const x = x0 + i * 22;
      roundRect(ctx, x, y, 16, 10, 3);
      if (i < p.shield) { ctx.fillStyle = PAL.cyan; ctx.shadowColor = PAL.cyan; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0; }
      else if (i === p.shield && s.shieldRegen) { ctx.fillStyle = rgba(PAL.cyan, 0.15); ctx.fill(); ctx.fillStyle = rgba(PAL.cyan, 0.6); ctx.fillRect(x, y, 16 * (p.regenT / s.shieldRegen), 10); }
      else { ctx.strokeStyle = rgba(PAL.cyan, 0.4); ctx.lineWidth = 1.2; ctx.stroke(); }
    }
    // EMP
    if (!this.touchUI()) {
      y += 20;
      const ready = p.bomb >= 1;
      roundRect(ctx, x0, y, 150, 10, 5); ctx.fillStyle = 'rgba(20,10,40,0.7)'; ctx.fill();
      roundRect(ctx, x0, y, 150 * p.bomb, 10, 5);
      ctx.fillStyle = ready ? (Math.floor(performance.now() / 250) % 2 ? '#ffffff' : PAL.purple) : PAL.purple; ctx.fill();
      txt(ctx, ready ? 'EMP PRONTO [X]' : 'EMP', x0 + 160, y + 6, { size: 12, align: 'left', color: ready ? '#fff' : '#b9a8e8', weight: 'bold' });
    }

    // centro: onda / chefe
    const cx = VW / 2;
    if (G.boss && !G.boss.dead && G.phase !== 'bossWarn') {
      const b = G.boss, bw = Math.min(VW * 0.46, 620), bx = cx - bw / 2, by = 46;
      txt(ctx, b.name, cx, 30, { size: 16, color: '#fff', weight: 'bold', glow: 10, glowColor: b.color });
      roundRect(ctx, bx - 3, by - 3, bw + 6, 20, 8); ctx.fillStyle = 'rgba(10,5,25,0.85)'; ctx.fill();
      ctx.strokeStyle = rgba(b.color, 0.8); ctx.lineWidth = 2; ctx.stroke();
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, PAL.red); g.addColorStop(1, b.color);
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw * (b.entering ? Math.min(1, b.t / 1) : b.frac), 14);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(bx + bw * 0.33, by, 2, 14); ctx.fillRect(bx + bw * 0.66, by, 2, 14);
    } else {
      const label = `SETOR ${G.sector}  ·  ONDA ${Math.max(1, G.wave)}/${G.wavesPerSector}`;
      txt(ctx, label, cx, 28, { size: 15, color: '#e8e4ff', weight: 'bold', stroke: 3 });
      const bw = 220;
      roundRect(ctx, cx - bw / 2, 42, bw, 5, 3); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
      roundRect(ctx, cx - bw / 2, 42, bw * Director.progress(), 5, 3); ctx.fillStyle = Director.theme().accent; ctx.fill();
    }

    // direita: pontuação, combo, sucata
    const rx = VW - 92;
    txt(ctx, fmtNum(G.score), rx, 32, { size: 26, align: 'right', weight: 'bold', color: '#fff', stroke: 4 });
    if (G.combo >= 3) {
      const m = comboMult();
      txt(ctx, `COMBO ${G.combo}  x${m.toFixed(2)}`, rx, 58, { size: 13, align: 'right', weight: 'bold', color: m > 2 ? PAL.orange : PAL.yellow, stroke: 3 });
      ctx.fillStyle = rgba(PAL.yellow, 0.7); ctx.fillRect(rx - 120 * (G.comboT / 2.6), 68, 120 * (G.comboT / 2.6), 3);
    }
    drawIcon(ctx, 'coin', rx - 70, 86, 16, PAL.gold);
    txt(ctx, fmtNum(G.scrap), rx, 87, { size: 16, align: 'right', weight: 'bold', color: PAL.gold, stroke: 3 });

    // botão de pausa
    const pr = this.pauseRect();
    ctx.beginPath(); ctx.arc(pr.x + pr.w / 2, pr.y + pr.h / 2, 24, 0, TAU);
    ctx.fillStyle = 'rgba(12,9,34,0.65)'; ctx.fill(); ctx.strokeStyle = rgba(PAL.cyan, 0.7); ctx.lineWidth = 2; ctx.stroke();
    drawIcon(ctx, 'pause', pr.x + pr.w / 2, pr.y + pr.h / 2, 22, '#fff');

    // perks coletados
    const ids = Object.keys(G.perks);
    ids.forEach((id, i) => {
      const pk = PERK_BY_ID[id], x = 34 + i * 40, yy = VH - 30, col = RARITY[pk.rarity].color;
      ctx.beginPath(); ctx.arc(x, yy, 16, 0, TAU); ctx.fillStyle = 'rgba(12,9,34,0.75)'; ctx.fill();
      ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 1.5; ctx.stroke();
      drawIcon(ctx, pk.icon, x, yy, 17, col);
      if (G.perks[id] > 1) txt(ctx, String(G.perks[id]), x + 12, yy + 11, { size: 11, weight: 'bold', stroke: 3 });
    });

    // botão EMP (toque)
    if (this.touchUI()) {
      const b = this.bombPos(), ready = p.bomb >= 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.fillStyle = ready ? rgba(PAL.purple, 0.35) : 'rgba(12,9,34,0.45)'; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * p.bomb);
      ctx.strokeStyle = ready ? '#fff' : PAL.purple;
      if (ready) { ctx.shadowColor = PAL.purple; ctx.shadowBlur = 20; }
      ctx.stroke(); ctx.shadowBlur = 0;
      drawIcon(ctx, 'burst', b.x, b.y - 6, 40, ready ? '#fff' : rgba(PAL.purple, 0.8));
      txt(ctx, 'EMP', b.x, b.y + 30, { size: 13, weight: 'bold', color: ready ? '#fff' : '#a89ad0' });
      if (this.hintT < 6 && G.wave <= 1) {
        txt(ctx, 'Arraste em qualquer lugar para mover · o tiro é automático', VW / 2, VH - 40,
          { size: 18, weight: 'bold', alpha: Math.min(1, 6 - this.hintT), stroke: 4 });
      }
    } else if (this.hintT < 7 && G.wave <= 1 && SAVE.stats.runs < 3) {
      txt(ctx, 'WASD/Setas: mover · Shift: precisão · X: EMP · Esc: pausa' + (SAVE.settings.autoFire ? '' : ' · Espaço: atirar'), VW / 2, VH - 40,
        { size: 16, weight: 'bold', alpha: Math.min(1, 7 - this.hintT), stroke: 4 });
    }
  },

  drawBanner(ctx) {
    const b = G.banner;
    if (!b) return;
    const k = b.t / b.dur;
    const a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const sx = k < 0.15 ? easeOutBack(k / 0.15) : 1;
    const y = VH * 0.36;
    ctx.save();
    ctx.globalAlpha = a * 0.75;
    const g = ctx.createLinearGradient(0, 0, VW, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, rgba(b.color, 0.25)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - 46, VW, b.sub ? 100 : 80);
    ctx.globalAlpha = 1;
    ctx.translate(VW / 2, y); ctx.scale(sx, 1);
    if (G.phase === 'bossWarn') {
      ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(performance.now() / 90));
    } else ctx.globalAlpha = a;
    txt(ctx, b.title, 0, 0, { size: 46, weight: 'bold', color: '#fff', glow: 24, glowColor: b.color, alpha: ctx.globalAlpha });
    if (b.sub) txt(ctx, b.sub, 0, 42, { size: 18, weight: 'bold', color: b.color, alpha: a });
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  // ---------------- Escolha de perks ----------------
  drawPerks(ctx) {
    this.perkT += Game.dt;
    ctx.fillStyle = 'rgba(5,3,16,0.78)'; ctx.fillRect(0, 0, VW, VH);
    const n = this.choices.length;
    const title = this.minRarity === 'rare' ? 'RECOMPENSA DO CHEFE' : 'ESCOLHA UM APRIMORAMENTO';
    txt(ctx, title, VW / 2, 70, { size: 34, weight: 'bold', glow: 18, glowColor: PAL.cyan });
    txt(ctx, 'Os aprimoramentos duram até o fim desta corrida', VW / 2, 108, { size: 15, color: '#b9b4dd' });

    const cw = Math.min(270, (VW - 120) / n - 24), ch = 330, gap = 24;
    const total = n * cw + (n - 1) * gap, x0 = VW / 2 - total / 2, y0 = VH / 2 - ch / 2 + 20;
    let chosen = null;
    this.choices.forEach((p, i) => {
      const k = clamp((this.perkT - i * 0.08) / 0.35, 0, 1), e = easeOutBack(k);
      const x = x0 + i * (cw + gap), y = y0 + (1 - e) * 140;
      const col = RARITY[p.rarity].color, lvl = perkLevel(p.id);
      ctx.globalAlpha = k;
      if (UI.button(ctx, x, y, cw, ch, '', { color: col, hotkey: 'Digit' + (i + 1), sound: 'select', r: 18 })) chosen = p;
      ctx.globalAlpha = k;
      // conteúdo do card
      txt(ctx, RARITY[p.rarity].name, x + cw / 2, y + 28, { size: 13, weight: 'bold', color: col, alpha: k });
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * k;
      ctx.drawImage(glowSprite(col, 128), x + cw / 2 - 70, y + 110 - 70, 140, 140);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k;
      ctx.beginPath(); ctx.arc(x + cw / 2, y + 110, 44, 0, TAU); ctx.fillStyle = 'rgba(8,6,24,0.85)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      drawIcon(ctx, p.icon, x + cw / 2, y + 110, 46, col);
      txt(ctx, p.name, x + cw / 2, y + 185, { size: cw < 220 ? 16 : 19, weight: 'bold', alpha: k });
      drawLines(ctx, p.desc, x + cw / 2, y + 222, cw - 36, { size: 15, color: '#d6d2f5', alpha: k });
      if (p.max < 99) txt(ctx, lvl ? `Nível ${lvl} → ${lvl + 1}` : 'NOVO!', x + cw / 2, y + ch - 46, { size: 14, weight: 'bold', color: lvl ? '#a8a4cc' : PAL.green, alpha: k });
      if (!this.touchUI()) txt(ctx, `[${i + 1}]`, x + cw / 2, y + ch - 20, { size: 13, color: '#8884aa', alpha: k });
      ctx.globalAlpha = 1;
    });
    if (G.rerolls > 0) {
      if (UI.button(ctx, VW / 2 - 130, y0 + ch + 26, 260, 50, `REROLAR (${G.rerolls})`, { color: PAL.purple, icon: 'dice', hotkey: 'KeyR' })) {
        G.rerolls--; this.choices = rollPerks(G.stats.choices, this.minRarity); this.perkT = 0;
      }
    }
    if (chosen) this.choosePerk(chosen);
  },

  // ---------------- Pausa ----------------
  drawPause(ctx) {
    ctx.fillStyle = 'rgba(5,3,16,0.8)'; ctx.fillRect(0, 0, VW, VH);
    txt(ctx, 'PAUSADO', VW / 2, 90, { size: 48, font: FONT_TITLE, glow: 20, glowColor: PAL.cyan });
    const st = SAVE.settings, w = 330, h = 52, x = VW / 2 - w / 2;
    let y = 150;
    if (UI.button(ctx, x, y, w, h, 'CONTINUAR', { primary: true })) this.resume();
    y += h + 14;
    if (UI.button(ctx, x, y, w, h, `TIRO AUTOMÁTICO: ${st.autoFire ? 'SIM' : 'NÃO'}`, { size: 17 })) { st.autoFire = !st.autoFire; persist(); }
    y += h + 14;
    if (UI.button(ctx, x, y, w, h, `EFEITOS SONOROS: ${st.sfx ? 'SIM' : 'NÃO'}`, { size: 17 })) { st.sfx = !st.sfx; persist(); }
    y += h + 14;
    if (UI.button(ctx, x, y, w, h, `MÚSICA: ${st.music ? 'SIM' : 'NÃO'}`, { size: 17 })) { st.music = !st.music; persist(); if (st.music) Sound.resumeMusic(); else Sound.pauseMusic(); }
    y += h + 14;
    if (UI.button(ctx, x, y, w, h, `TREMOR DE TELA: ${st.shake ? 'SIM' : 'NÃO'}`, { size: 17 })) { st.shake = !st.shake; persist(); }
    y += h + 14;
    if (UI.button(ctx, x, y, w, h, 'DESISTIR (guarda a sucata)', { color: PAL.red, size: 16 })) { this.overlay = null; G.player.dead = true; this.endRun(true); }
    // resumo de perks
    const ids = Object.keys(G.perks);
    if (ids.length) {
      txt(ctx, 'APRIMORAMENTOS', VW / 2, y + h + 34, { size: 13, color: '#a8a4cc', weight: 'bold' });
      const tw = ids.length * 46, sx = VW / 2 - tw / 2 + 23;
      ids.forEach((id, i) => {
        const pk = PERK_BY_ID[id], col = RARITY[pk.rarity].color;
        drawIcon(ctx, pk.icon, sx + i * 46, y + h + 66, 24, col);
        txt(ctx, String(G.perks[id]), sx + i * 46 + 14, y + h + 80, { size: 11, weight: 'bold', stroke: 3 });
      });
    }
  },
};

let _lowHp = null;
function lowHpOverlay() {
  if (_lowHp && _lowHp.w === VW) return _lowHp.c;
  const w = Math.ceil(VW / 4), h = Math.ceil(VH / 4), c = makeCanvas(w, h), x = c.getContext('2d');
  const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, 'rgba(255,0,40,0.9)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  _lowHp = { c, w: VW };
  return c;
}
