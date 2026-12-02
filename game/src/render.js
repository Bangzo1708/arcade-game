// Drawing for EMBERFALL: the cavern, the lantern light and the dark around
// it, the HUD (score on top, lantern lives in a corner, wave number), and
// the title / wave / game-over screens. render.js never changes game state;
// world.js owns that.
import { ARENA } from './enemies.js';
import { FUEL_MAX, comboMultiplier, lightRadius } from './world.js';
import {
  COLORS,
  drawBackground,
  drawBolt,
  drawEmber,
  drawLanternIcon,
  drawParticle,
  drawShadeBody,
  drawShadeEyes,
  drawShadowBolt,
  drawWarden,
} from './sprites.js';

// An offscreen canvas holds the darkness: each frame it is filled dark and
// a radial hole is punched where the lantern shines, then it is drawn over
// the world. Anything outside the light is swallowed; only the shades'
// eyes are drawn after it, so they glow out of the black.
const darkCanvas = document.createElement('canvas');
darkCanvas.width = ARENA.w;
darkCanvas.height = ARENA.h;
const darkCtx = darkCanvas.getContext('2d');

function fmtScore(n) {
  return n.toLocaleString('en-US');
}

function drawHud(ctx, world) {
  const w = ARENA.w;
  // Top bar.
  ctx.fillStyle = 'rgba(2,2,14,0.92)';
  ctx.fillRect(0, 0, w, ARENA.hud);
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(0, ARENA.hud - 2, w, 2);

  // Left: lantern lives + the fuel gauge + embers gathered.
  for (let i = 0; i < world.lives; i++) {
    drawLanternIcon(ctx, 26 + i * 30, 28, 20);
  }
  const fuelX = 26 + world.lives * 30 + 12;
  const fuelW = 110;
  ctx.fillStyle = '#241a10';
  ctx.fillRect(fuelX, 18, fuelW, 12);
  const fuelFrac = Math.max(0, world.fuel / FUEL_MAX);
  ctx.fillStyle = world.fuel < 20 ? '#ff3b5c' : COLORS.ember;
  ctx.fillRect(fuelX, 18, fuelW * fuelFrac, 12);
  ctx.strokeStyle = '#8a6a30';
  ctx.lineWidth = 1;
  ctx.strokeRect(fuelX, 18, fuelW, 12);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL', fuelX, 44);
  ctx.fillStyle = COLORS.ember;
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`◆ ${world.embers}`, fuelX + 46, 44);

  // Centre: the score, biggest text on screen; combo beneath it.
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`SCORE ${fmtScore(world.score)}`, w / 2, 26);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px monospace';
  if (world.combo > 1) {
    ctx.fillStyle = COLORS.flame;
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`COMBO ×${comboMultiplier(world).toFixed(2)}  •  BEST ${fmtScore(world.best)}`, w / 2, 47);
  } else {
    ctx.fillText(`BEST ${fmtScore(world.best)}`, w / 2, 47);
  }

  // Right: wave number, and a warning while a DARK TIDE runs.
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`WAVE ${world.wave}`, w - 20, 26);
  ctx.fillStyle = world.tide ? COLORS.danger : COLORS.dim;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(world.tide ? 'DARK TIDE — FUEL BURNS ×2' : `${world.shades.length + world.spawnQueue.length} SHADES LEFT`, w - 20, 47);
}

function drawDarkness(ctx, world) {
  const p = world.player;
  if (!p) return;
  const r = lightRadius(world);
  darkCtx.clearRect(0, 0, ARENA.w, ARENA.h);
  darkCtx.fillStyle = 'rgba(3,2,12,0.84)';
  darkCtx.fillRect(0, 0, ARENA.w, ARENA.h);
  // Punch the lantern hole: fully clear near the Warden, fading to full
  // dark at the light's rim.
  const hole = darkCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  hole.addColorStop(0, 'rgba(0,0,0,1)');
  hole.addColorStop(0.65, 'rgba(0,0,0,1)');
  hole.addColorStop(1, 'rgba(0,0,0,0)');
  darkCtx.globalCompositeOperation = 'destination-out';
  darkCtx.fillStyle = hole;
  darkCtx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  darkCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCanvas, 0, 0);
  // A warm wash inside the light so the lit ground feels like lamplight.
  const wash = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  wash.addColorStop(0, 'rgba(255, 200, 100, 0.16)');
  wash.addColorStop(1, 'rgba(255, 200, 100, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
}

function drawWorldEntities(ctx, world) {
  const t = world.time;
  for (const e of world.emberDrops) drawEmber(ctx, e.x, e.y, t, e.seed);
  for (const s of world.shades) drawShadeBody(ctx, s, t);
  for (const b of world.bolts) drawBolt(ctx, b.x, b.y, b.angle);
  for (const b of world.shadowBolts) drawShadowBolt(ctx, b.x, b.y, t);
  if (world.player && world.mode !== 'gameover') {
    const p = world.player;
    drawWarden(ctx, p.x, p.y, p.angle, p.invulnerable > 0, t);
  }
  for (const pt of world.particles) drawParticle(ctx, pt);
}

function drawFloats(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

function centerText(ctx, text, y, font, color) {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, ARENA.w / 2, y);
}

