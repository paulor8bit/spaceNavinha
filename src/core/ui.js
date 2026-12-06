'use strict';
// ---------- UI em modo imediato (funciona com mouse, toque e teclado) ----------
const UI = {
  count: 0, focus: 0, kb: false, prevCount: 0,

  begin() {
    if (Input.hit('ArrowDown', 'ArrowRight', 'Tab', 'KeyS', 'KeyD')) { if (this.kb) this.focus++; this.kb = true; }
    if (Input.hit('ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA')) { if (this.kb) this.focus--; this.kb = true; }
    if (Input.lastType !== 'key' && (Input.downs.length || Input.clicks.length)) this.kb = false;
    if (this.prevCount) this.focus = ((this.focus % this.prevCount) + this.prevCount) % this.prevCount;
    this.count = 0;
  },
  end() { this.prevCount = this.count; },
  resetFocus() { this.focus = 0; },

  inside(px, py, x, y, w, h) { return px >= x && px <= x + w && py >= y && py <= y + h; },

  // Retorna true se o botão foi acionado neste frame.
  button(ctx, x, y, w, h, label, o = {}) {
    const idx = this.count++;
    const hover = Input.lastType === 'mouse' && this.inside(Input.mouse.x, Input.mouse.y, x, y, w, h);
    const focused = this.kb && this.focus === idx;
    let pressedNow = false;
    for (const p of Input.pointers.values()) if (this.inside(p.x, p.y, x, y, w, h) && this.inside(p.sx, p.sy, x, y, w, h)) pressedNow = true;
    let clicked = false;
    for (const c of Input.clicks) if (c.role == null && this.inside(c.x, c.y, x, y, w, h) && this.inside(c.sx, c.sy, x, y, w, h)) clicked = true;
    if (focused && Input.hit('Enter', 'Space')) clicked = true;
    if (o.hotkey && Input.hit(...[].concat(o.hotkey))) clicked = true;

    const color = o.disabled ? '#5c5a7a' : (o.color || PAL.cyan);
    const active = (hover || focused) && !o.disabled;
    const sc = pressedNow ? 0.96 : active ? 1.03 : 1;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc);
    roundRect(ctx, -w / 2, -h / 2, w, h, o.r == null ? 12 : o.r);
    const grd = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    grd.addColorStop(0, active ? rgba(color, 0.42) : rgba(color, o.primary ? 0.3 : 0.14));
    grd.addColorStop(1, active ? rgba(color, 0.18) : 'rgba(10,8,30,0.75)');
    ctx.fillStyle = grd; ctx.fill();
    if (active || o.primary) { ctx.shadowColor = color; ctx.shadowBlur = active ? 22 : 10; }
    ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke();
    ctx.shadowBlur = 0;
    let tx = 0;
    if (o.icon) {
      const isz = Math.min(h * 0.5, 26);
      const ix = label ? -w / 2 + 16 + isz / 2 : 0;
      drawIcon(ctx, o.icon, ix, 0, isz, o.disabled ? '#7a789a' : (o.iconColor || color));
      if (label) tx = isz * 0.6;
    }
    if (label) txt(ctx, label, tx, o.sub ? -h * 0.13 : 1, { size: o.size || Math.min(22, h * 0.36), color: o.disabled ? '#8a88a8' : '#fff', weight: 'bold' });
    if (o.sub) txt(ctx, o.sub, tx, h * 0.24, { size: Math.min(14, h * 0.22), color: o.subColor || rgba(color, 0.95) });
    ctx.restore();

    if (clicked) {
      if (o.disabled) { Sound.play('deny'); return false; }
      Sound.play(o.sound || 'click');
    }
    return clicked;
  },
};

// ---------- Transição com fade ----------
const Trans = {
  a: 0, dir: 0, cb: null,
  go(cb) { if (this.dir === 1) return; this.dir = 1; this.cb = cb; },
  update(dt) {
    if (this.dir === 1) { this.a += dt * 4.5; if (this.a >= 1) { this.a = 1; const c = this.cb; this.cb = null; this.dir = -1; if (c) c(); } }
    else if (this.dir === -1) { this.a -= dt * 3; if (this.a <= 0) { this.a = 0; this.dir = 0; } }
  },
  draw(ctx) { if (this.a > 0) { ctx.fillStyle = `rgba(4,2,12,${this.a})`; ctx.fillRect(0, 0, VW, VH); } },
};
