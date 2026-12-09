'use strict';
// ---------- Nave do jogador ----------
const SHIP_SCALE = 3.6;

class Player {
  constructor(stats, ship) {
    this.s = stats; this.ship = ship;
    const sp = SHIP_SPRITES[ship.id];
    this.img = sp.img; this.white = sp.white;
    this.w = this.img.width * SHIP_SCALE; this.h = this.img.height * SHIP_SCALE;
    this.x = -80; this.y = VH / 2; this.vx = 0; this.vy = 0;
    this.r = 9; this.bodyR = 26;
    this.hp = stats.maxHp; this.shield = stats.shieldStart;
    this.inv = 2.5; this.fireT = 0.4; this.missileT = 1.2; this.droneT = 0; this.droneA = 0; this.regenT = 0;
    this.overclock = 0; this.laserT = 0; this.blades = 0; this.tilt = 0; this.flash = 0; this.dead = false;
    this.star = 0; this.muzzle = 0; this.revives = stats.revive; this.entering = true;
  }

  dronePos(i) {
    const n = this.s.drones, a = this.droneA + (i / n) * TAU;
    return { x: this.x + Math.cos(a) * 70, y: this.y + Math.sin(a) * 58 };
  }

  update(dt) {
    if (this.dead) return;
    const s = this.s;
    if (this.entering) {
      this.x = damp(this.x, 170, 4, dt);
      if (this.x > 160) this.entering = false;
    } else {
      let ax = (Input.down('ArrowRight', 'KeyD') ? 1 : 0) - (Input.down('ArrowLeft', 'KeyA') ? 1 : 0);
      let ay = (Input.down('ArrowDown', 'KeyS') ? 1 : 0) - (Input.down('ArrowUp', 'KeyW') ? 1 : 0);
      if (ax && ay) { ax *= 0.7071; ay *= 0.7071; }
      const focus = Input.down('ShiftLeft', 'ShiftRight') ? 0.5 : 1;
      this.vx = damp(this.vx, ax * s.speed * focus, 16, dt);
      this.vy = damp(this.vy, ay * s.speed * focus, 16, dt);
      let nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      this.tiltV = this.vy;
      if (Input.dragX || Input.dragY) {
        const k = 1.35; // sensibilidade do arrasto no toque
        nx += Input.dragX * k; ny += Input.dragY * k;
        this.tiltV = clamp((Input.dragY * k) / Math.max(dt, 0.001), -s.speed, s.speed);
      }
      this.x = clamp(nx, 46, VW - 60);
      this.y = clamp(ny, 34, VH - 34);
    }
    this.tilt = damp(this.tilt, clamp((this.tiltV || 0) / s.speed, -1, 1) * 0.22, 10, dt);

    this.inv = Math.max(0, this.inv - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.star = Math.max(0, this.star - dt);
    this.muzzle = Math.max(0, this.muzzle - dt);

    // tiro principal
    const firing = SAVE.settings.autoFire || Input.lastType === 'touch' || Input.down('Space', 'KeyJ', 'KeyZ');
    this.fireT -= dt;
    this.overclock = Math.max(0, this.overclock - dt);
    Arms.update(dt, (k) => this.fireCharged(k));
    if (firing && this.fireT <= 0 && !this.entering && this.laserT <= 0 && !this.charge) { this.fireT = Math.max(0, this.fireT) + s.fireDelay * weaponDef().delay * (this.overclock > 0 ? 0.5 : 1); this.fire(); }
    if (this.fireT < -0.5) this.fireT = 0;

    // mísseis
    if (s.missiles > 0) {
      this.missileT -= dt;
      if (this.missileT <= 0 && G.enemies.length) {
        this.missileT = Math.max(0.55, 1.6 - 0.2 * s.missiles);
        for (let i = 0; i < s.missiles; i++) {
          const side = i % 2 ? -1 : 1;
          spawnMissile(this.x, this.y + side * 18, side * (0.9 + 0.25 * Math.floor(i / 2)));
        }
        Sound.play('missile');
      }
    }

    // drones
    if (s.drones > 0) {
      this.droneA += dt * 2.6;
      this.droneT -= dt;
      if (this.droneT <= 0 && !this.entering) {
        this.droneT = 0.45;
        for (let i = 0; i < s.drones; i++) { const d = this.dronePos(i); spawnPBullet(d.x + 10, d.y, 0, 0.55, 'drone'); }
      }
    }

    // regeneração de escudo
    if (s.shieldRegen > 0 && this.shield < s.shieldMax) {
      this.regenT += dt;
      if (this.regenT >= s.shieldRegen) {
        this.regenT = 0; this.shield++;
        FX.ring(this.x, this.y, PAL.cyan, 20, 90, 0.5, 4);
        Sound.play('shieldUp');
      }
    }

    // rastro do motor
    const ex = this.x - this.w * 0.42, ey = this.y + Math.sin(this.tilt) * -10;
    FX.glow(ex, ey, Math.random() < 0.5 ? PAL.cyan : '#4f8bff', 1, 30, 0.35, 22, -rand(420, 650), rand(-20, 20));
    if (this.star > 0) FX.glow(this.x + rand(-30, 30), this.y + rand(-25, 25), PAL.gold, 1, 40, 0.4, 24);
  }

  fire() {
    const s = this.s, n = s.shots, w = weaponDef();
    if (w.fan) { // leque: o multitiro acrescenta 2 tiros por nível
      const k = w.fan + (n - 1) * 2;
      for (let i = 0; i < k; i++) spawnPBullet(this.x + this.w * 0.4, this.y, (i / (k - 1) - 0.5) * w.fanAng, w.dmg, 'bolt', w);
    } else {
      const step = n > 1 ? Math.min(0.12, 0.5 / (n - 1)) : 0;
      for (let i = 0; i < n; i++) {
        const off = i - (n - 1) / 2;
        spawnPBullet(this.x + this.w * 0.4, this.y + off * 7, off * step + (w.jitter ? rand(-w.jitter, w.jitter) : 0), w.dmg, 'bolt', w);
      }
    }
    for (let i = 0; i < s.rear; i++) spawnPBullet(this.x - this.w * 0.35, this.y + (s.rear > 1 ? (i ? 10 : -10) : 0), Math.PI);
    this.muzzle = 0.05;
    Sound.play('shoot');
  }

  // tiro carregado: segurar C / botão direito / botão CARGA e soltar
  fireCharged(k) {
    const s = this.s, crit = Math.random() < s.crit, spd = s.bulletSpeed * 1.25;
    G.pBullets.push({
      x: this.x + this.w * 0.45, y: this.y, ang: 0, spd, vx: spd, vy: 0,
      dmg: s.damage * (3 + 9 * k) * (crit ? s.critMul : 1), crit, pierce: 99, hits: [], r: 16 + 26 * k,
      kind: 'charge', k, life: 1.6, dead: false,
    });
    this.fireT = 0.25; this.muzzle = 0.12;
    FX.ring(this.x + 40, this.y, k >= 1 ? PAL.yellow : PAL.cyan, 10, 60 + 80 * k, 0.35, 6);
    FX.shake(0.15 + 0.35 * k);
    Sound.play(k >= 1 ? 'laser' : 'missile');
  }

  hurt() {
    if (this.inv > 0 || this.star > 0 || this.dead || this.entering) return;
    G.combo = 0; G.comboT = 0;
    if (this.shield > 0) {
      this.shield--; this.inv = 1.0; this.regenT = 0;
      FX.ring(this.x, this.y, PAL.cyan, 30, 140, 0.5, 6);
      if (hasSyn('fortress')) { for (const b of G.eBullets) if (dist2(b.x, b.y, this.x, this.y) < 230 * 230) b.dead = true; FX.ring(this.x, this.y, '#ffffff', 30, 230, 0.5, 8); }
      FX.spark(this.x, this.y, PAL.cyan, 24, 500, 0.5, 2);
      FX.shake(0.3); FX.hitstop = 0.05;
      Sound.play('shield');
      return;
    }
    this.hp--; this.inv = 1.5; this.flash = 0.15;
    FX.shake(0.55); FX.flash('#ff2040', 0.3); FX.hitstop = 0.08;
    FX.spark(this.x, this.y, PAL.pink, 20, 450, 0.5, 2.5);
    Sound.play('hurt');
    if (this.hp <= 0) this.die();
  }

  // um inimigo escapou pela esquerda: dano como se tivesse sido atingido (vários de uma vez = 1 dano)
  breach(e) {
    if (this.dead || this.entering || G.phase === 'dying' || G.time < (this.breachCd || 0)) return;
    this.breachCd = G.time + 1.2;
    G.breaches = (G.breaches || 0) + 1;
    G.combo = 0; G.comboT = 0;
    const y = clamp(e.y, 40, VH - 40);
    FX.text(70, y, 'ESCAPOU!', PAL.red, 22, 1.2);
    FX.spark(4, y, PAL.red, 24, 420, 0.5, 2.5, 0, 0.9);
    FX.shake(0.45); FX.flash('#ff2040', 0.25);
    G.breachFx = 1;
    if (this.shield > 0) { this.shield--; this.regenT = 0; Sound.play('shield'); return; }
    this.hp--; this.flash = 0.15;
    Sound.play('hurt');
    if (this.hp <= 0) this.die();
  }

  die() {
    if (this.revives > 0) {
      this.revives--;
      this.hp = Math.ceil(this.s.maxHp / 2); this.inv = 3;
      triggerEMP(this.x, this.y, 1.6);
      FX.text(this.x, this.y - 60, 'RENASCER!', PAL.gold, 32, 1.4);
      FX.ring(this.x, this.y, PAL.gold, 20, 300, 0.8, 10);
      Sound.play('life');
      return;
    }
    this.dead = true;
    FX.explode(this.x, this.y, PAL.cyan, 2.2);
    FX.explode(this.x + 20, this.y - 10, PAL.pink, 1.4);
    FX.flash('#ffffff', 0.6);
    Sound.play('bigboom');
    Director.onPlayerDeath();
  }

  draw(ctx) {
    if (this.dead) return;
    const blink = this.inv > 0 && this.star <= 0 && Math.floor(this.inv * 18) % 2 === 0;
    const fl = 0.75 + Math.random() * 0.5;
    const ex = this.x - this.w * 0.45;

    // chama do motor
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite('#3ef2ff'), ex - 34 * fl, this.y - 15 * fl, 50 * fl, 30 * fl);
    ctx.drawImage(glowSprite('#ffffff'), ex - 14 * fl, this.y - 7, 22 * fl, 14);
    if (this.muzzle > 0) ctx.drawImage(glowSprite('#bff8ff'), this.x + this.w * 0.3, this.y - 22, 44, 44);
    if (this.charge > 0) { // energia acumulando no bico da nave
      const k = Arms.chargeK(), s = 14 + 46 * k + Math.sin(performance.now() / 30) * 3 * k, col = k >= 1 ? PAL.yellow : PAL.cyan;
      ctx.drawImage(glowSprite(col, 128), this.x + this.w * 0.45 - s, this.y - s, s * 2, s * 2);
      ctx.drawImage(glowSprite('#ffffff'), this.x + this.w * 0.45 - s * 0.35, this.y - s * 0.35, s * 0.7, s * 0.7);
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath(); ctx.arc(this.x, this.y, 46, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 3; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
    }
    if (this.star > 0) {
      const c = `hsl(${(performance.now() / 3) % 360},100%,60%)`;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(performance.now() / 60);
      ctx.drawImage(glowSprite(PAL.gold, 128), this.x - 90, this.y - 90, 180, 180);
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.x, this.y, 62, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';

    if (!blink) {
      ctx.save();
      ctx.translate(this.x, this.y); ctx.rotate(this.tilt);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.img, -this.w / 2, -this.h / 2, this.w, this.h);
      if (this.flash > 0) { ctx.globalAlpha = this.flash / 0.15; ctx.drawImage(this.white, -this.w / 2, -this.h / 2, this.w, this.h); ctx.globalAlpha = 1; }
      ctx.imageSmoothingEnabled = true;
      ctx.restore();
    }

    // escudo
    if (this.shield > 0) {
      const sh = IMG.shieldFx, sz = 175;
      ctx.globalAlpha = 0.55 + 0.1 * Math.sin(performance.now() / 200);
      if (sh) {
        const f = Math.floor(performance.now() / 45) % 20;
        ctx.drawImage(sh, (f % 5) * 192, Math.floor(f / 5) * 192, 192, 192, this.x - sz / 2, this.y - sz / 2, sz, sz);
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(PAL.cyan, 0.5); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, 66, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // drones
    for (let i = 0; i < this.s.drones; i++) {
      const d = this.dronePos(i);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite(PAL.purple), d.x - 22, d.y - 22, 44, 44);
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(this.droneA * 2);
      ctx.fillStyle = '#e9dcff'; ctx.strokeStyle = PAL.purple; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, 7); ctx.lineTo(-10, 0); ctx.lineTo(0, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // núcleo (hitbox real) visível
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite(PAL.pink), this.x - 14, this.y - 14, 28, 28);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(this.x, this.y, 3.5, 0, TAU); ctx.fill();
  }
}
