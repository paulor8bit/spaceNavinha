'use strict';
// ---------- Colisões, dano e mortes ----------
function comboMult() { return 1 + Math.min(G.combo, 40) * 0.05; }

function damageEnemy(e, dmg, crit, x, y) {
  if (e.dead || e.dying || e.entering) return;
  e.hp -= dmg; e.flash = 0.08;
  if (SAVE.settings.numbers) {
    const n = Math.max(1, Math.round(dmg * 10));
    FX.text(x, y - 12, crit ? n + '!' : String(n), crit ? PAL.yellow : '#ffffff', crit ? 22 : 14, crit ? 0.8 : 0.5);
  }
  FX.spark(x, y, crit ? PAL.yellow : '#bff8ff', crit ? 7 : 3, 260, 0.22, 2);
  Sound.play('hit');
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  if (e.isBoss) { Director.onBossKilled(e); return; }
  e.dead = true;
  G.kills++;
  if (e.elite) G.elites++;
  G.combo++; G.comboT = 2.6; G.bestCombo = Math.max(G.bestCombo, G.combo);
  G.score += Math.round(e.value * comboMult());
  Deck.gain((e.elite ? 0.6 : e.d.hazard ? 0.05 : 0.12) * G.stats.energyRate);
  const col = e.elite ? e.elite.color : e.d.color;
  FX.explode(e.x, e.y, col, e.d.boom * (e.elite ? 1.3 : 1));
  if (e.elite || e.type === 'tank') FX.hitstop = Math.max(FX.hitstop, 0.04);
  Sound.play('kill');

  const [a, b] = e.d.scrap;
  dropScrap(e.x, e.y, randInt(a, b) * (e.elite ? 4 : 1));
  const s = G.stats, m = e.elite ? 4 : 1;
  if (Math.random() < s.healDrop * m) spawnPickup('heal', e.x, e.y);
  else if (Math.random() < 0.012 * m) spawnPickup('shield', e.x, e.y);
  else if (Math.random() < 0.004 * m) spawnPickup('star', e.x, e.y);

  if (e.type === 'mine') { for (let i = 0; i < 8; i++) spawnEBullet(e.x, e.y, (i / 8) * TAU + 0.2, 170, { color: PAL.red }); }
  if (e.elite && e.elite.volatile) {
    for (let i = 0; i < 10; i++) spawnEBullet(e.x, e.y, (i / 10) * TAU + rand(0.3), 180, { color: PAL.orange });
  }
}

function bulletHit(b, e) {
  damageEnemy(e, b.dmg, b.crit, b.x, b.y);
  const s = G.stats;
  // sinergia: mísseis de fragmentação
  if (b.kind === 'missile' && hasSyn('frag')) {
    for (let i = 0; i < 6; i++) spawnPBullet(b.x, b.y, (i / 6) * TAU + rand(0.3), 0.6, 'shard');
    FX.ring(b.x, b.y, PAL.orange, 6, 70, 0.3, 4);
  }
  // sinergia: tiro fatal (crítico explode)
  if (b.crit && hasSyn('critboom')) {
    const R2 = 120 * 120;
    FX.ring(b.x, b.y, PAL.yellow, 10, 120, 0.4, 6); FX.glow(b.x, b.y, PAL.yellow, 3, 60, 0.35, 50);
    for (const o of G.enemies) if (o !== e && !o.dead && dist2(o.x, o.y, b.x, b.y) < R2 + o.r * o.r) damageEnemy(o, b.dmg * 0.8, false, o.x, o.y);
  }
  if (s.explosive > 0 && b.kind !== 'drone' && b.kind !== 'shard') {
    const R = 45 + 22 * s.explosive, R2 = R * R;
    FX.ring(b.x, b.y, PAL.orange, 6, R, 0.3, 4);
    FX.glow(b.x, b.y, PAL.orange, 2, 40, 0.3, 40);
    for (const o of G.enemies) if (o !== e && !o.dead && dist2(o.x, o.y, b.x, b.y) < R2 + o.r * o.r) damageEnemy(o, b.dmg * 0.5, false, o.x, o.y);
  }
  if ((s.chain > 0 && Math.random() < s.chain) || (b.kind === 'drone' && hasSyn('stormdrone'))) {
    const pts = [[e.x, e.y]], used = [e];
    let cur = e;
    for (let i = 0; i < 3; i++) {
      const n = nearestEnemy(cur.x, cur.y, 230, used);
      if (!n) break;
      used.push(n); pts.push([n.x, n.y]);
      damageEnemy(n, b.dmg * 0.6, false, n.x, n.y);
      cur = n;
    }
    if (pts.length > 1) FX.lightning(pts, '#9fd8ff');
  }
}

