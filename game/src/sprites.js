// Canvas-drawn sprites: every shape in the game is vector art drawn here, so
// the game ships no image files at all. All coordinates are in world pixels;
// the caller translates/rotates first where needed.
export const COLORS = {
  bg: '#070418',
  grid: '#141038',
  drone: '#2affc4',
  droneDark: '#0a8f6d',
  bolt: '#ffe14d',
  orb: '#ffd21f',
  orbGlow: 'rgba(255,210,31,0.35)',
  mite: '#ff2fd6',
  miteEye: '#ffffff',
  spinner: '#ff7a1a',
  bulwark: '#b14dff',
  coil: '#27e6ff',
  coilGlow: 'rgba(39,230,255,0.30)',
  text: '#f4f6ff',
  dim: '#8f96c9',
  danger: '#ff3b5c',
};

export function drawBackground(ctx, w, h, t) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);
  // Faint perspective grid, slowly drifting downward.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const step = 64;
  const off = (t * 12) % step;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = -step + off; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  // Static star specks (positions fixed by index, twinkle by time).
  for (let i = 0; i < 90; i++) {
    const sx = (i * 137.5) % w;
    const sy = (i * 211.3) % h;
    const tw = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = `rgba(180,200,255,${tw.toFixed(2)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
}

// The central charging coil: the pad where carried orbs are banked.
export function drawCoil(ctx, x, y, r, t, hot) {
  const pulse = 1 + 0.06 * Math.sin(t * 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = COLORS.coilGlow;
  ctx.beginPath();
  ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.coil;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
  ctx.stroke();
  // Rotating arc segments.
  ctx.lineWidth = 4;
  for (let k = 0; k < 3; k++) {
    const a0 = t * 1.4 + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, r - 5, a0, a0 + 0.9);
    ctx.stroke();
  }
  // Core bolt.
  ctx.fillStyle = hot ? '#ffffff' : COLORS.coil;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(6, 2);
  ctx.lineTo(1, 2);
  ctx.lineTo(8, 16);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The player's harvest drone, nose pointing up (-y) before rotation.
export function drawDrone(ctx, x, y, angle, invulnerable, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (invulnerable && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Thruster flame.
  const flame = 10 + 6 * Math.abs(Math.sin(t * 20));
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.lineTo(0, 14 + flame);
  ctx.lineTo(6, 14);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept dart.
  ctx.fillStyle = COLORS.drone;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(6, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-6, 8);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.droneDark;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(5, 8);
  ctx.lineTo(-5, 8);
  ctx.closePath();
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A small drone icon for the lives counter in the HUD.
export function drawDroneIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = COLORS.drone;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.65, size * 0.6);
  ctx.lineTo(0, size * 0.35);
  ctx.lineTo(-size * 0.65, size * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBolt(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.bolt;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(3.5, 6);
  ctx.lineTo(-3.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A volt orb: gold core with a pulsing halo.
export function drawOrb(ctx, x, y, t, seed) {
  const pulse = 1 + 0.15 * Math.sin(t * 5 + seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = COLORS.orbGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 13 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.orb;
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7c0';
  ctx.beginPath();
  ctx.arc(-1.5, -1.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Enemy: a spark mite — magenta blob with two eyes, wobbling as it drifts.
export function drawMite(ctx, x, y, r, t, seed) {
  const wob = 1 + 0.08 * Math.sin(t * 6 + seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(wob, 1 / wob);
  ctx.fillStyle = COLORS.mite;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Spikes.
  ctx.strokeStyle = COLORS.mite;
  ctx.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + seed;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    ctx.lineTo(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7));
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.miteEye;
  ctx.beginPath();
  ctx.arc(-r * 0.35, -r * 0.25, r * 0.22, 0, Math.PI * 2);
  ctx.arc(r * 0.35, -r * 0.25, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0016';
  ctx.beginPath();
  ctx.arc(-r * 0.35, -r * 0.25, r * 0.1, 0, Math.PI * 2);
  ctx.arc(r * 0.35, -r * 0.25, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Enemy: a spinner — orange gear that rotates and fires nothing, but hurts.
export function drawSpinner(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 2.2);
  ctx.fillStyle = COLORS.spinner;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const a2 = a + Math.PI / 8;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a2) * r * 0.62, Math.sin(a2) * r * 0.62);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a2d00';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Enemy: a bulwark — big slow hexagon, many hit points, rich orb drop.
export function drawBulwark(ctx, x, y, r, t, hp, maxHp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.5) * 0.15);
  ctx.fillStyle = COLORS.bulwark;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e9c8ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2a0033';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.5)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(hp), 0, 1);
  ctx.restore();
  // HP bar above the bulwark.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - r, y - r - 12, r * 2, 5);
  ctx.fillStyle = COLORS.bulwark;
  ctx.fillRect(x - r, y - r - 12, (r * 2 * hp) / maxHp, 5);
}

// Expanding ring + fading dots for explosions and pickups.
export function drawParticle(ctx, p) {
  const life = p.life / p.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.max(0, life);
  if (p.kind === 'ring') {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - life * 0.6), 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.5, p.size * life), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
