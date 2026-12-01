// Game state and the per-frame update: movement, shooting, enemy AI,
// collisions, orb carrying and banking, waves, lives and game over.
// No drawing here — render.js owns the canvas.
import { ARENA, KINDS, buildSpawnQueue, spawnEnemy, spawnSurgeMite, waveTotal } from './enemies.js';

export const MAX_CARRY = 12;
export const START_LIVES = 3;

export function createWorld(rng, audio) {
  return {
    rng,
    audio,
    mode: 'title', // title | playing | waveclear | gameover
    time: 0,
    score: 0,
    best: 0,
    lives: START_LIVES,
    wave: 1,
    carry: 0,
    banked: 0,
    kills: 0,
    spawned: 0,
    spawnQueue: [],
    spawnTimer: 0,
    waveBanner: 0,
    shake: 0,
    player: null,
    bullets: [],
    enemies: [],
    orbs: [],
    particles: [],
    floats: [],
    message: '',
    messageTimer: 0,
  };
}

function resetPlayer(world) {
  world.player = {
    x: ARENA.coilX,
    y: ARENA.coilY + 170,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    r: 15,
    fireTimer: 0,
    invulnerable: 2,
    thrust: 0,
  };
}

export function startGame(world) {
  world.mode = 'playing';
  world.time = 0;
  world.score = 0;
  world.lives = START_LIVES;
  world.wave = 1;
  world.carry = 0;
  world.banked = 0;
  world.kills = 0;
  world.bullets = [];
  world.enemies = [];
  world.orbs = [];
  world.particles = [];
  world.floats = [];
  world.shake = 0;
  resetPlayer(world);
  beginWave(world, 1);
  world.audio.startMusic();
}

function beginWave(world, wave) {
  world.wave = wave;
  world.spawnQueue = buildSpawnQueue(world.rng, wave);
  world.spawned = 0;
  world.spawnTimer = 0.4;
  world.waveBanner = 2.2;
  world.message = wave % 4 === 0 ? `WAVE ${wave} — SURGE RING!` : `WAVE ${wave}`;
  world.messageTimer = 2.2;
  world.audio.waveHorn();
}

// Carrying orbs slows the drone and fattens its hitbox: risk for reward.
export function carryPenalty(world) {
  return 1 + world.carry * 0.045;
}

export function playerSpeed(world) {
  return 300 / (1 + world.carry * 0.05);
}

export function playerRadius(world) {
  return 15 + world.carry * 0.7;
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      kind: 'dot', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      size: 2 + world.rng() * 3, color,
      life: 0.5 + world.rng() * 0.4, maxLife: 0.9,
    });
  }
  world.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, size: 10, color, life: 0.45, maxLife: 0.45 });
}

function dropOrbs(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const d = 14 + world.rng() * 30;
    world.orbs.push({
      x: Math.min(ARENA.w - 16, Math.max(16, x + Math.cos(a) * d)),
      y: Math.min(ARENA.h - 16, Math.max(ARENA.hud + 16, y + Math.sin(a) * d)),
      vx: Math.cos(a) * 40,
      vy: Math.sin(a) * 40,
      seed: world.rng() * 10,
      life: 14,
    });
  }
}

function killEnemy(world, enemy, index) {
  world.enemies.splice(index, 1);
  world.kills++;
  world.score += enemy.score;
  addFloat(world, enemy.x, enemy.y - 18, `+${enemy.score}`, '#ffe14d');
  const color = enemy.kind === 'mite' ? '#ff2fd6' : enemy.kind === 'spinner' ? '#ff7a1a' : '#b14dff';
  burst(world, enemy.x, enemy.y, color, enemy.kind === 'bulwark' ? 26 : 12, 180);
  dropOrbs(world, enemy.x, enemy.y, enemy.orbs);
  world.audio.explode();
  world.shake = Math.max(world.shake, enemy.kind === 'bulwark' ? 0.35 : 0.15);
}

// Banking at the coil: each carried orb is worth 100 x wave, plus a bonus
// when a big haul is banked at once.
function bankOrbs(world) {
  const n = world.carry;
  if (n === 0) return;
  const per = 100 * world.wave;
  const bonus = n >= 6 ? 250 * world.wave : 0;
  const gained = n * per + bonus;
  world.score += gained;
  world.banked += n;
  world.carry = 0;
  addFloat(world, ARENA.coilX, ARENA.coilY - 70, `BANKED +${gained}`, '#27e6ff');
  if (bonus > 0) addFloat(world, ARENA.coilX, ARENA.coilY - 94, `HAUL BONUS +${bonus}`, '#ffd21f');
  burst(world, ARENA.coilX, ARENA.coilY, '#27e6ff', 18, 220);
  world.audio.bank(n);
}

