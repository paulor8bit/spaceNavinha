'use strict';
// ---------- Fundo com parallax: gradiente, nebulosas, planeta e 3 camadas de estrelas ----------
const Background = {
  stars: [], nebula: [], planet: null, theme: THEMES[0], prevTheme: null, mix: 1,
  warp: 0, warpTarget: 0, bgScroll: 0, vignette: null, speedMul: 1,
  LAYERS: [{ n: 70, spd: 18, size: 1 }, { n: 55, spd: 55, size: 1.6 }, { n: 28, spd: 150, size: 2.4 }],

  init() {
    this.stars = [];
    this.LAYERS.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) this.stars.push({ x: rand(VW), y: rand(VH), l: li, tw: rand(TAU) });
    });
    this.nebula = [];
    for (let i = 0; i < 6; i++) this.nebula.push({ x: rand(VW * 1.4), y: rand(VH), r: rand(260, 520), c: i % 2, a: rand(0.12, 0.26) });
    this.makePlanet();
    this.resize();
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
    // faixas
    x.save(); x.beginPath(); x.arc(h, h, r, 0, TAU); x.clip();
    x.globalAlpha = 0.18; x.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) x.fillRect(0, h - r + rand(2 * r), s, rand(3, 10));
    x.restore();
    if (Math.random() < 0.5) {
      x.strokeStyle = rgba(ca, 0.55); x.lineWidth = r * 0.08;
      x.beginPath(); x.ellipse(h, h, r * 1.35, r * 0.28, -0.35, 0, TAU); x.stroke();
    }
    this.planet = { c, x: VW + s, y: rand(VH * 0.15, VH * 0.85), spd: rand(6, 12) };
  },

  update(dt) {
    this.warp = damp(this.warp, this.warpTarget, 2.5, dt);
    this.mix = Math.min(1, this.mix + dt * 0.5);
    const sp = (1 + this.warp * 14) * this.speedMul;
    for (const s of this.stars) {
      s.x -= this.LAYERS[s.l].spd * sp * dt;
      if (s.x < -20) { s.x += VW + 40; s.y = rand(VH); }
    }
    for (const n of this.nebula) {
      n.x -= 9 * sp * dt;
      if (n.x < -n.r) { n.x = VW + n.r; n.y = rand(VH); n.r = rand(260, 520); }
    }
    const p = this.planet;
    p.x -= p.spd * sp * dt;
    if (p.x < -p.c.width) { this.makePlanet(); this.planet.x = VW + this.planet.c.width + rand(400, 1200); }
    this.bgScroll += 6 * sp * dt;
  },

  drawGrad(ctx, t, alpha) {
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, t.top); g.addColorStop(1, t.bot);
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
  },

  draw(ctx) {
    const t = this.theme;
    ctx.fillStyle = '#02010a'; ctx.fillRect(0, 0, VW, VH);
    if (this.prevTheme && this.mix < 1) this.drawGrad(ctx, this.prevTheme, 1);
    this.drawGrad(ctx, t, this.mix);

    // textura pixel-art de nebulosa ao fundo
    const bg = IMG.menuBg;
    if (bg) {
      const h = VH, w = bg.width * (h / bg.height);
      const off = this.bgScroll % w;
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.33;
      ctx.globalCompositeOperation = 'lighter';
      for (let x = -off; x < VW; x += w) ctx.drawImage(bg, x, 0, w + 1, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
    }

    ctx.globalCompositeOperation = 'lighter';
    for (const n of this.nebula) {
      ctx.globalAlpha = n.a;
      ctx.drawImage(glowSprite(t.neb[n.c], 128), n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    const p = this.planet;
    ctx.drawImage(p.c, p.x - p.c.width / 2, p.y - p.c.height / 2);

    // estrelas
    const streak = this.warp * 90;
    for (const s of this.stars) {
      const L = this.LAYERS[s.l];
      if (s.l === 0) {
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(s.tw + performance.now() / 600);
        ctx.fillStyle = t.star; ctx.fillRect(s.x, s.y, L.size, L.size);
      } else {
        ctx.globalAlpha = s.l === 1 ? 0.7 : 0.95;
        ctx.strokeStyle = s.l === 2 ? '#ffffff' : t.star; ctx.lineWidth = L.size;
        const len = 1 + streak * (s.l === 2 ? 2 : 1) + (s.l === 2 ? 6 : 0) * this.speedMul;
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + len, s.y); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawVignette(ctx) { if (this.vignette) ctx.drawImage(this.vignette, 0, 0, VW, VH); },
};