const Combat = {
  update() {
    const p = G.player, E = G.enemies;

    // orbes de escudo do chefe bloqueiam tiros
    const boss = G.boss;
    if (boss && boss.nodes && !boss.dying && !boss.entering) {
      for (const n of boss.nodes) {
        if (n.dead) continue;
        const np = boss.def.nodePos(boss, n);
        for (const b of G.pBullets) {
          if (b.dead || dist2(b.x, b.y, np.x, np.y) > (b.r + 17) ** 2) continue;
          if (b.kind === 'plasma') { explodePlasma(b); n.hp -= 9 * G.stats.damage; }
          else { b.dead = true; n.hp -= b.dmg; }
          FX.spark(b.x, b.y, boss.color, 5, 250, 0.25, 2); Sound.play('hit');
          if (n.hp <= 0) { n.dead = true; FX.explode(np.x, np.y, boss.color, 1); break; }
        }
      }
    }

    // projéteis do jogador x inimigos
    for (const b of G.pBullets) {
      if (b.dead) continue;
      for (const e of E) {
        if (e.dead || e.dying || e.entering || b.hits.includes(e)) continue;
        const rr = e.r + b.r;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          if (b.kind === 'plasma') { explodePlasma(b); break; }
          b.hits.push(e);
          bulletHit(b, e);
          if (b.pierce-- <= 0) { b.dead = true; break; }
        }
      }
    }

    if (p.dead) return;

    // drones bloqueiam balas
    for (let i = 0; i < G.stats.drones; i++) {
      const d = p.dronePos(i);
      for (const b of G.eBullets) if (!b.dead && dist2(b.x, b.y, d.x, d.y) < (b.r + 12) ** 2) { b.dead = true; FX.spark(b.x, b.y, PAL.purple, 4, 200, 0.2, 2); }
    }

    // balas inimigas x jogador (com "raspão" que carrega o EMP)
    for (const b of G.eBullets) {
      if (b.dead) continue;
      const d2 = dist2(b.x, b.y, p.x, p.y), rr = b.r + p.r;
      if (d2 < rr * rr) {
        if (p.inv <= 0 && p.star <= 0 && !p.entering) { b.dead = true; FX.spark(b.x, b.y, b.color, 8, 250, 0.3, 2); p.hurt(); }
      } else if (!b.grazed && d2 < (rr + 26) ** 2) {
        b.grazed = true;
        Deck.gain(0.08 * G.stats.energyRate);
        G.score += 3;
        FX.spark(p.x, p.y, '#ffffff', 2, 160, 0.2, 1.5);
        Sound.play('graze');
      }
    }

    // colisão de corpo
    for (const e of E) {
      if (e.dead || e.dying || e.entering) continue;
      const rr = e.r * 0.78 + p.bodyR * 0.6;
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
        if (p.star > 0) damageEnemy(e, 8 * G.stats.damage, false, e.x, e.y);
        else if (p.inv <= 0 && !p.entering) { p.hurt(); damageEnemy(e, 3 * G.stats.damage, false, e.x, e.y); }
      }
    }

    // laser do chefe
    for (const bm of G.beams) {
      if (bm.state !== 'fire') continue;
      const dx = p.x - bm.x, dy = p.y - bm.y, along = dx * Math.cos(bm.a) + dy * Math.sin(bm.a);
      if (along < 0) continue;
      const perp = Math.abs(-dx * Math.sin(bm.a) + dy * Math.cos(bm.a));
      if (perp < 22 + p.r) p.hurt();
    }
  },
};
