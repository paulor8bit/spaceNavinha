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

function createRun() {
  const ship = SHIPS.find((s) => s.id === SAVE.ship && shipUnlocked(s)) || SHIPS[0];
  const stats = buildStats(ship);
  G = {
    ship, stats, enemies: [], pBullets: [], eBullets: [], pickups: [], beams: [], emp: null, boss: null,
    sector: 1, wave: 0, wavesPerSector: 4, phase: 'intro', phaseT: 0, budget: 0, waveBudget: 1, spawnT: 0,
    score: 0, scrap: 0, kills: 0, elites: 0, bosses: 0, time: 0, combo: 0, comboT: 0, bestCombo: 0,
    perks: {}, rerolls: stats.rerolls, banner: null, magnetAll: false, afterPerk: null, ended: false,
  };
  G.player = new Player(stats, ship);
  const starts = (ship.startPerks || []).slice();
  for (let i = 0; i < metaLvl('arsenal'); i++) starts.push(pick(PERKS.filter((p) => p.rarity === 'common')).id);
  for (const id of starts) applyPerk(PERK_BY_ID[id]);
  G.player.hp = G.stats.maxHp;
}

const Director = {
  hpMul() { return 1 + (G.sector - 1) * 0.65 + (G.wave - 1) * 0.1; },
  bspd() { return 1 + Math.min(0.6, (G.sector - 1) * 0.1); },
  fireMul() { return 1 + Math.min(1.2, (G.sector - 1) * 0.15) + (G.wave - 1) * 0.04; },
  eliteChance() { return Math.min(0.35, 0.02 + (G.sector - 1) * 0.07 + G.wave * 0.012); },
  theme() { return THEMES[(G.sector - 1) % THEMES.length]; },

  setPhase(p) { G.phase = p; G.phaseT = 0; },
  banner(title, sub, color, dur = 2) { G.banner = { title, sub, color, t: 0, dur }; },

  start() {
    Background.setTheme(0, true);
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
        if (G.phaseT > 3) { G.boss = new Boss(); G.enemies.push(G.boss); this.setPhase('boss'); }
        break;
      case 'bossDead': this.bossDeathSeq(dt); break;
      case 'warp': if (G.phaseT > 2.4) { Background.warpTarget = 0; this.startWave(); } break;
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
    const bonus = Math.round((10 + G.sector * 5 + G.wave * 3) * G.stats.scrapMul);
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
    const n = G.afterPerk;
    if (n === 'boss') {
      this.setPhase('bossWarn');
      this.banner('ALERTA', 'CHEFE SE APROXIMANDO', PAL.red, 3);
      Sound.play('warning');
    } else if (n === 'sector') {
      G.sector++; G.wave = 0;
      Background.setTheme(G.sector - 1);
      Background.warpTarget = 1;
      this.setPhase('warp');
      this.banner(`SETOR ${G.sector}`, this.theme().name, this.theme().accent, 2.3);
      Sound.play('charge');
    } else this.startWave();
  },

  onBossKilled(b) {
    b.dying = 0.001;
    this.setPhase('bossDead');
    for (const e of G.eBullets) FX.glow(e.x, e.y, e.color, 1, 60, 0.4, 16);
    G.eBullets = [];
    for (const bm of G.beams) bm.dead = true;
    G.bosses++;
    G.score += b.value;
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
      this.openPerk('sector', 'rare');
    }
  },

  onPlayerDeath() { this.setPhase('dying'); G.magnetAll = false; },
};
