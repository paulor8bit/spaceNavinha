'use strict';
// ---------- Diretor da corrida: setores, ondas, chefes e dificuldade ----------
let G = null;

const GROUPS = [
  { cost: 3, w: 10, minWave: 1, spawn() { const n = randInt(3, 4), y0 = rand(150, VH - 150); for (let i = 0; i < n; i++) spawnEnemy('grunt', VW + 60 + i * 24, clamp(y0 + (i - (n - 1) / 2) * 80, 60, VH - 60), { phase: 0.6 * i }); } },
  { cost: 1, w: 5, minWave: 1, spawn() { spawnEnemy('grunt', VW + 60, rand(80, VH - 80)); } },
  { cost: 4, w: 8, minWave: 2, spawn() { const y0 = rand(130, VH - 130); for (let i = 0; i < 6; i++) spawnEnemy('swarm', VW + 60 + i * 48, y0, { phase: i * 0.45 }); } },
  { cost: 4, w: 7, minWave: 2, spawn() { const n = G.sector >= 3 ? 2 : 1; for (let i = 0; i < n; i++) spawnEnemy('shooter', VW + 60 + i * 60, rand(100, VH - 100)); } },
  { cost: 4, w: 6, minWave: 3, spawn() { const n = randInt(2, 3); for (let i = 0; i < n; i++) spawnEnemy('diver', VW + 60 + i * 70, rand(80, VH - 80)); } },
  { cost: 8, w: 4, minWave: 4, spawn() { spawnEnemy('tank', VW + 90, rand(160, VH - 160)); } },
];

// chefe da luta atual: o do mapa, ou o minichefe do sistema de elite
function bossKey() { return G.eliteFight ? G.eliteBoss : G.map.boss; }

function createRun() {
  const ship = SHIPS.find((s) => s.id === SAVE.ship && shipUnlocked(s)) || SHIPS[0];
  const stats = buildStats(ship);
  G = {
    ship, stats, enemies: [], pBullets: [], eBullets: [], pickups: [], beams: [], emp: null, boss: null,
    sector: 1, wave: 0, wavesPerSector: 4, phase: 'intro', phaseT: 0, budget: 0, waveBudget: 1, spawnT: 0,
    score: 0, scrap: 0, kills: 0, elites: 0, bosses: 0, time: 0, combo: 0, comboT: 0, bestCombo: 0,
    perks: {}, rerolls: stats.rerolls, banner: null, magnetAll: false, afterPerk: null, ended: false,
    map: MAPS[0], visited: [MAPS[0].id], galaxy: newGalaxy(), scrapExtra: 0, breaches: 0, weapon: 'blaster', weapon2: null, eventsSeen: [], syn: {}, strikes: [], turrets: [], vortices: [], timewarp: 0, cardsPlayed: 0, intro: null,
  };
  G.player = new Player(stats, ship);
  const starts = (ship.startPerks || []).slice();
  for (let i = 0; i < metaLvl('arsenal'); i++) starts.push(pick(PERKS.filter((p) => p.rarity === 'common')).id);
  for (const id of starts) applyPerk(PERK_BY_ID[id]);
  G.player.hp = G.stats.maxHp;
  Deck.init(ship.deck || SHIPS[0].deck);
  Hazards.reset();
}

