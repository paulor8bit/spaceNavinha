'use strict';
// ---------- Loop principal e gerenciamento de telas ----------
let canvas, ctx;

const LoadingScreen = {
  progress: 0, ready: false, t: 0,
  update(dt) {
    this.t += dt;
    if (this.ready && (Input.clicks.length || Input.pressed.size)) {
      Sound.unlock();
      if (IS_TOUCH && !document.fullscreenElement) toggleFullscreen();
      Trans.go(() => Game.set('menu'));
    }
  },
  draw(c) {
    c.fillStyle = '#05030f'; c.fillRect(0, 0, VW, VH);
    if (this.ready) { Background.update(1 / 60); Background.draw(c); Background.drawVignette(c); }
    txt(c, 'Space Navinha', VW / 2, VH * 0.38, { size: Math.min(100, VW / 12), font: FONT_TITLE, glow: 26, glowColor: PAL.pink });
    if (!this.ready) {
      const w = 360;
      roundRect(c, VW / 2 - w / 2, VH * 0.56, w, 10, 5); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fill();
      roundRect(c, VW / 2 - w / 2, VH * 0.56, w * this.progress, 10, 5); c.fillStyle = PAL.cyan; c.fill();
      txt(c, 'Carregando...', VW / 2, VH * 0.56 + 36, { size: 15, color: '#a8a4cc' });
    } else {
      txt(c, IS_TOUCH ? 'TOQUE PARA COMEÇAR' : 'CLIQUE OU PRESSIONE UMA TECLA', VW / 2, VH * 0.6,
        { size: 22, weight: 'bold', alpha: 0.55 + 0.45 * Math.sin(this.t * 4), glow: 14, glowColor: PAL.cyan });
    }
  },
};

const Game = {
  screen: LoadingScreen, screenName: 'loading', dt: 0,
  screens: { menu: MenuScreen, options: OptionsScreen, hangar: HangarScreen, ships: ShipsScreen, help: HelpScreen, cards: CardsScreen, play: Play, play3d: Play3D, gameover: GameOverScreen },
  set(name, arg) {
    if (this.screenName === 'play3d' && name !== 'play3d') Play3D.leave();
    this.screenName = name;
    this.screen = this.screens[name];
    UI.resetFocus();
    if (this.screen.enter) this.screen.enter(arg);
  },
};

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 2 : 2);
  canvas.width = Math.round(w * DPR); canvas.height = Math.round(h * DPR);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  SCALE = Math.min(w / 1280, h / 720);
  VW = w / SCALE; VH = h / SCALE;
  Background.resize();
  if (G && G.player) { G.player.x = clamp(G.player.x, 46, VW - 60); G.player.y = clamp(G.player.y, 34, VH - 34); }
}

function isPortrait() { return IS_TOUCH && window.innerHeight > window.innerWidth * 1.05; }

function drawRotate(c) {
  c.fillStyle = '#05030f'; c.fillRect(0, 0, VW, VH);
  const t = performance.now() / 1000, cx = VW / 2, cy = VH / 2 - 60, a = (Math.sin(t * 2) * 0.5 + 0.5) * (Math.PI / 2);
  c.save(); c.translate(cx, cy); c.rotate(-a);
  c.strokeStyle = PAL.cyan; c.lineWidth = 8; c.shadowColor = PAL.cyan; c.shadowBlur = 20;
  roundRect(c, -60, -100, 120, 200, 18); c.stroke();
  c.restore(); c.shadowBlur = 0;
  txt(c, 'Gire o celular', VW / 2, cy + 200, { size: 64, weight: 'bold' });
  txt(c, 'O jogo é melhor na horizontal', VW / 2, cy + 280, { size: 40, color: '#a8a4cc' });
}

let lastT = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = Math.min(0.05, lastT ? now - lastT : 1 / 60);
  lastT = now;
  Game.dt = dt;
  ctx.setTransform(DPR * SCALE, 0, 0, DPR * SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;

  if (isPortrait()) {
    if (Game.screenName === 'play' || Game.screenName === 'play3d') Play.pause();
    drawRotate(ctx);
    Input.endFrame();
    return;
  }
  UI.begin();
  Game.screen.update(dt);
  Game.screen.draw(ctx);
  UI.end();
  Trans.update(dt);
  Trans.draw(ctx);
  Input.endFrame();
}

async function boot() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d', { alpha: true });
  loadSave();
  Sound.init();
  Input.init(canvas);
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { Sound.pauseMusic(); if (Game.screenName === 'play' || (Game.screenName === 'play3d' && G && G.mode3d)) Play.pause(); }
    else Sound.resumeMusic();
  });
  requestAnimationFrame(frame);
  await loadAssets((p) => { LoadingScreen.progress = p; });
  Background.init();
  prewarmPaintings();
  LoadingScreen.ready = true;
}

window.addEventListener('load', boot);