function drawTitle(ctx, world) {
  const t = world.time;
  // A few pairs of eyes watching from the dark behind the title.
  const watchers = [
    [180, 200, '#ff3b5c'], [1080, 180, '#ffb347'], [980, 560, '#c46bff'],
    [240, 580, '#7dff5e'], [1120, 380, '#ff2fd6'], [120, 420, '#ff3b5c'],
  ];
  for (const [x, y, eye] of watchers) {
    const blink = Math.sin(t * 1.6 + x) > 0.94 ? 0.2 : 1;
    ctx.save();
    ctx.globalAlpha = 0.9 * blink;
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.arc(x - 7, y, 3, 0, Math.PI * 2);
    ctx.arc(x + 7, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // The Warden's lantern glows at the centre, behind the title.
  const glow = ctx.createRadialGradient(640, 620, 4, 640, 620, 150);
  glow.addColorStop(0, 'rgba(255, 210, 31, 0.35)');
  glow.addColorStop(1, 'rgba(255, 210, 31, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(490, 470, 300, 300);

  ctx.fillStyle = 'rgba(4,2,12,0.66)';
  ctx.fillRect(0, ARENA.hud, ARENA.w, ARENA.h - ARENA.hud);
  centerText(ctx, 'EMBERFALL', 190, 'bold 88px monospace', COLORS.flame);
  centerText(ctx, '— THE LAST LANTERN —', 252, 'bold 22px monospace', COLORS.ember);
  centerText(ctx, 'Only your lantern light can kill the shades.', 336, '20px monospace', COLORS.text);
  centerText(ctx, 'Outside the light they are only eyes in the dark.', 368, '20px monospace', COLORS.text);
  centerText(ctx, 'Fire burns fuel. Embers feed the flame. Kills at the', 400, '20px monospace', COLORS.text);
  centerText(ctx, 'edge of the light pay DOUBLE. Let it die, and the dark takes you.', 432, '20px monospace', COLORS.text);
  centerText(ctx, 'ARROWS / WASD — walk      MOUSE — aim      SPACE / CLICK — fire', 496, '19px monospace', COLORS.dim);
  centerText(ctx, 'P — pause      M — mute      R — restart', 528, '19px monospace', COLORS.dim);
  const blink = Math.floor(t * 2) % 2 === 0;
  if (blink) centerText(ctx, 'PRESS ENTER OR CLICK TO LIGHT THE LANTERN', 592, 'bold 26px monospace', COLORS.flame);
  centerText(ctx, '3 lanterns. One rule: stay in the light.', 652, '17px monospace', COLORS.dim);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(20,2,10,0.80)';
  ctx.fillRect(0, ARENA.hud, ARENA.w, ARENA.h - ARENA.hud);
  centerText(ctx, 'THE DARK PREVAILS', 210, 'bold 72px monospace', COLORS.danger);
  if (world.message) centerText(ctx, world.message, 268, 'bold 22px monospace', COLORS.ember);
  centerText(ctx, `FINAL SCORE  ${fmtScore(world.score)}`, 340, 'bold 40px monospace', COLORS.text);
  centerText(ctx, `WAVE REACHED  ${world.wave}      SHADES DOWN  ${world.kills}      EMBERS  ${world.embers}`, 408, '21px monospace', COLORS.dim);
  if (world.score >= world.best && world.score > 0) {
    centerText(ctx, '★ NEW BEST SCORE ★', 460, 'bold 24px monospace', COLORS.flame);
  }
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) centerText(ctx, 'PRESS R OR ENTER TO LIGHT ANOTHER LANTERN', 548, 'bold 26px monospace', COLORS.warden);
}

function drawWaveBanner(ctx, world) {
  if (world.messageTimer <= 0) return;
  const alpha = Math.min(1, world.messageTimer * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(2,2,14,0.6)';
  // High on the screen, clear of the Warden and the fight below.
  ctx.fillRect(0, 150, ARENA.w, 76);
  centerText(ctx, world.message, 188, 'bold 40px monospace', world.tide ? COLORS.danger : COLORS.flame);
  ctx.restore();
}

export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, ARENA.w, ARENA.h, world.time);
  if (world.mode !== 'title') drawWorldEntities(ctx, world);
  ctx.restore();
  if (world.mode === 'playing' || world.mode === 'waveclear') {
    drawDarkness(ctx, world);
    // The eyes shine through the dark — drawn after the overlay.
    for (const s of world.shades) drawShadeEyes(ctx, s, world.time);
    drawFloats(ctx, world);
  }
  drawHud(ctx, world);
  if (world.mode === 'title') drawTitle(ctx, world);
  if (world.mode === 'gameover') drawGameOver(ctx, world);
  if (world.mode === 'playing' || world.mode === 'waveclear') drawWaveBanner(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(4,2,12,0.7)';
    ctx.fillRect(0, ARENA.hud, ARENA.w, ARENA.h - ARENA.hud);
    centerText(ctx, 'PAUSED', 360, 'bold 64px monospace', COLORS.text);
    centerText(ctx, 'Press P to resume', 440, '20px monospace', COLORS.dim);
  }
}