function hurtPlayer(world) {
  const p = world.player;
  if (!p || p.invulnerable > 0) return;
  world.lives--;
  world.shake = 0.5;
  burst(world, p.x, p.y, '#ff3b5c', 24, 260);
  // Every carried orb scatters back onto the field.
  dropOrbs(world, p.x, p.y, world.carry);
  world.carry = 0;
  world.audio.hit();
  if (world.lives <= 0) {
    world.mode = 'gameover';
    world.best = Math.max(world.best, world.score);
    world.audio.stopMusic();
    world.audio.gameOver();
    return;
  }
  resetPlayer(world);
}

function steerPlayer(world, dt, input) {
  const p = world.player;
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
    p.vx += ax * 1500 * dt;
    p.vy += ay * 1500 * dt;
    p.thrust = 1;
  } else if (input.mouseActive) {
    // Mouse steering: glide toward the cursor.
    const dx = input.mouseX - p.x;
    const dy = input.mouseY - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      p.vx += (dx / d) * 1100 * dt;
      p.vy += (dy / d) * 1100 * dt;
      p.thrust = 0.7;
    } else {
      p.thrust = 0;
    }
  } else {
    p.thrust = 0;
  }
  // Drag + speed cap (slower the more orbs are carried).
  p.vx *= Math.pow(0.12, dt);
  p.vy *= Math.pow(0.12, dt);
  const sp = Math.hypot(p.vx, p.vy);
  const max = playerSpeed(world);
  if (sp > max) {
    p.vx = (p.vx / sp) * max;
    p.vy = (p.vy / sp) * max;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const r = playerRadius(world);
  p.x = Math.min(ARENA.w - r, Math.max(r, p.x));
  p.y = Math.min(ARENA.h - r, Math.max(ARENA.hud + r, p.y));
  // Aim: the mouse aims the nose (twin-stick); without a mouse, face the
  // direction of travel.
  if (input.mouseActive) p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x) + Math.PI / 2;
  else if (sp > 30) p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
  if (p.invulnerable > 0) p.invulnerable -= dt;

  // Firing: hold Space / Z / mouse button.
  p.fireTimer -= dt;
  if ((input.fire || input.mouseDown) && p.fireTimer <= 0) {
    p.fireTimer = 0.16;
    const a = p.angle - Math.PI / 2;
    world.bullets.push({
      x: p.x + Math.cos(a) * 20,
      y: p.y + Math.sin(a) * 20,
      vx: Math.cos(a) * 640 + p.vx * 0.4,
      vy: Math.sin(a) * 640 + p.vy * 0.4,
      angle: a,
      life: 0.9,
    });
    world.audio.shoot();
  }
}

function updateBullets(world, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.x > ARENA.w || b.y < ARENA.hud || b.y > ARENA.h) {
      world.bullets.splice(i, 1);
      continue;
    }
    // Hit the first enemy the bolt touches.
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const rr = e.r + 6;
      if (dx * dx + dy * dy < rr * rr) {
        world.bullets.splice(i, 1);
        e.hp--;
        e.flash = 0.12;
        burst(world, b.x, b.y, '#ffe14d', 4, 120);
        if (e.hp <= 0) killEnemy(world, e, j);
        break;
      }
    }
  }
}

