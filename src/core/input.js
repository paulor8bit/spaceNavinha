'use strict';
// ---------- Entrada: teclado, mouse e toque ----------
const Input = {
  keys: new Set(), pressed: new Set(),
  mouse: { x: -999, y: -999 },
  pointers: new Map(), clicks: [], downs: [],
  dragX: 0, dragY: 0, moveId: null,
  lastType: IS_TOUCH ? 'touch' : 'mouse',
  wheel: 0,

  init(cv) {
    const toV = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; };
    const block = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];

    window.addEventListener('keydown', (e) => {
      if (block.includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      Sound.unlock();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Sound.unlock();
      const v = toV(e);
      const p = { id: e.pointerId, x: v.x, y: v.y, sx: v.x, sy: v.y, type: e.pointerType, role: null, button: e.button };
      this.pointers.set(e.pointerId, p);
      this.downs.push(p);
      this.lastType = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      this.mouse.x = v.x; this.mouse.y = v.y;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    });
    cv.addEventListener('pointermove', (e) => {
      const v = toV(e);
      if (e.pointerType === 'mouse') { this.mouse.x = v.x; this.mouse.y = v.y; this.lastType = 'mouse'; }
      const p = this.pointers.get(e.pointerId);
      if (p) {
        if (p.role === 'move') { this.dragX += v.x - p.x; this.dragY += v.y - p.y; }
        p.x = v.x; p.y = v.y;
      }
    });
    const up = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const v = toV(e);
      if (e.type === 'pointerup') this.clicks.push({ x: v.x, y: v.y, sx: p.sx, sy: p.sy, role: p.role });
      if (this.moveId === e.pointerId) this.moveId = null;
      this.pointers.delete(e.pointerId);
      if (p.type !== 'mouse') { this.mouse.x = -999; this.mouse.y = -999; }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => { this.wheel += e.deltaY; }, { passive: true });
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  },

  down(...codes) { for (const c of codes) if (this.keys.has(c)) return true; return false; },
  hit(...codes) { for (const c of codes) if (this.pressed.has(c)) return true; return false; },

  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
    this.downs.length = 0;
    this.dragX = 0; this.dragY = 0;
    this.wheel = 0;
  },
};
