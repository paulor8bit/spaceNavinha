'use strict';
// ---------- Fundo com parallax: sensação de viagem ----------
// Camadas (do fundo para a frente): gradiente, textura de nebulosa, nuvens de nebulosa,
// planeta, estrelas distantes/médias/próximas, asteroides ao fundo e, por cima de tudo,
// poeira espacial veloz e asteroides desfocados em primeiro plano.
const Background = {
  stars: [], nebula: [], dust: [], rocks: [], fgRocks: [], planet: null,
  theme: THEMES[0], prevTheme: null, mix: 1,
  warp: 0, warpTarget: 0, bgScroll: 0, vignette: null,
  speedMul: 1, cruise: 1, camY: 0, camTarget: 0, rockT: 2, fgRockT: 6,
  // f = fator de parallax vertical (quanto a camada se desloca quando a nave sobe/desce)
  LAYERS: [{ n: 80, spd: 35, size: 1, f: 0.04 }, { n: 60, spd: 110, size: 1.6, f: 0.1 }, { n: 34, spd: 320, size: 2.4, f: 0.2 }],

  init() {
    this.stars = [];
    this.LAYERS.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) this.stars.push({ x: rand(VW), y: rand(VH), l: li, tw: rand(TAU) });
    });
    this.nebula = [];
    for (let i = 0; i < 6; i++) this.nebula.push({ x: rand(VW * 1.4), y: rand(VH), r: rand(260, 520), c: i % 2, a: rand(0.12, 0.26) });
    this.dust = [];
    for (let i = 0; i < 26; i++) this.dust.push(this.newDust(rand(VW)));
    this.rocks = []; this.fgRocks = [];
    for (let i = 0; i < 3; i++) this.spawnRock(rand(VW));
    this.makePlanet();
    this.resize();
  },

  newDust(x) { return { x, y: rand(VH), spd: rand(700, 1200), len: rand(18, 46), a: rand(0.12, 0.3) }; },

  makeRockSprite(r) {
    const s = Math.ceil(r * 2.4), c = makeCanvas(s, s), x = c.getContext('2d'), h = s / 2;
    const n = randInt(8, 12), pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, rr = r * rand(0.72, 1); pts.push([h + Math.cos(a) * rr, h + Math.sin(a) * rr]); }
    const base = this.theme.planet[1];
    const g = x.createRadialGradient(h - r * 0.4, h - r * 0.4, r * 0.1, h, h, r * 1.1);
    g.addColorStop(0, '#9a8fb8'); g.addColorStop(0.55, '#4a3f66'); g.addColorStop(1, base);
    x.fillStyle = g;
    x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); x.fill();
    x.save(); x.clip();
    for (let i = 0; i < randInt(2, 5); i++) {
      const cx = h + rand(-r * 0.5, r * 0.5), cy = h + rand(-r * 0.5, r * 0.5), cr = rand(r * 0.08, r * 0.22);
      x.fillStyle = 'rgba(10,6,24,0.45)'; x.beginPath(); x.arc(cx, cy, cr, 0, TAU); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.beginPath(); x.arc(cx - cr * 0.3, cy - cr * 0.3, cr * 0.6, 0, TAU); x.fill();
    }
    x.restore();
    x.strokeStyle = 'rgba(8,4,20,0.7)'; x.lineWidth = Math.max(1.5, r * 0.06); x.stroke();
    return c;
  },

  // asteroides ao fundo (atrás da ação, menores e mais escuros)
  spawnRock(x) {
    const depth = rand(0.25, 0.7), r = lerp(10, 34, depth);
    this.rocks.push({ c: this.makeRockSprite(r), x: x == null ? VW + r * 3 : x, y: rand(VH), spd: lerp(60, 230, depth), rot: rand(TAU), vr: rand(-0.8, 0.8), a: lerp(0.25, 0.55, depth), f: depth * 0.25 });
  },
  // asteroide grande em primeiro plano (passa rápido, semi-transparente)
  spawnFgRock() {
    const r = rand(60, 120);
    this.fgRocks.push({ c: this.makeRockSprite(r), x: VW + r * 2, y: rand(-r * 0.3, VH + r * 0.3), spd: rand(650, 950), rot: rand(TAU), vr: rand(-1, 1), f: 0.45 });
  },

  resize() {
    for (const s of this.stars) { if (s.x > VW + 20) s.x = rand(VW); if (s.y > VH) s.y = rand(VH); }
    const w = Math.ceil(VW / 2), h = Math.ceil(VH / 2);
    const c = makeCanvas(w, h), x = c.getContext('2d');
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,8,0.6)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    this.vignette = c;
  },

  setTheme(i, instant) {
    const t = THEMES[i % THEMES.length];
    if (t === this.theme) return;
    this.prevTheme = instant ? null : this.theme;
    this.theme = t; this.mix = instant ? 1 : 0;
    this.makePlanet();
  },

  makePlanet() {
    const r = rand(70, 150), s = Math.ceil(r * 2.8), c = makeCanvas(s, s), x = c.getContext('2d'), h = s / 2;
    const [ca, cb] = this.theme.planet;
    const atm = x.createRadialGradient(h, h, r * 0.9, h, h, h);
    atm.addColorStop(0, rgba(ca, 0.35)); atm.addColorStop(1, rgba(ca, 0));
    x.fillStyle = atm; x.fillRect(0, 0, s, s);
    const g = x.createRadialGradient(h - r * 0.4, h - r * 0.4, r * 0.1, h, h, r);
    g.addColorStop(0, ca); g.addColorStop(0.7, cb); g.addColorStop(1, '#050310');
    x.fillStyle = g; x.beginPath(); x.arc(h, h, r, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.arc(h, h, r, 0, TAU); x.clip();
    x.globalAlpha = 0.18; x.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) x.fillRect(0, h - r + rand(2 * r), s, rand(3, 10));
    x.restore();
    if (Math.random() < 0.5) {
      x.strokeStyle = rgba(ca, 0.55); x.lineWidth = r * 0.08;
      x.beginPath(); x.ellipse(h, h, r * 1.35, r * 0.28, -0.35, 0, TAU); x.stroke();
    }
    this.planet = { c, x: VW + s, y: rand(VH * 0.15, VH * 0.85), spd: rand(14, 24) };
  },

  // A nave informa sua posição/velocidade: o fundo acelera quando ela avança
  // e desliza verticalmente (parallax) quando ela sobe ou desce.
  follow(p, dt) {
    if (!p || p.dead) { this.cruise = damp(this.cruise, 1, 2, dt); return; }
    this.camTarget = p.y - VH / 2;
    const fwd = clamp(p.vx / p.s.speed, -1, 1);
    this.cruise = damp(this.cruise, 1 + fwd * 0.45, 3, dt);
  },

  update(dt) {
    this.warp = damp(this.warp, this.warpTarget, 2.5, dt);
    this.mix = Math.min(1, this.mix + dt * 0.5);
    this.camY = damp(this.camY, this.camTarget, 3, dt);
    const sp = (1 + this.warp * 10) * this.speedMul * this.cruise;
    for (const s of this.stars) {
      s.x -= this.LAYERS[s.l].spd * sp * dt;
      if (s.x < -60) { s.x += VW + 120; s.y = rand(VH); }
    }
    for (const n of this.nebula) {
      n.x -= 35 * sp * dt;
      if (n.x < -n.r) { n.x = VW + n.r; n.y = rand(VH); n.r = rand(260, 520); }
    }
    for (const d of this.dust) {
      d.x -= d.spd * sp * dt;
      if (d.x < -60) Object.assign(d, this.newDust(VW + rand(20, 200)));
    }
    for (const r of this.rocks) { r.x -= r.spd * sp * dt; r.rot += r.vr * dt; }
    for (const r of this.fgRocks) { r.x -= r.spd * sp * dt; r.rot += r.vr * dt; }
    this.rocks = this.rocks.filter((r) => r.x > -r.c.width);
    this.fgRocks = this.fgRocks.filter((r) => r.x > -r.c.width);
    this.rockT -= dt * sp;
    if (this.rockT <= 0) { this.rockT = rand(1.2, 3); this.spawnRock(); }
    this.fgRockT -= dt;
    if (this.fgRockT <= 0) { this.fgRockT = rand(7, 14); this.spawnFgRock(); }
    const p = this.planet;
    p.x -= p.spd * sp * dt;
    if (p.x < -p.c.width) { this.makePlanet(); this.planet.x = VW + this.planet.c.width + rand(200, 700); }
    this.bgScroll += 22 * sp * dt;
  },

  drawGrad(ctx, t, alpha) {
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, t.top); g.addColorStop(1, t.bot);
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
  },

  wrapY(y, f) { const v = (y - this.camY * f) % VH; return v < 0 ? v + VH : v; },

  draw(ctx) {
    const t = this.theme;
    ctx.fillStyle = '#02010a'; ctx.fillRect(0, 0, VW, VH);
    if (this.prevTheme && this.mix < 1) this.drawGrad(ctx, this.prevTheme, 1);
    this.drawGrad(ctx, t, this.mix);

    // textura pixel-art de nebulosa ao fundo (um pouco maior que a tela para o parallax vertical)
    const bg = IMG.menuBg;
    if (bg) {
      const h = VH * 1.08, w = bg.width * (h / bg.height);
      const off = this.bgScroll % w, oy = -VH * 0.04 - clamp(this.camY * 0.03, -VH * 0.04, VH * 0.04);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.33;
      ctx.globalCompositeOperation = 'lighter';
      for (let x = -off; x < VW; x += w) ctx.drawImage(bg, x, oy, w + 1, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
    }

    ctx.globalCompositeOperation = 'lighter';
    for (const n of this.nebula) {
      ctx.globalAlpha = n.a;
      ctx.drawImage(glowSprite(t.neb[n.c], 128), n.x - n.r, n.y - n.r - this.camY * 0.06, n.r * 2, n.r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    const p = this.planet;
    ctx.drawImage(p.c, p.x - p.c.width / 2, p.y - p.c.height / 2 - this.camY * 0.08);

    // estrelas: rastros proporcionais à velocidade da camada
    const sp = this.speedMul * this.cruise, streak = this.warp * 90;
    for (const s of this.stars) {
      const L = this.LAYERS[s.l], y = this.wrapY(s.y, L.f);
      if (s.l === 0) {
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(s.tw + performance.now() / 600);
        ctx.fillStyle = t.star; ctx.fillRect(s.x, y, L.size, L.size);
      } else {
        ctx.globalAlpha = s.l === 1 ? 0.7 : 0.95;
        ctx.strokeStyle = s.l === 2 ? '#ffffff' : t.star; ctx.lineWidth = L.size;
        const len = 2 + L.spd * 0.03 * sp + streak * (s.l === 2 ? 2 : 1);
        ctx.beginPath(); ctx.moveTo(s.x, y); ctx.lineTo(s.x + len, y); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // asteroides ao fundo
    for (const r of this.rocks) {
      ctx.globalAlpha = r.a;
      ctx.save(); ctx.translate(r.x, r.y - this.camY * r.f); ctx.rotate(r.rot);
      ctx.drawImage(r.c, -r.c.width / 2, -r.c.height / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  // desenhado por cima da ação: poeira veloz e asteroides de primeiro plano
  drawForeground(ctx) {
    const sp = this.speedMul * this.cruise * (1 + this.warp * 3);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    for (const d of this.dust) {
      ctx.globalAlpha = d.a;
      const y = this.wrapY(d.y, 0.35);
      ctx.beginPath(); ctx.moveTo(d.x, y); ctx.lineTo(d.x + d.len * sp, y); ctx.stroke();
    }
    for (const r of this.fgRocks) {
      ctx.globalAlpha = 0.32;
      ctx.save(); ctx.translate(r.x, r.y - this.camY * r.f); ctx.rotate(r.rot);
      ctx.drawImage(r.c, -r.c.width / 2, -r.c.height / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  drawVignette(ctx) { if (this.vignette) ctx.drawImage(this.vignette, 0, 0, VW, VH); },
};