function updateEnemies(world, dt) {
  const p = world.player;
  for (const e of world.enemies) {
    if (e.flash > 0) e.flash -= dt;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (e.kind === 'spinner') {
      // Orbit the player at a fixed radius, slowly closing in.
      const want = Math.max(90, e.orbitR - world.time * 1.2);
      const tang = Math.atan2(dy, dx) + Math.PI / 2;
      const radial = d - want;
      e.vx += (Math.cos(tang) * e.orbitDir * e.speed * 0.9 - (dx / d) * radial * 1.4) * dt * 3;
      e.vy += (Math.sin(tang) * e.orbitDir * e.speed * 0.9 - (dy / d) * radial * 1.4) * dt * 3;
    } else {
      // Mites and bulwarks chase straight at the drone.
      e.vx += (dx / d) * e.speed * 3 * dt;
      e.vy += (dy / d) * e.speed * 3 * dt;
    }
    e.vx *= Math.pow(0.4, dt);
    e.vy *= Math.pow(0.4, dt);
    const sp = Math.hypot(e.vx, e.vy);
    if (sp > e.speed) {
      e.vx = (e.vx / sp) * e.speed;
      e.vy = (e.vy / sp) * e.speed;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = Math.min(ARENA.w - e.r, Math.max(e.r, e.x));
    e.y = Math.min(ARENA.h - e.r, Math.max(ARENA.hud + e.r, e.y));
    // Touching the drone hurts.
    const pr = playerRadius(world);
    const pdx = p.x - e.x;
    const pdy = p.y - e.y;
    const rr = e.r * 0.85 + pr * 0.85;
    if (pdx * pdx + pdy * pdy < rr * rr) {
      hurtPlayer(world);
      if (world.mode !== 'playing') return;
      // The enemy that scored the hit is destroyed too.
      const idx = world.enemies.indexOf(e);
      if (idx >= 0) killEnemy(world, e, idx);
      return;
    }
  }
}

function updateOrbs(world, dt) {
  const p = world.player;
  for (let i = world.orbs.length - 1; i >= 0; i--) {
    const o = world.orbs[i];
    o.life -= dt;
    if (o.life <= 0) {
      world.orbs.splice(i, 1);
      continue;
    }
    // Drift, then magnet toward the drone when close.
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.hypot(dx, dy);
    if (d < 130) {
      o.vx += (dx / d) * 900 * dt;
      o.vy += (dy / d) * 900 * dt;
    }
    o.vx *= Math.pow(0.2, dt);
    o.vy *= Math.pow(0.2, dt);
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    const pr = playerRadius(world);
    if (d < pr + 12) {
      world.orbs.splice(i, 1);
      if (world.carry < MAX_CARRY) {
        world.carry++;
        world.score += 10;
        world.audio.pickup(world.carry);
        addFloat(world, o.x, o.y - 14, '+10', '#ffd21f');
      } else {
        world.score += 25;
        addFloat(world, o.x, o.y - 14, 'FULL +25', '#ffd21f');
      }
    }
  }
  // Banking: the drone inside the coil cashes in everything it carries.
  if (p) {
    const dx = p.x - ARENA.coilX;
    const dy = p.y - ARENA.coilY;
    if (Math.hypot(dx, dy) < ARENA.coilR + 6) bankOrbs(world);
  }
}

function updateSpawning(world, dt) {
  if (world.spawnQueue.length === 0) return;
  world.spawnTimer -= dt;
  if (world.spawnTimer > 0) return;
  const kind = world.spawnQueue.shift();
  if (kind === 'surge-mite') {
    const idx = world.spawned % 8;
    world.enemies.push(spawnSurgeMite(world.rng, idx, world.wave));
  } else {
    world.enemies.push(spawnEnemy(world.rng, kind, world.wave));
  }
  world.spawned++;
  world.spawnTimer = Math.max(0.22, 0.85 - world.wave * 0.04);
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.1, dt);
    pt.vy *= Math.pow(0.1, dt);
  }
  for (let i = world.floats.length - 1; i >= 0; i--) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }
}

export function updateWorld(world, dt, input) {
  world.time += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 1.4);
  if (world.waveBanner > 0) world.waveBanner -= dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.mode !== 'playing') {
    updateParticles(world, dt);
    return;
  }
  steerPlayer(world, dt, input);
  if (world.mode !== 'playing') return; // hurtPlayer may have ended the game
  updateBullets(world, dt);
  updateEnemies(world, dt);
  if (world.mode !== 'playing') return;
  updateOrbs(world, dt);
  updateSpawning(world, dt);
  updateParticles(world, dt);
  // Wave cleared: every spawned enemy is dead.
  if (world.spawnQueue.length === 0 && world.enemies.length === 0) {
    const bonus = 500 * world.wave;
    world.score += bonus;
    addFloat(world, ARENA.coilX, ARENA.coilY - 70, `WAVE CLEAR +${bonus}`, '#2affc4');
    world.mode = 'waveclear';
    world.waveBanner = 1.6;
    world.message = `WAVE ${world.wave} CLEAR!  +${bonus}`;
    world.messageTimer = 1.6;
    world.audio.waveHorn();
  }
}

// After the wave-clear pause, start the next wave.
export function updateWaveClear(world, dt) {
  world.time += dt;
  if (world.waveBanner > 0) world.waveBanner -= dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  updateParticles(world, dt);
  if (world.waveBanner <= 0) {
    world.mode = 'playing';
    beginWave(world, world.wave + 1);
  }
}

export { waveTotal };
