'use strict';
// ---------- Áudio: efeitos sintetizados (WebAudio) + samples + música ----------
const Sound = {
  ctx: null, out: null, sfxGain: null, noiseBuf: null,
  buffers: {}, music: {}, musicVol: {}, wantMusic: null, unlocked: false, last: {}, duck: 1,

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.out = this.ctx.createDynamicsCompressor();
      this.out.threshold.value = -14; this.out.ratio.value = 6;
      this.out.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.75;
      this.sfxGain.connect(this.out);
      const n = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },

  unlock() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.ctx) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.ctx.createBuffer(1, 1, 22050);
      s.connect(this.ctx.destination); s.start(0);
    }
    this._startMusic(false);
  },

  loadBuffer(name, url) {
    if (!this.ctx || !window.fetch || location.protocol === 'file:') return Promise.resolve();
    return fetch(url)
      .then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
      .then((ab) => new Promise((res) => {
        try {
          const p = this.ctx.decodeAudioData(ab, (b) => { this.buffers[name] = b; res(); }, () => res());
          if (p && p.catch) p.catch(() => res());
        } catch (e) { res(); }
      }))
      .catch(() => {});
  },

  addMusic(name, url, vol) {
    const a = new Audio();
    a.src = url; a.loop = true; a.preload = 'auto'; a.volume = vol;
    this.music[name] = a; this.musicVol[name] = vol;
  },

  playMusic(name) {
    const changed = this.wantMusic !== name;
    if (changed) for (const k in this.music) this.music[k].pause();
    this.wantMusic = name;
    this._startMusic(changed);
  },
  _startMusic(restart) {
    const a = this.music[this.wantMusic];
    if (!a || !this.unlocked || !SAVE.settings.music) return;
    if (restart) { try { a.currentTime = 0; } catch (e) { /* */ } }
    a.volume = this.musicVol[this.wantMusic] * this.duck;
    const p = a.play(); if (p && p.catch) p.catch(() => {});
  },
  pauseMusic() { for (const k in this.music) this.music[k].pause(); },
  resumeMusic() { this._startMusic(false); },
  setDuck(v) {
    this.duck = v;
    const a = this.music[this.wantMusic];
    if (a) a.volume = this.musicVol[this.wantMusic] * v;
  },

  // ---- síntese ----
  _env(g, t, vol, att, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  },
  tone(type, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    this._env(g, t, vol, 0.004, dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol, ftype, f0, f1, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = ftype;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
    const g = c.createGain(); this._env(g, t, vol, 0.004, dur);
    s.connect(f); f.connect(g); g.connect(this.sfxGain);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  buf(name, vol = 1, rate = 1) {
    const b = this.buffers[name];
    if (!b) return false;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(this.sfxGain); s.start();
    return true;
  },

  play(name) {
    if (!this.ctx || !SAVE.settings.sfx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const gap = { shoot: 0.06, hit: 0.035, eshoot: 0.1, graze: 0.06, pickup: 0.035, kill: 0.045, missile: 0.15 }[name] || 0.02;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'shoot': this.tone('square', 1500, 520, 0.065, 0.03); break;
      case 'eshoot': this.tone('sawtooth', 520, 200, 0.12, 0.018); break;
      case 'missile': this.noise(0.25, 0.06, 'bandpass', 800, 3000); break;
      case 'hit': this.noise(0.05, 0.07, 'highpass', 3200, 1500); break;
      case 'kill':
        if (!this.buf('explosion', 0.3, rand(1.15, 1.5))) this.noise(0.25, 0.3, 'lowpass', 2000, 200);
        break;
      case 'bigboom':
        this.buf('explosion', 0.9, 0.7);
        this.noise(1.0, 0.5, 'lowpass', 1400, 50);
        this.tone('sine', 130, 30, 0.9, 0.45);
        break;
      case 'pickup': this.tone('sine', 950 + rand(0, 250), 1900, 0.07, 0.06); break;
      case 'heal': this.tone('triangle', 440, 880, 0.15, 0.12); this.tone('triangle', 660, 1320, 0.2, 0.1, 0.08); break;
      case 'powerup':
        [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f * 1.01, 0.12, 0.05, i * 0.06));
        this.buf('upgrade', 0.45);
        break;
      case 'hurt': this.tone('sawtooth', 420, 60, 0.35, 0.16); this.noise(0.22, 0.25, 'lowpass', 3000, 300); break;
      case 'shield': if (!this.buf('shieldDown', 0.7)) this.tone('sine', 1200, 200, 0.3, 0.15); break;
      case 'shieldUp': this.tone('sine', 400, 1600, 0.25, 0.08); break;
      case 'bomb': this.noise(1.0, 0.6, 'lowpass', 5000, 80); this.tone('sine', 220, 30, 0.9, 0.5); this.tone('square', 900, 100, 0.4, 0.07); break;
      case 'card': this.noise(0.18, 0.12, 'bandpass', 1200, 4000); this.tone('triangle', 660, 1320, 0.12, 0.07); break;
      case 'boss': this.tone('sawtooth', 110, 55, 1.6, 0.2); this.tone('square', 220, 110, 1.6, 0.06); this.noise(1.6, 0.25, 'lowpass', 600, 80); break;
      case 'click': this.tone('square', 660, 990, 0.05, 0.045); break;
      case 'select': this.tone('triangle', 880, 1320, 0.09, 0.08); break;
      case 'deny': this.tone('square', 200, 140, 0.15, 0.06); break;
      case 'graze': this.tone('sine', 2300, 2700, 0.04, 0.02); break;
      case 'warning':
        for (let i = 0; i < 3; i++) { this.tone('sawtooth', 440, 880, 0.35, 0.07, i * 0.7); this.tone('sawtooth', 880, 440, 0.3, 0.07, i * 0.7 + 0.35); }
        break;
      case 'wave': [392, 523, 659].forEach((f, i) => this.tone('triangle', f, f, 0.18, 0.08, i * 0.09)); break;
      case 'laser': this.noise(0.7, 0.22, 'bandpass', 500, 2000); this.tone('sawtooth', 90, 55, 0.7, 0.1); break;
      case 'charge': this.tone('sine', 200, 1000, 0.9, 0.05); break;
      case 'life': if (!this.buf('life', 0.6)) this.tone('triangle', 660, 1320, 0.3, 0.12); break;
      case 'gameover': if (!this.buf('gameOver', 0.7)) this.tone('triangle', 440, 110, 1.2, 0.2); break;
      case 'unlock': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.09, i * 0.09)); break;
      case 'buy': this.tone('square', 784, 1568, 0.1, 0.05); this.tone('sine', 1568, 1568, 0.15, 0.06, 0.08); break;
    }
  },
};
