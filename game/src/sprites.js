// All the shapes EMBERFALL draws: the Warden and his lantern, the shades
// (bodies for the light, eyes for the dark), embers, bolts, particles and
// the cavern background. Canvas paths only — no image files, no network.
import { KINDS } from './enemies.js';

export const COLORS = {
  text: '#ffe9c4',
  dim: '#a89878',
  ember: '#ffb347',
  flame: '#ffd21f',
  danger: '#ff3b5c',
  warden: '#ffe9a8',
  cloak: '#7a5c2e',
  light: '#ffcf6e',
  mint: '#2affc4',
  violet: '#c46bff',
};

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// The cavern: a near-black gradient, faint far embers drifting up, and a
// vignette that keeps the eye in the middle of the arena.
export function drawBackground(ctx, w, h, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0e0a1e');
  g.addColorStop(0.55, '#0a0616');
  g.addColorStop(1, '#06030d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Soft warm pools on the cavern floor: faint amber blotches that only
  // show where the lantern light falls, so the lit ground has texture.
  for (let i = 0; i < 9; i++) {
    const px = ((i * 389.7) % (w - 200)) + 100;
    const py = 120 + ((i * 211.3) % (h - 240));
    const pr = 90 + (i % 3) * 40;
    const pool = ctx.createRadialGradient(px, py, 0, px, py, pr);
    pool.addColorStop(0, 'rgba(120, 80, 30, 0.20)');
    pool.addColorStop(1, 'rgba(120, 80, 30, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  // Far embers: tiny warm specks rising slowly, seeded by index so they
  // never jump between frames.
  for (let i = 0; i < 46; i++) {
    const sx = (i * 277.3) % w;
    const sy = (h - ((i * 131.7 + t * (8 + (i % 5) * 3)) % (h + 40))) % (h + 40);
    const tw = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = `rgba(255, 179, 71, ${tw.toFixed(3)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  // Faint stalactite teeth along the top and bottom edges.
  ctx.fillStyle = '#120b24';
  for (let i = 0; i < 22; i++) {
    const x = i * 60 + 14;
    const len = 14 + ((i * 37) % 26);
    ctx.beginPath();
    ctx.moveTo(x, 56);
    ctx.lineTo(x + 16, 56);
    ctx.lineTo(x + 8, 56 + len);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 30, h);
    ctx.lineTo(x + 46, h);
    ctx.lineTo(x + 38, h - len * 0.7);
    ctx.closePath();
    ctx.fill();
  }
}

// The Warden: a small hooded figure, cloak pointing where he moves, lantern
// swinging ahead of him in the aim direction, flame flickering.
export function drawWarden(ctx, x, y, angle, invulnerable, t) {
  ctx.save();
  ctx.translate(x, y);
  if (invulnerable > 0 && Math.floor(t * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lantern glow behind the figure.
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 60);
  glow.addColorStop(0, 'rgba(255, 210, 31, 0.55)');
  glow.addColorStop(1, 'rgba(255, 210, 31, 0)');
  ctx.fillStyle = glow;
  circle(ctx, 0, 0, 60);
  // Cloak: a triangle rotated to the aim, hood a warm circle on top.
  ctx.rotate(angle);
  ctx.fillStyle = '#9a7a3c';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.beginPath();
  ctx.arc(0, -4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.warden;
  ctx.beginPath();
  ctx.arc(0, -5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // The lantern hangs ahead of the hood, flame dancing.
  const flick = Math.sin(t * 17) * 1.2;
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(-2.5, -30, 5, 8);
  ctx.fillStyle = COLORS.flame;
  ctx.beginPath();
  ctx.ellipse(0, -33 + flick * 0.4, 3.4, 5 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(0, -32, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A small lantern icon for the lives row in the HUD.
export function drawLanternIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = COLORS.flame;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.32, s * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(-s * 0.34, -s * 0.62, s * 0.68, s * 0.2);
  ctx.fillRect(-s * 0.34, s * 0.42, s * 0.68, s * 0.2);
  ctx.strokeStyle = '#8a6a30';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -s * 0.55, s * 0.3, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

// A shade's body: a lumpy shadow blob, only really visible inside the light.
// Drawn before the darkness overlay, so the dark swallows it outside.
export function drawShadeBody(ctx, shade, t) {
  const def = KINDS[shade.kind];
  const wob = Math.sin(t * 3 + shade.seed) * 2;
  ctx.save();
  ctx.translate(shade.x, shade.y);
  ctx.fillStyle = def.body;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = shade.r + Math.sin(a * 3 + shade.seed) * 3 + wob * 0.4;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // A faint rim so the body reads even at the light's edge.
  ctx.strokeStyle = def.eye;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  if (shade.flash > 0) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    circle(ctx, shade.x, shade.y, shade.r + 3);
    ctx.restore();
  }
  // A brute wears a cracked crown of horns; a spitter carries a dim sac.
  if (shade.kind === 'brute') {
    ctx.save();
    ctx.translate(shade.x, shade.y);
    ctx.fillStyle = def.eye;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * shade.r * 0.55, -shade.r * 0.6);
      ctx.lineTo(side * shade.r * 1.05, -shade.r * 1.25);
      ctx.lineTo(side * shade.r * 0.85, -shade.r * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// A shade's eyes: two glowing dots that shine through the darkness. Drawn
// AFTER the darkness overlay, so the dark is full of watching eyes. This is
// the game's signature look — and the warning that something is out there.
export function drawShadeEyes(ctx, shade, t) {
  const def = KINDS[shade.kind];
  const blink = Math.sin(t * 2.2 + shade.seed * 3) > 0.96 ? 0.25 : 1;
  const spread = shade.r * 0.42;
  const lift = -shade.r * 0.12;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(shade.x, shade.y + lift, 1, shade.x, shade.y + lift, shade.r * 1.1);
  glow.addColorStop(0, def.eye);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.30 * blink;
  ctx.fillStyle = glow;
  circle(ctx, shade.x, shade.y + lift, shade.r * 1.1);
  ctx.globalAlpha = 0.95 * blink;
  ctx.fillStyle = def.eye;
  circle(ctx, shade.x - spread, shade.y + lift, 2.6);
  circle(ctx, shade.x + spread, shade.y + lift, 2.6);
  ctx.fillStyle = '#ffffff';
  circle(ctx, shade.x - spread, shade.y + lift, 1.1);
  circle(ctx, shade.x + spread, shade.y + lift, 1.1);
  ctx.restore();
}

// An ember: a warm diamond that pulses, with a soft halo.
export function drawEmber(ctx, x, y, t, seed) {
  const pulse = 1 + 0.18 * Math.sin(t * 5 + seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.7)');
  glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = glow;
  circle(ctx, 0, 0, 16);
  ctx.globalCompositeOperation = 'source-over';
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = COLORS.ember;
  const s = 6.5 * pulse;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(-s / 4, -s / 4, s / 2, s / 2);
  ctx.restore();
}

// An ember bolt: a short comet of flame along its flight angle.
export function drawBolt(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(-14, 0, 8, 0);
  g.addColorStop(0, 'rgba(255, 140, 40, 0)');
  g.addColorStop(0.7, 'rgba(255, 210, 31, 0.9)');
  g.addColorStop(1, 'rgba(255, 246, 216, 1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(-3, 0, 12, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A shadow bolt: a violet-black orb with a sickly rim, spit by spitters.
export function drawShadowBolt(ctx, x, y, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, 14);
  g.addColorStop(0, 'rgba(196, 107, 255, 0.85)');
  g.addColorStop(0.5, 'rgba(120, 40, 180, 0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  circle(ctx, x, y, 14);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#1a0b26';
  circle(ctx, x, y, 6 + Math.sin(t * 9) * 1);
  ctx.fillStyle = COLORS.violet;
  circle(ctx, x, y, 2.5);
  ctx.restore();
}

// Explosion sparks and expanding rings.
export function drawParticle(ctx, pt) {
  const a = Math.max(0, pt.life / pt.maxLife);
  ctx.save();
  if (pt.kind === 'ring') {
    ctx.globalAlpha = a;
    ctx.strokeStyle = pt.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size + (1 - a) * 34, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.size * a + 0.5);
  }
  ctx.restore();
}
