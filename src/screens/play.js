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
  cardRect(i) {
    const n = Deck.size(), big = this.touchUI(), w = big ? 104 : 92, h = big ? 138 : 122, gap = 12;
    const x0 = VW - 22 - n * w - (n - 1) * gap;
    return { x: x0 + i * (w + gap), y: VH - h - 12, w, h };
  },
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
    this.choices = this.rollRewards(minRarity);
    this.perkT = 0; UI.resetFocus();
    Sound.setDuck(0.5);
  },
  rollRewards(minRarity) {
    const list = rollPerks(G.stats.choices, minRarity);
    const pool = CARDS.filter(cardUnlocked);
    const used = [];
    for (let i = 0; i < list.length; i++) {
      if (Math.random() < (minRarity === 'rare' ? 0.34 : 0.4)) {
        const opts = pool.filter((c) => !used.includes(c.id) && (minRarity !== 'rare' || c.rarity !== 'common' || pool.length < 7));
        if (!opts.length) continue;
        const c = pick(opts); used.push(c.id);
        list[i] = { isCard: true, card: c, rarity: c.rarity };
      }
    }
    return list;
  },

  openRoutes() {
    this.overlay = 'route';
    GalaxyUI.open();
    this.perkT = 0; UI.resetFocus();
    Sound.setDuck(0.5);
  },
  chooseRoute(nd) {
    this.overlay = null; Sound.setDuck(1);
    if (nd.type === 'elite') { if (G.mode3d) Play3D.chooseElite(nd); else Director.chooseElite(nd); return; }
    if (G.mode3d) Play3D.chooseRoute(nd);
    else Director.chooseRoute(nd.map, nd.name);
  },

  choosePerk(p) {
    if (p.isCard) {
      Deck.add(p.card.id);
      Sound.play('card');
      const pl = G.player;
      FX.ring(pl.x, pl.y, p.card.color, 20, 160, 0.6, 8);
      FX.text(pl.x, pl.y - 60, 'NOVA CARTA: ' + p.card.name.toUpperCase(), p.card.color, 20, 1.4);
      this.overlay = null; Sound.setDuck(1);
      Director.afterPerk();
      return;
    }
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
      if (this.overlay) continue;
      if (G.intro) { p.role = 'ui'; if (G.intro.t > 0.6) G.intro.skip = true; continue; }
      let onCard = false;
      for (let i = 0; i < Deck.size(); i++) {
        const r = this.cardRect(i);
        if (UI.inside(p.x, p.y, r.x, r.y - 10, r.w, r.h + 10)) { p.role = 'ui'; Deck.play(i); onCard = true; break; }
      }
      if (onCard || p.type === 'mouse') continue;
      if (Arms.claim(p)) continue;
      if (Input.moveId == null) { Input.moveId = p.id; p.role = 'move'; }
    }
    if (!this.overlay && Input.hit('Escape', 'KeyP', 'Enter')) { this.pause(); return; }
    if (this.overlay === 'pause' && Input.hit('Escape', 'KeyP')) { this.resume(); return; }
    if (this.overlay) { Background.update(dt * 0.15); return; }

    if (G.intro && G.intro.t > 0.6 && Input.hit('Space', 'Enter', 'KeyX')) G.intro.skip = true;
    const keys = [['Digit1', 'KeyJ'], ['Digit2', 'KeyK'], ['Digit3', 'KeyL'], ['Digit4', 'Semicolon']];
    for (let i = 0; i < Deck.size(); i++) if (Input.hit(...keys[i])) Deck.play(i);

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
    updatePowers(sdt);
    updateStrikes(sdt);
    Hazards.update(sdt);
    if (Hazards.active()) Deck.update(sdt);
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
    Hazards.drawBack(ctx);
    drawPickups(ctx);
    for (const e of G.enemies) e.draw(ctx);
    drawPBullets(ctx);
    G.player.draw(ctx);
    FX.drawBelow(ctx);
    drawEBullets(ctx);
    drawBeams(ctx);
    drawStrikes(ctx);
    drawPowers(ctx);
    FX.drawAbove(ctx);
    Hazards.drawFront(ctx);
    Background.drawForeground(ctx);
    if (G.emp) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 * (1 - G.emp.r / G.emp.max);
      ctx.fillStyle = PAL.purple; ctx.beginPath(); ctx.arc(G.emp.x, G.emp.y, G.emp.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    Background.drawVignette(ctx);
    this.drawBreachEdge(ctx);
    FX.drawFlash(ctx);
    if (G.player.hp === 1 && !G.player.dead) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(performance.now() / 150);
      ctx.drawImage(lowHpOverlay(), 0, 0, VW, VH); ctx.globalAlpha = 1;
    }

    if (G.intro) { this.drawBossIntro(ctx); return; }
    this.drawHUD(ctx);
    if (!this.overlay) Arms.draw(ctx);
    this.drawBanner(ctx);
    if (this.overlay === 'perk') this.drawPerks(ctx);
    else if (this.overlay === 'route') GalaxyUI.draw(ctx);
    else if (this.overlay === 'stop') Stops.draw(ctx);
    else if (this.overlay === 'pause') this.drawPause(ctx);
  },

  // borda esquerda avisa quando um inimigo está prestes a escapar
  drawBreachEdge(ctx) {
    let near = 0;
    for (const e of G.enemies) if (!e.dead && !e.isBoss && e.d && !e.d.hazard && e.x < 200) near = Math.max(near, 1 - Math.max(0, e.x) / 200);
    G.breachFx = Math.max(0, (G.breachFx || 0) - Game.dt * 1.5);
    const a = Math.max(near * (0.35 + 0.25 * Math.sin(performance.now() / 90)), G.breachFx * 0.8);
    if (a <= 0.01) return;
    const g = ctx.createLinearGradient(0, 0, 70, 0);
    g.addColorStop(0, rgba(PAL.red, a)); g.addColorStop(1, rgba(PAL.red, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 70, VH);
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
    // poderes ativos
    y += 22;
    const act = [];
    if (p.overclock > 0) act.push(['clock', PAL.yellow, p.overclock]);
    if (p.laserT > 0) act.push(['arrows', '#ff4545', p.laserT]);
    if (p.blades > 0) act.push(['drone', '#ff6b6b', p.blades]);
    if (G.timewarp > 0) act.push(['clock', '#7fe9ff', G.timewarp]);
    act.forEach(([ic, col, t], i) => {
      drawIcon(ctx, ic, x0 + 10 + i * 58, y + 8, 18, col);
      txt(ctx, t.toFixed(1) + 's', x0 + 24 + i * 58, y + 9, { size: 12, align: 'left', weight: 'bold', color: col, stroke: 3 });
    });
    // mapa
    txt(ctx, G.map.name, x0, y + (act.length ? 34 : 8), { size: 12, align: 'left', color: G.map.accent, weight: 'bold', stroke: 3 });
    const wd = weaponDef();
    if (wd.id !== 'blaster' || G.weapon2) {
      const w2 = G.weapon2 && WEAPON_BY_ID[G.weapon2], yy = y + (act.length ? 52 : 26);
      txt(ctx, 'ARMA: ' + wd.name.toUpperCase(), x0, yy, { size: 11, align: 'left', color: wd.color, weight: 'bold', stroke: 3 });
      if (w2) txt(ctx, (Input.lastType === 'touch' ? '⇄ ' : '[R] ⇄ ') + w2.name, x0, yy + 16, { size: 10, align: 'left', color: rgba(w2.color, 0.8), weight: 'bold', stroke: 3 });
    }

    // centro: onda / chefe
    const cx = VW / 2;
    if (G.boss && !G.boss.dead && G.phase !== 'bossWarn') {
      const b = G.boss, bw = Math.min(VW * 0.46, 620), bx = cx - bw / 2, by = 46;
      txt(ctx, b.name, cx, 26, { size: 16, color: '#fff', weight: 'bold', glow: 10, glowColor: b.color });
      txt(ctx, b.def.ability.toUpperCase(), cx, 74, { size: 11, color: b.color, weight: 'bold', stroke: 3 });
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

    this.drawHand(ctx);
    const hy = this.cardRect(0).y - 46;
    if (this.touchUI()) {
      if (this.hintT < 6 && G.wave <= 1 && G.sector === 1) {
        txt(ctx, 'Arraste para mover · o tiro é automático · toque nas cartas para usar poderes', VW / 2, hy,
          { size: 17, weight: 'bold', alpha: Math.min(1, 6 - this.hintT), stroke: 4 });
      }
    } else if (this.hintT < 8 && G.wave <= 1 && G.sector === 1 && SAVE.stats.runs < 4) {
      txt(ctx, 'WASD/Setas: mover · Shift: precisão · 1-3: cartas · segure C ou botão direito: tiro carregado · R: trocar arma' + (SAVE.settings.autoFire ? '' : ' · Espaço: atirar'), VW / 2, hy,
        { size: 16, weight: 'bold', alpha: Math.min(1, 8 - this.hintT), stroke: 4 });
    }
  },

  // ---------------- Mão de cartas e energia ----------------
  drawHand(ctx) {
    const n = Deck.size(), now = performance.now() / 1000;
    const r0 = this.cardRect(0), rl = this.cardRect(n - 1);
    // fica transparente quando inimigos ou balas passam por trás da mão
    const hx0 = r0.x - 20, hy0 = r0.y - 30, hx1 = rl.x + rl.w + 20;
    let behind = false;
    for (const e of G.enemies) if (!e.dead && e.x + e.r > hx0 && e.x - e.r < hx1 && e.y + e.r > hy0) { behind = true; break; }
    if (!behind) for (const b of G.eBullets) if (b.x > hx0 && b.x < hx1 && b.y > hy0) { behind = true; break; }
    this.handA = damp(this.handA == null ? 1 : this.handA, behind ? 0.4 : 1, 8, Game.dt);
    ctx.save(); ctx.globalAlpha = this.handA;
    // energia
    const max = G.stats.energyMax, ew = rl.x + rl.w - r0.x, seg = ew / max, ey = r0.y - 16;
    for (let i = 0; i < max; i++) {
      const f = clamp(Deck.energy - i, 0, 1), x = r0.x + i * seg + 2, w = seg - 4;
      roundRect(ctx, x, ey, w, 9, 4); ctx.fillStyle = 'rgba(12,9,34,0.75)'; ctx.fill();
      if (f > 0) {
        roundRect(ctx, x, ey, w * f, 9, 4);
        ctx.fillStyle = f >= 1 ? '#7fe9ff' : rgba('#7fe9ff', 0.45);
        if (f >= 1) { ctx.shadowColor = '#7fe9ff'; ctx.shadowBlur = 8; }
        ctx.fill(); ctx.shadowBlur = 0;
      }
    }
    txt(ctx, `${Math.floor(Deck.energy)}`, r0.x - 16, ey + 5, { size: 16, weight: 'bold', color: '#7fe9ff', stroke: 3 });
    // deck / descarte
    txt(ctx, `DECK ${Deck.pile.length}`, r0.x - 12, r0.y + r0.h - 30, { size: 12, align: 'right', weight: 'bold', color: '#b9b4dd', stroke: 3 });
    txt(ctx, `DESC. ${Deck.discard.length}`, r0.x - 12, r0.y + r0.h - 12, { size: 12, align: 'right', weight: 'bold', color: '#8884aa', stroke: 3 });
    for (let i = 0; i < n; i++) {
      const h = Deck.hand[i], r = this.cardRect(i);
      if (!h) { roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]); continue; }
      const c = CARD_BY_ID[h.id], ok = Deck.energy >= c.cost;
      const k = easeOutBack(clamp(h.t / 0.3, 0, 1));
      const dx = h.deny > 0 ? Math.sin(h.deny * 60) * 6 : 0;
      const lift = ok ? 6 + Math.sin(now * 3 + i) * 2 : 0;
      ctx.save();
      ctx.globalAlpha *= clamp(h.t / 0.2, 0, 1);
      drawCard(ctx, c, r.x + dx, r.y + (1 - k) * 60 - lift, r.w, r.h, { dim: !ok, glow: ok ? 14 : 0, key: this.touchUI() ? null : String(i + 1) });
      ctx.restore();
    }
    ctx.restore();
  },

  // ---------------- Apresentação do chefe ----------------
  drawBossIntro(ctx) {
    const I = G.intro, d = I.def, t = I.t;
    const inK = clamp(t / 0.5, 0, 1), outK = clamp((5 - t) / 0.4, 0, 1), a = Math.min(inK, outK);
    // tarjas de cinema
    const bar = VH * 0.16 * easeOutCubic(inK) * outK;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.globalAlpha = a; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    // faixa diagonal colorida
    ctx.save();
    ctx.globalAlpha = 0.85 * a;
    ctx.translate(VW / 2, VH / 2); ctx.rotate(-0.08);
    const g = ctx.createLinearGradient(-VW, 0, VW, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, rgba(d.color, 0.35)); g.addColorStop(0.7, rgba(d.color, 0.12)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-VW, -150, VW * 2, 300);
    ctx.fillStyle = rgba(d.color, 0.9);
    const sw = VW * 2 * clamp((t - 0.2) / 0.5, 0, 1);
    ctx.fillRect(-VW, -152, sw, 3); ctx.fillRect(VW - sw, 149, sw, 3);
    ctx.restore();
    // retrato do chefe
    const img = IMG[d.sprite], sk = clamp((t - 0.3) / 0.9, 0, 1);
    if (img) {
      const sc = Math.min(7, (VH * 0.6) / img.height), w = img.width * sc, h = img.height * sc;
      const x = VW * 0.72 - w / 2 + (1 - easeOutCubic(sk)) * VW * 0.5 + Math.sin(t * 1.3) * 8, y = VH / 2 - h / 2 + Math.sin(t * 2) * 6;
      ctx.globalAlpha = a;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * a;
      ctx.drawImage(glowSprite(d.color, 128), x - w * 0.4, y - h * 0.4, w * 1.8, h * 1.8);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x, y, w, h);
      if (t < 1.4) { ctx.globalAlpha = a * (1 - clamp((t - 0.6) / 0.8, 0, 1)); ctx.drawImage(silhouette(img, d.color), x, y, w, h); }
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 1;
    }
    // textos
    const lx = Math.max(60, VW * 0.08);
    const k1 = easeOutCubic(clamp((t - 0.5) / 0.5, 0, 1)), k2 = easeOutCubic(clamp((t - 0.9) / 0.5, 0, 1)), k3 = easeOutCubic(clamp((t - 1.5) / 0.5, 0, 1));
    txt(ctx, G.eliteFight ? 'COMBATE DE ELITE · MINICHEFE' : 'CHEFE DO SETOR ' + G.sector, lx - (1 - k1) * 200, VH / 2 - 112, { size: 16, align: 'left', weight: 'bold', color: d.color, alpha: k1 * outK });
    const nameSize = Math.min(64, (VW * 0.55) / (d.name.length * 0.62));
    txt(ctx, d.name, lx - (1 - k1) * 300, VH / 2 - 62, { size: nameSize, align: 'left', font: FONT_TITLE, color: '#fff', glow: 26, glowColor: d.color, alpha: k1 * outK });
    txt(ctx, '“' + d.title + '”', lx - (1 - k2) * 200, VH / 2 - 10, { size: 22, align: 'left', color: '#e8e4ff', alpha: k2 * outK });
    ctx.globalAlpha = k3 * outK;
    roundRect(ctx, lx, VH / 2 + 26, Math.min(520, VW * 0.5), 96, 12);
    ctx.fillStyle = 'rgba(8,6,24,0.8)'; ctx.fill(); ctx.strokeStyle = rgba(d.color, 0.8); ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = 1;
    txt(ctx, 'HABILIDADE: ' + d.ability.toUpperCase(), lx + 18, VH / 2 + 48, { size: 16, align: 'left', weight: 'bold', color: d.color, alpha: k3 * outK });
    drawLines(ctx, d.abilityDesc, lx + 18, VH / 2 + 72, Math.min(490, VW * 0.5 - 36), { size: 14, align: 'left', color: '#d6d2f5', alpha: k3 * outK });
    if (t > 0.8) txt(ctx, this.touchUI() ? 'toque para pular' : '[Espaço] pular', VW / 2, VH - bar / 2, { size: 13, color: '#8884aa', alpha: outK });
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
    txt(ctx, 'Aprimoramentos e cartas duram até o fim desta corrida', VW / 2, 108, { size: 15, color: '#b9b4dd' });

    const cw = Math.min(270, (VW - 120) / n - 24), ch = 330, gap = 24;
    const total = n * cw + (n - 1) * gap, x0 = VW / 2 - total / 2, y0 = VH / 2 - ch / 2 + 20;
    let chosen = null;
    this.choices.forEach((p, i) => {
      const k = clamp((this.perkT - i * 0.08) / 0.35, 0, 1), e = easeOutBack(k);
      const x = x0 + i * (cw + gap), y = y0 + (1 - e) * 140;
      const col = p.isCard ? p.card.color : RARITY[p.rarity].color, lvl = p.isCard ? 0 : perkLevel(p.id);
      ctx.globalAlpha = k;
      if (UI.button(ctx, x, y, cw, ch, '', { color: col, hotkey: 'Digit' + (i + 1), sound: 'select', r: 18 })) chosen = p;
      ctx.globalAlpha = k;
      drawSynergyTag(ctx, p.isCard ? 'card:' + p.card.id : p.id, x, y, cw);
      if (p.isCard) {
        drawCard(ctx, p.card, x + 8, y + 30, cw - 16, ch - 70, { glow: 16 });
        txt(ctx, 'CARTA · custo ' + p.card.cost, x + cw / 2, y + 18, { size: 13, weight: 'bold', color: '#7fe9ff', alpha: k });
        const copies = Deck.all().filter((id) => id === p.card.id).length;
        txt(ctx, copies ? `Você tem ${copies} no deck` : 'NOVA NO DECK!', x + cw / 2, y + ch - 30, { size: 13, weight: 'bold', color: copies ? '#a8a4cc' : PAL.green, alpha: k });
        if (!this.touchUI()) txt(ctx, `[${i + 1}]`, x + cw / 2, y + ch - 10, { size: 12, color: '#8884aa', alpha: k });
        ctx.globalAlpha = 1;
        return;
      }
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
        G.rerolls--; this.choices = this.rollRewards(this.minRarity); this.perkT = 0;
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
    if (G.mode3d) { const sv = st.sens3d ?? 1; if (UI.button(ctx, x, y, w, h, `SENSIBILIDADE 3D: ${['BAIXA', 'MÉDIA', 'ALTA'][sv]}`, { size: 17, color: PAL.orange })) { st.sens3d = (sv + 1) % 3; persist(); } }
    else if (UI.button(ctx, x, y, w, h, `TREMOR DE TELA: ${st.shake ? 'SIM' : 'NÃO'}`, { size: 17 })) { st.shake = !st.shake; persist(); }
    y += h + 14;
    if (UI.button(ctx, x, y, w, h, 'DESISTIR (guarda a sucata)', { color: PAL.red, size: 16 })) { this.overlay = null; G.player.dead = true; this.endRun(true); }
    // deck atual
    const deck = Deck.all().slice().sort();
    const dw = 58, dh = 78, L = VW / 2 + 190, R = VW - 24, per = Math.max(1, Math.floor((R - L) / (dw + 6)));
    const dx0 = (L + R) / 2 - (Math.min(per, deck.length) * (dw + 6)) / 2;
    if (R - L > 190) {
      txt(ctx, `SEU DECK (${deck.length})`, (L + R) / 2, 150, { size: 14, color: '#a8a4cc', weight: 'bold' });
      deck.forEach((id, i) => drawCard(ctx, CARD_BY_ID[id], dx0 + (i % per) * (dw + 6), 170 + Math.floor(i / per) * (dh + 6), dw, dh, {}));
    }
    // sinergias (ativas brilham; as outras mostram o que falta) e armas
    const SL = 24, SR = VW / 2 - 190;
    if (SR - SL > 220) {
      const nOn = SYNERGIES.filter((sy) => hasSyn(sy.id)).length;
      txt(ctx, `SINERGIAS (${nOn}/${SYNERGIES.length})`, (SL + SR) / 2, 150, { size: 14, color: '#a8a4cc', weight: 'bold' });
      SYNERGIES.forEach((sy, i) => {
        const on = hasSyn(sy.id), yy = 178 + i * 32;
        txt(ctx, (on ? '⚡ ' : '') + sy.name, SL + 6, yy, { size: 13, weight: 'bold', align: 'left', color: on ? sy.color : '#6d6a8e' });
        txt(ctx, sy.needs.map((n) => (synNeedMet(n) ? '✓ ' : '') + synNeedName(n)).join(' + '), SL + 6, yy + 14, { size: 10, align: 'left', color: on ? '#d6d2f5' : '#57547a' });
      });
      const wd = weaponDef(), w2 = G.weapon2 && WEAPON_BY_ID[G.weapon2];
      txt(ctx, 'ARMA: ' + wd.name + (w2 ? '  ·  RESERVA: ' + w2.name : ''), SL + 6, 178 + SYNERGIES.length * 32 + 6, { size: 12, weight: 'bold', align: 'left', color: wd.color });
    }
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
