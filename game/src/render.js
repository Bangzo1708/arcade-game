// Drawing: the arena, the HUD (score on top, lives in a corner, wave
// number), and the title / wave-clear / game-over screens. render.js never
// changes game state; world.js owns that.
import { ARENA } from './enemies.js';
import { MAX_CARRY } from './world.js';
import {
  COLORS,
  drawBackground,
  drawBolt,
  drawBulwark,
  drawCoil,
  drawDrone,
  drawDroneIcon,
  drawMite,
  drawOrb,
  drawParticle,
  drawSpinner,
} from './sprites.js';

function fmtScore(n) {
  return n.toLocaleString('en-US');
}

export function drawHud(ctx, world) {
  const w = ARENA.w;
  // Top bar.
  ctx.fillStyle = 'rgba(2,2,16,0.92)';
  ctx.fillRect(0, 0, w, ARENA.hud);
  ctx.fillStyle = '#2a2460';
  ctx.fillRect(0, ARENA.hud - 2, w, 2);

  // Left: lives as drone icons + carried orbs.
  for (let i = 0; i < world.lives; i++) {
    drawDroneIcon(ctx, 26 + i * 28, 28, 11);
  }
  ctx.fillStyle = COLORS.orb;
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`◆ CARRY ${world.carry}/${MAX_CARRY}`, 26 + world.lives * 28 + 14, 28);

  // Centre: the score, biggest text on screen.
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`SCORE ${fmtScore(world.score)}`, w / 2, 29);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px monospace';
  ctx.fillText(`BANKED ${world.banked} ORBS  •  BEST ${fmtScore(world.best)}`, w / 2, 48);

  // Right: wave number.
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`WAVE ${world.wave}`, w - 20, 29);
}

function drawWorldEntities(ctx, world) {
  const t = world.time;
  const hot = world.carry > 0;
  drawCoil(ctx, ARENA.coilX, ARENA.coilY, ARENA.coilR, t, hot);
  if (hot) {
    ctx.fillStyle = COLORS.coil;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BANK HERE', ARENA.coilX, ARENA.coilY + ARENA.coilR + 20);
  }
  for (const o of world.orbs) drawOrb(ctx, o.x, o.y, t, o.seed);
  for (const e of world.enemies) {
    if (e.flash > 0) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (e.kind === 'mite') drawMite(ctx, e.x, e.y, e.r, t, e.seed);
    else if (e.kind === 'spinner') drawSpinner(ctx, e.x, e.y, e.r, t);
    else drawBulwark(ctx, e.x, e.y, e.r, t, e.hp, e.maxHp);
  }
  for (const b of world.bullets) drawBolt(ctx, b.x, b.y, b.angle);
  if (world.player && world.mode !== 'gameover') {
    const p = world.player;
    drawDrone(ctx, p.x, p.y, p.angle, p.invulnerable > 0, t);
    // Orbiting carried orbs around the drone.
    for (let i = 0; i < world.carry; i++) {
      const a = (i / Math.max(1, world.carry)) * Math.PI * 2 + t * 2;
      drawOrb(ctx, p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30, t, i * 1.7);
    }
  }
  for (const pt of world.particles) drawParticle(ctx, pt);
  // Floating score popups.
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
  // Dim the arena behind the title.
  ctx.fillStyle = 'rgba(4,2,20,0.72)';
  ctx.fillRect(0, ARENA.hud, ARENA.w, ARENA.h - ARENA.hud);
  // A demo drone + mites drifting behind the text, kept clear of the copy.
  drawDrone(ctx, ARENA.w / 2 - 330, 300 + Math.sin(t) * 12, -Math.PI / 2 + 0.4, false, t);
  drawMite(ctx, ARENA.w / 2 + 330, 250 + Math.cos(t * 0.8) * 14, 18, t, 2);
  drawSpinner(ctx, ARENA.w / 2 + 370, 580, 16, t);
  drawOrb(ctx, ARENA.w / 2 - 350, 580 + Math.sin(t * 1.3) * 8, t, 5);

  centerText(ctx, 'VOLT HARVEST', 210, 'bold 84px monospace', COLORS.drone);
  centerText(ctx, 'A NEON ARCADE HARVEST', 268, 'bold 22px monospace', COLORS.coil);
  centerText(ctx, 'Blast spark mites. Grab their volt orbs.', 350, '20px monospace', COLORS.text);
  centerText(ctx, 'Carry orbs to the COIL to bank them — the more you carry,', 382, '20px monospace', COLORS.text);
  centerText(ctx, 'the slower and fatter you fly. Die, and the haul scatters.', 414, '20px monospace', COLORS.text);
  centerText(ctx, 'ARROWS / WASD — fly      MOUSE — aim      SPACE / CLICK — fire', 478, '19px monospace', COLORS.dim);
  centerText(ctx, 'P — pause      M — mute', 510, '19px monospace', COLORS.dim);
  const blink = Math.floor(t * 2) % 2 === 0;
  if (blink) centerText(ctx, 'PRESS ENTER OR CLICK TO START', 590, 'bold 26px monospace', COLORS.orb);
  centerText(ctx, '3 drones. 12 orbs max. How greedy are you?', 650, '17px monospace', COLORS.dim);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(20,2,10,0.78)';
  ctx.fillRect(0, ARENA.hud, ARENA.w, ARENA.h - ARENA.hud);
  centerText(ctx, 'GAME OVER', 230, 'bold 76px monospace', COLORS.danger);
  centerText(ctx, `FINAL SCORE  ${fmtScore(world.score)}`, 330, 'bold 40px monospace', COLORS.text);
  centerText(ctx, `WAVE REACHED  ${world.wave}      ORBS BANKED  ${world.banked}      MITES DOWN  ${world.kills}`, 400, '21px monospace', COLORS.dim);
  if (world.score >= world.best && world.score > 0) {
    centerText(ctx, '★ NEW BEST SCORE ★', 452, 'bold 24px monospace', COLORS.orb);
  }
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) centerText(ctx, 'PRESS R OR ENTER TO PLAY AGAIN', 540, 'bold 26px monospace', COLORS.drone);
}

function drawWaveBanner(ctx, world) {
  if (world.messageTimer <= 0) return;
  const alpha = Math.min(1, world.messageTimer * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(2,2,16,0.6)';
  ctx.fillRect(0, 300, ARENA.w, 76);
  centerText(ctx, world.message, 338, 'bold 40px monospace', world.mode === 'waveclear' ? COLORS.drone : COLORS.orb);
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
  drawHud(ctx, world);
  if (world.mode === 'title') drawTitle(ctx, world);
  if (world.mode === 'gameover') drawGameOver(ctx, world);
  if (world.mode === 'playing' || world.mode === 'waveclear') drawWaveBanner(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(4,2,20,0.7)';
    ctx.fillRect(0, ARENA.hud, ARENA.w, ARENA.h - ARENA.hud);
    centerText(ctx, 'PAUSED', 360, 'bold 64px monospace', COLORS.text);
    centerText(ctx, 'Press P to resume', 440, '20px monospace', COLORS.dim);
  }
}
