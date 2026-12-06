'use strict';
// ---------- Helpers de desenho ----------
const FONT_UI = 'Orbitron, "Segoe UI", sans-serif';
const FONT_TITLE = 'Guardians, Orbitron, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function txt(ctx, s, x, y, o = {}) {
  const size = o.size || 20;
  ctx.font = `${o.weight || ''} ${size}px ${o.font || FONT_UI}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = o.base || 'middle';
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  if (o.stroke) {
    ctx.lineWidth = o.stroke; ctx.strokeStyle = o.strokeColor || '#0a0618'; ctx.lineJoin = 'round';
    ctx.strokeText(s, x, y);
  }
  if (o.glow) { ctx.shadowColor = o.glowColor || o.color || '#fff'; ctx.shadowBlur = o.glow; }
  ctx.fillStyle = o.color || '#fff';
  ctx.fillText(s, x, y);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h, o = {}) {
  const color = o.color || '#7fe9ff';
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  roundRect(ctx, x, y, w, h, o.r == null ? 14 : o.r);
  ctx.fillStyle = o.fill || 'rgba(12,9,34,0.82)';
  ctx.fill();
  if (o.glow) { ctx.shadowColor = color; ctx.shadowBlur = o.glow; }
  ctx.lineWidth = o.lw || 2;
  ctx.strokeStyle = o.stroke || rgba(color, 0.85);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLines(ctx, text, x, y, maxW, o = {}) {
  const size = o.size || 16;
  ctx.font = `${o.weight || ''} ${size}px ${o.font || FONT_UI}`;
  const lines = wrapText(ctx, text, maxW), lh = size * (o.lh || 1.35);
  const y0 = o.valign === 'middle' ? y - ((lines.length - 1) * lh) / 2 : y;
  lines.forEach((l, i) => txt(ctx, l, x, y0 + i * lh, o));
  return lines.length * lh;
}

// Ícones vetoriais simples para perks, atributos e HUD.
function drawIcon(ctx, name, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const h = s / 2;
  const line = (pts, close) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); if (close) ctx.closePath(); };
  switch (name) {
    case 'bolt': line([h * 0.15, -h, -h * 0.55, h * 0.1, -h * 0.02, h * 0.1, -h * 0.2, h, h * 0.55, -h * 0.15, h * 0.02, -h * 0.15], true); ctx.fill(); break;
    case 'clock':
      ctx.beginPath(); ctx.arc(0, 0, h * 0.85, 0, TAU); ctx.stroke();
      line([0, -h * 0.55, 0, 0, h * 0.4, h * 0.25]); ctx.stroke(); break;
    case 'wing':
      line([-h * 0.8, -h * 0.7, -h * 0.05, 0, -h * 0.8, h * 0.7]); ctx.stroke();
      line([h * 0.05, -h * 0.7, h * 0.8, 0, h * 0.05, h * 0.7]); ctx.stroke(); break;
    case 'heart':
      ctx.beginPath(); ctx.moveTo(0, h * 0.85);
      ctx.bezierCurveTo(-h * 1.3, -h * 0.1, -h * 0.55, -h * 1.05, 0, -h * 0.4);
      ctx.bezierCurveTo(h * 0.55, -h * 1.05, h * 1.3, -h * 0.1, 0, h * 0.85); ctx.fill(); break;
    case 'magnet':
      ctx.lineWidth = s * 0.2; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(0, -h * 0.05, h * 0.55, Math.PI, 0, true); ctx.stroke();
      line([-h * 0.55, -h * 0.05, -h * 0.55, -h * 0.75]); ctx.stroke();
      line([h * 0.55, -h * 0.05, h * 0.55, -h * 0.75]); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-h * 0.75, -h * 0.9, h * 0.4, h * 0.25); ctx.fillRect(h * 0.35, -h * 0.9, h * 0.4, h * 0.25); break;
    case 'arrows':
      line([-h * 0.9, 0, h * 0.8, 0]); ctx.stroke();
      line([h * 0.35, -h * 0.45, h * 0.85, 0, h * 0.35, h * 0.45]); ctx.stroke();
      line([-h * 0.9, -h * 0.55, -h * 0.2, -h * 0.55]); ctx.stroke();
      line([-h * 0.9, h * 0.55, -h * 0.2, h * 0.55]); ctx.stroke(); break;
    case 'coin':
      line([0, -h, h * 0.75, 0, 0, h, -h * 0.75, 0], true); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; line([0, -h * 0.5, h * 0.35, 0, 0, h * 0.5, -h * 0.35, 0], true); ctx.fill(); break;
    case 'spread':
      for (const a of [-0.45, 0, 0.45]) { line([-h * 0.8, 0, -h * 0.8 + Math.cos(a) * h * 1.7, Math.sin(a) * h * 1.7]); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(-h * 0.8, 0, h * 0.2, 0, TAU); ctx.fill(); break;
    case 'pierce':
      ctx.beginPath(); ctx.arc(h * 0.1, 0, h * 0.5, 0, TAU); ctx.stroke();
      line([-h, 0, h * 0.9, 0]); ctx.stroke();
      line([h * 0.5, -h * 0.35, h * 0.9, 0, h * 0.5, h * 0.35]); ctx.stroke(); break;
    case 'crit':
      ctx.beginPath(); ctx.arc(0, 0, h * 0.6, 0, TAU); ctx.stroke();
      line([0, -h, 0, -h * 0.35]); ctx.stroke(); line([0, h, 0, h * 0.35]); ctx.stroke();
      line([-h, 0, -h * 0.35, 0]); ctx.stroke(); line([h, 0, h * 0.35, 0]); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, h * 0.12, 0, TAU); ctx.fill(); break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -h * 0.95); ctx.lineTo(h * 0.8, -h * 0.6); ctx.lineTo(h * 0.7, h * 0.15);
      ctx.quadraticCurveTo(h * 0.45, h * 0.7, 0, h * 0.95); ctx.quadraticCurveTo(-h * 0.45, h * 0.7, -h * 0.7, h * 0.15);
      ctx.lineTo(-h * 0.8, -h * 0.6); ctx.closePath(); ctx.stroke(); break;
    case 'rear':
      line([-h * 0.9, 0, h * 0.9, 0]); ctx.stroke();
      line([-h * 0.45, -h * 0.4, -h * 0.9, 0, -h * 0.45, h * 0.4]); ctx.stroke();
      line([h * 0.45, -h * 0.4, h * 0.9, 0, h * 0.45, h * 0.4]); ctx.stroke(); break;
    case 'plus':
      ctx.fillRect(-h * 0.25, -h * 0.85, h * 0.5, h * 1.7); ctx.fillRect(-h * 0.85, -h * 0.25, h * 1.7, h * 0.5); break;
    case 'burst':
      ctx.beginPath(); ctx.arc(0, 0, h * 0.35, 0, TAU); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line([Math.cos(a) * h * 0.55, Math.sin(a) * h * 0.55, Math.cos(a) * h * 0.95, Math.sin(a) * h * 0.95]); ctx.stroke(); }
      break;
    case 'missile':
      ctx.rotate(-0.6);
      roundRect(ctx, -h * 0.75, -h * 0.22, h * 1.3, h * 0.44, h * 0.2); ctx.fill();
      line([h * 0.55, -h * 0.22, h * 0.95, 0, h * 0.55, h * 0.22], true); ctx.fill();
      line([-h * 0.6, -h * 0.22, -h * 0.9, -h * 0.55, -h * 0.35, -h * 0.22], true); ctx.fill();
      line([-h * 0.6, h * 0.22, -h * 0.9, h * 0.55, -h * 0.35, h * 0.22], true); ctx.fill(); break;
    case 'drone':
      ctx.setLineDash([s * 0.1, s * 0.1]); ctx.beginPath(); ctx.arc(0, 0, h * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      line([h * 0.8, -h * 0.3, h * 1.05, 0, h * 0.8, h * 0.3, h * 0.55, 0], true); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, h * 0.25, 0, TAU); ctx.fill(); break;
    case 'boom': {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? h * 0.45 : h * 0.95; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); break;
    }
    case 'chain':
      line([-h * 0.9, -h * 0.6, -h * 0.2, -h * 0.1, -h * 0.4, h * 0.2, h * 0.9, h * 0.65]); ctx.stroke();
      ctx.beginPath(); ctx.arc(-h * 0.9, -h * 0.6, h * 0.15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(h * 0.9, h * 0.65, h * 0.15, 0, TAU); ctx.fill(); break;
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? h * 0.42 : h; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); break;
    }
    case 'dice':
      roundRect(ctx, -h * 0.8, -h * 0.8, h * 1.6, h * 1.6, h * 0.3); ctx.stroke();
      for (const [a, b] of [[-0.4, -0.4], [0, 0], [0.4, 0.4]]) { ctx.beginPath(); ctx.arc(a * h, b * h, h * 0.13, 0, TAU); ctx.fill(); }
      break;
    case 'clover':
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; ctx.beginPath(); ctx.arc(Math.cos(a) * h * 0.4, Math.sin(a) * h * 0.4, h * 0.38, 0, TAU); ctx.fill(); }
      break;
    case 'phoenix':
      ctx.beginPath(); ctx.moveTo(0, h);
      ctx.quadraticCurveTo(-h * 1.1, h * 0.1, -h * 0.35, -h); ctx.quadraticCurveTo(-h * 0.2, -h * 0.2, 0, -h * 0.05);
      ctx.quadraticCurveTo(h * 0.2, -h * 0.2, h * 0.35, -h); ctx.quadraticCurveTo(h * 1.1, h * 0.1, 0, h); ctx.fill(); break;
    case 'cards':
      for (let i = -1; i <= 1; i++) { ctx.save(); ctx.rotate(i * 0.3); roundRect(ctx, -h * 0.35, -h * 0.85, h * 0.7, h * 1.1, h * 0.12); ctx.stroke(); ctx.restore(); }
      break;
    case 'box':
      ctx.strokeRect(-h * 0.75, -h * 0.5, h * 1.5, h * 1.2); line([-h * 0.75, -h * 0.1, h * 0.75, -h * 0.1]); ctx.stroke();
      ctx.fillRect(-h * 0.12, -h * 0.25, h * 0.24, h * 0.35); break;
    case 'lock':
      ctx.beginPath(); ctx.arc(0, -h * 0.2, h * 0.42, Math.PI, 0); ctx.stroke();
      roundRect(ctx, -h * 0.65, -h * 0.2, h * 1.3, h * 1.05, h * 0.15); ctx.fill(); break;
    case 'pause': ctx.fillRect(-h * 0.5, -h * 0.6, h * 0.35, h * 1.2); ctx.fillRect(h * 0.15, -h * 0.6, h * 0.35, h * 1.2); break;
    default: ctx.beginPath(); ctx.arc(0, 0, h * 0.6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