const Director = {
  hpMul() { return 1 + (G.sector - 1) * 0.65 + (G.wave - 1) * 0.1; },
  bspd() { return 1 + Math.min(0.6, (G.sector - 1) * 0.1); },
  fireMul() { return 1 + Math.min(1.2, (G.sector - 1) * 0.15) + (G.wave - 1) * 0.04; },
  eliteChance() { return Math.min(0.35, 0.02 + (G.sector - 1) * 0.07 + G.wave * 0.012); },
  theme() { return G.map; },

  setPhase(p) { G.phase = p; G.phaseT = 0; },
  banner(title, sub, color, dur = 2) { G.banner = { title, sub, color, t: 0, dur }; },

  start() {
    Background.setTheme(G.map, true);
    Background.warpTarget = 0;
    this.startWave();
  },

  startWave() {
    G.wave++;
    G.budget = 5 + G.sector * 5 + G.wave * 3;
    G.waveBudget = G.budget;
    G.spawnT = 0.5;
    this.setPhase('intro');
    const th = this.theme();
    this.banner(`ONDA ${G.wave}/${G.wavesPerSector}`, G.wave === 1 ? `SETOR ${G.sector} · ${th.name}` : null, th.accent, 1.8);
    Sound.play('wave');
  },

  progress() {
    if (G.phase !== 'wave' && G.phase !== 'intro') return 1;
    const left = G.budget + G.enemies.length * 1.2;
    return clamp(1 - left / (G.waveBudget + 2), 0, 1);
  },

  update(dt) {
    G.phaseT += dt;
    switch (G.phase) {
      case 'intro': if (G.phaseT > 1.5) this.setPhase('wave'); break;
      case 'wave':
        this.spawnStep(dt);
        if (G.budget <= 0 && G.enemies.length === 0) this.waveClear();
        break;
      case 'clear': if (G.phaseT > 1.6) { G.magnetAll = false; this.openPerk(G.wave >= G.wavesPerSector ? 'boss' : 'wave'); } break;
      case 'bossWarn':
        if (G.phaseT > 1.6 && !G.intro) { G.intro = { def: BOSSES[bossKey()], t: 0, skip: false }; Sound.play('boss'); Sound.setDuck(0.3); }
        if (G.intro) {
          G.intro.t += dt;
          if (G.intro.t > 5 || G.intro.skip) {
            G.intro = null; Sound.setDuck(1);
            G.boss = new Boss(bossKey());
            if (G.eliteFight) { G.boss.maxHp *= 0.55; G.boss.hp = G.boss.maxHp; }
            G.enemies.push(G.boss); this.setPhase('boss');
            FX.shake(0.6); FX.flash(G.boss.color, 0.3);
          }
        }
        break;
      case 'bossDead': this.bossDeathSeq(dt); break;
      case 'warp':
        if (G.phaseT > 2.4) {
          Background.warpTarget = 0;
          if (G.eliteFight) { this.setPhase('bossWarn'); this.banner('ALERTA', 'NAVE DE ELITE SE APROXIMANDO', PAL.red, 3); Sound.play('warning'); }
          else this.startWave();
        }
        break;
      case 'dying': if (G.phaseT > 1.5) Play.endRun(); break;
    }
  },

  spawnStep(dt) {
    G.spawnT -= dt;
    const cap = 8 + G.sector * 3;
    if (G.spawnT > 0 || G.budget <= 0 || G.enemies.length >= cap) return;
    const avail = GROUPS.filter((g) => (G.sector > 1 || G.wave >= g.minWave) && g.cost <= Math.max(G.budget, 3));
    const g = weightedPick(avail, (q) => q.w);
    g.spawn();
    G.budget -= g.cost;
    G.spawnT = Math.max(0.8, 2.4 - G.sector * 0.2 - G.wave * 0.12) + rand(0, 0.6);
  },

  waveClear() {
    this.setPhase('clear');
    G.magnetAll = true;
    const bonus = Math.round((10 + G.sector * 5 + G.wave * 3) * G.stats.scrapMul * (1 + G.map.scrapBonus + G.scrapExtra));
    G.scrap += bonus;
    G.score += 250 * G.sector;
    const p = G.player;
    if (G.stats.waveHeal && p.hp < G.stats.maxHp) { p.hp = Math.min(G.stats.maxHp, p.hp + G.stats.waveHeal); FX.text(p.x, p.y - 50, 'REPARO', PAL.green, 20); }
    this.banner('ONDA COMPLETA', `+${bonus} sucata`, PAL.green, 1.5);
    Sound.play('wave');
  },

  openPerk(next, minRarity) {
    G.afterPerk = next;
    this.setPhase('perk');
    Play.openPerks(minRarity);
  },

  afterPerk() {
    if (G.mode3d) return Play3D.afterPerk();
    const n = G.afterPerk;
    if (n === 'boss') {
      this.setPhase('bossWarn');
      this.banner('ALERTA', 'CHEFE SE APROXIMANDO', PAL.red, 3);
      Sound.play('warning');
    } else if (n === 'sector' || n === 'elite') {
      G.eliteFight = false;
      this.setPhase('route');
      Play.openRoutes();
    } else this.startWave();
  },

  // sistema de elite: só um minichefe (sem ondas), não avança o setor
  chooseElite(nd) {
    G.eliteFight = true; G.eliteBoss = nd.eliteBoss; G.wave = 0;
    G.map = nd.map; G.visited.push(nd.map.id);
    Background.setTheme(nd.map);
    Background.warpTarget = 1;
    Hazards.reset();
    G.strikes = [];
    this.setPhase('warp');
    this.banner('COMBATE DE ELITE', `${nd.name} · ${BOSSES[nd.eliteBoss].name}`, PAL.red, 2.3);
    Sound.play('charge');
  },

  chooseRoute(m, sysName) {
    G.sector++; G.wave = 0;
    G.map = m; G.visited.push(m.id);
    Background.setTheme(m);
    Background.warpTarget = 1;
    Hazards.reset();
    G.strikes = [];
    this.setPhase('warp');
    this.banner(`SETOR ${G.sector}`, `${sysName || m.name} · ${m.hazardName}`, m.accent, 2.3);
    Sound.play('charge');
  },

  onBossKilled(b) {
    b.dying = 0.001;
    this.setPhase('bossDead');
    for (const e of G.eBullets) FX.glow(e.x, e.y, e.color, 1, 60, 0.4, 16);
    G.eBullets = [];
    for (const bm of G.beams) bm.dead = true;
    G.bosses++;
    G.score += b.value;
    b.pull = 0; b.pullBase = 0;
    for (const e of G.enemies) if (e !== b && (e.owner === b || e.type === 'decoy')) { e.dead = true; FX.explode(e.x, e.y, b.color, 0.8); }
    G.strikes = G.strikes.filter((s) => !s.hostile);
    FX.flash('#ffffff', 0.5); FX.hitstop = 0.15;
    Sound.play('bigboom');
  },

  bossDeathSeq(dt) {
    const b = G.boss;
    if (!b) return;
    if (!b.dead) {
      b.dying += dt; b.boomT -= dt;
      if (b.boomT <= 0) {
        b.boomT = 0.11;
        FX.explode(b.x + rand(-b.w / 2, b.w / 2) * 0.8, b.y + rand(-b.h / 2, b.h / 2) * 0.8, pick([b.color, PAL.orange, '#ffffff']), rand(0.8, 1.4));
        Sound.play('kill');
      }
      if (b.dying > 2.2) {
        b.dead = true;
        FX.explode(b.x, b.y, b.color, 4);
        FX.ring(b.x, b.y, '#ffffff', 30, 700, 0.9, 16);
        FX.flash('#ffffff', 0.8); FX.shake(1);
        Sound.play('bigboom');
        dropScrap(b.x, b.y, 40 + 20 * G.sector);
        spawnPickup('heal', b.x, b.y - 40); spawnPickup('heal', b.x, b.y + 40);
        this.banner('CHEFE DERROTADO', `+${fmtNum(b.value)} pontos`, PAL.gold, 2.2);
      }
    } else if (G.phaseT > 3) G.magnetAll = true;
    if (G.phaseT > 4.4) {
      G.magnetAll = false; G.boss = null;
      this.openPerk(G.eliteFight ? 'elite' : 'sector', 'rare');
    }
  },

  onPlayerDeath() { this.setPhase('dying'); G.magnetAll = false; },
};
