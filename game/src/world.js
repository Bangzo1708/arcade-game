// Game state and the per-frame update for EMBERFALL: the Warden's movement
// and fire, the lantern's fuel and light, shade AI, ember pickups, waves,
// combo scoring, lives and game over. No drawing here — render.js owns the
// canvas, sprites.js owns the shapes.
import { ARENA, KINDS, buildSpawnQueue, spawnShade, splitShade, waveTotal } from './enemies.js';

export const START_LIVES = 3;
export const FUEL_MAX = 100;
export const FUEL_START = 100;
export const FUEL_RESPAWN = 70;
export const FUEL_DRAIN = 1.5; // per second; doubled on a DARK TIDE wave
export const SHOT_FUEL = 0.8; // every ember bolt burns a little lantern oil
export const EMBER_FUEL = 14; // one ember buys back this much light
export const COMBO_WINDOW = 2.5; // seconds to keep a kill streak alive
export const LIGHT_BASE = 120;
export const LIGHT_PER_FUEL = 1.5;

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
    tide: false,
    fuel: FUEL_START,
    combo: 0,
    comboTimer: 0,
    kills: 0,
    embers: 0,
    spawned: 0,
    spawnQueue: [],
    spawnTimer: 0,
    waveBanner: 0,
    shake: 0,
    player: null,
    bolts: [],
    shades: [],
    shadowBolts: [],
    emberDrops: [],
    particles: [],
    floats: [],
    message: '',
    messageTimer: 0,
    fuelWarned: false,
  };
}

// The lantern's light radius, with a candle flicker so the edge breathes.
export function lightRadius(world) {
  const t = world.time;
  const flicker = 1 + 0.02 * Math.sin(t * 13) + 0.012 * Math.sin(t * 29 + 1.7);
  return (LIGHT_BASE + world.fuel * LIGHT_PER_FUEL) * flicker;
}

// A kill's multiplier: the streak pays more the longer it runs.
export function comboMultiplier(world) {
  return 1 + Math.min(world.combo, 8) * 0.25;
}

function placeWarden(world) {
  world.player = {
    x: ARENA.w / 2,
    y: ARENA.hud + (ARENA.h - ARENA.hud) / 2 + 40,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    r: 14,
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
  world.tide = false;
  world.fuel = FUEL_START;
  world.combo = 0;
  world.comboTimer = 0;
  world.kills = 0;
  world.embers = 0;
  world.bolts = [];
  world.shades = [];
  world.shadowBolts = [];
  world.emberDrops = [];
  world.particles = [];
  world.floats = [];
  world.shake = 0;
  world.fuelWarned = false;
  placeWarden(world);
  beginWave(world, 1);
  world.audio.startMusic();
}

function beginWave(world, wave) {
  world.wave = wave;
  world.tide = wave % 5 === 0;
  world.spawnQueue = buildSpawnQueue(world.rng, wave);
  world.spawned = 0;
  world.spawnTimer = 0.5;
  world.waveBanner = 2.2;
  world.message = world.tide ? `WAVE ${wave} — DARK TIDE!` : `WAVE ${wave}`;
  world.messageTimer = 2.2;
  if (world.tide) world.audio.tideHorn();
  else world.audio.waveHorn();
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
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

function dropEmbers(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const d = 14 + world.rng() * 30;
    world.emberDrops.push({
      x: Math.min(ARENA.w - 16, Math.max(16, x + Math.cos(a) * d)),
      y: Math.min(ARENA.h - 16, Math.max(ARENA.hud + 16, y + Math.sin(a) * d)),
      vx: Math.cos(a) * 40,
      vy: Math.sin(a) * 40,
      seed: world.rng() * 10,
      life: 14,
    });
  }
}

function awardKill(world, shade, index) {
  world.shades.splice(index, 1);
  world.kills++;
  // A kill at the rim of the light is a gamble that paid off: double points.
  const p = world.player;
  const d = p ? Math.hypot(shade.x - p.x, shade.y - p.y) : 0;
  const edge = p && d > lightRadius(world) * 0.72;
  world.combo++;
  world.comboTimer = COMBO_WINDOW;
  const gained = Math.round(shade.score * comboMultiplier(world) * (edge ? 2 : 1));
  world.score += gained;
  addFloat(world, shade.x, shade.y - 18, edge ? `EDGE KILL +${gained}` : `+${gained}`, edge ? '#ffd21f' : '#ffe9a8');
  const color = KINDS[shade.kind].eye;
  burst(world, shade.x, shade.y, color, shade.kind === 'brute' ? 26 : 12, 180);
  dropEmbers(world, shade.x, shade.y, shade.embers);
  if (edge) world.audio.edgeKill();
  else world.audio.kill(world.combo);
  world.shake = Math.max(world.shake, shade.kind === 'brute' ? 0.35 : 0.15);
  if (shade.kind === 'splitter') {
    for (const child of splitShade(world.rng, shade)) world.shades.push(child);
  }
}

// The lantern ran dry: the dark takes the Warden. Losing the last lantern
// ends the game; otherwise the Warden relights with a fresh lamp.
function loseToDarkness(world) {
  world.lives--;
  world.shake = 0.5;
  burst(world, world.player.x, world.player.y, '#ff3b5c', 24, 260);
  world.audio.hit();
  world.fuelWarned = false;
  if (world.lives <= 0) {
    endGame(world, 'THE DARK TOOK YOU');
    return;
  }
  world.fuel = FUEL_RESPAWN;
  world.combo = 0;
  // The relight blast scatters the shades crowding the Warden.
  for (let i = world.shades.length - 1; i >= 0; i--) {
    const s = world.shades[i];
    if (Math.hypot(s.x - world.player.x, s.y - world.player.y) < 220) {
      burst(world, s.x, s.y, '#ffd21f', 8, 160);
      world.shades.splice(i, 1);
    }
  }
  placeWarden(world);
  addFloat(world, world.player.x, world.player.y - 40, 'RELIT!', '#ffd21f');
}

function hurtWarden(world, cause) {
  const p = world.player;
  if (!p || p.invulnerable > 0) return;
  world.lives--;
  world.shake = 0.5;
  burst(world, p.x, p.y, '#ff3b5c', 24, 260);
  dropEmbers(world, p.x, p.y, 3);
  world.audio.hit();
  if (world.lives <= 0) {
    endGame(world, cause);
    return;
  }
  world.combo = 0;
  placeWarden(world);
}

function endGame(world, cause) {
  world.mode = 'gameover';
  world.message = cause;
  world.best = Math.max(world.best, world.score);
  world.audio.stopMusic();
  world.audio.gameOver();
}

function steerWarden(world, dt, input) {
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
  p.vx *= Math.pow(0.12, dt);
  p.vy *= Math.pow(0.12, dt);
  const sp = Math.hypot(p.vx, p.vy);
  const max = 300;
  if (sp > max) {
    p.vx = (p.vx / sp) * max;
    p.vy = (p.vy / sp) * max;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.min(ARENA.w - p.r, Math.max(p.r, p.x));
  p.y = Math.min(ARENA.h - p.r, Math.max(ARENA.hud + p.r, p.y));
  // Aim: the mouse aims the lantern (twin-stick); without a mouse, face the
  // direction of travel.
  if (input.mouseActive) p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x) + Math.PI / 2;
  else if (sp > 30) p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
  if (p.invulnerable > 0) p.invulnerable -= dt;

  // Firing: hold Space / Z / mouse button. Every bolt burns lantern oil.
  p.fireTimer -= dt;
  if ((input.fire || input.mouseDown) && p.fireTimer <= 0 && world.fuel > 0) {
    p.fireTimer = 0.15;
    world.fuel = Math.max(0, world.fuel - SHOT_FUEL);
    const a = p.angle - Math.PI / 2;
    world.bolts.push({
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

// The lantern burns down over time; a DARK TIDE wave burns it twice as fast.
function burnFuel(world, dt) {
  const rate = world.tide ? FUEL_DRAIN * 2 : FUEL_DRAIN;
  world.fuel = Math.max(0, world.fuel - rate * dt);
  if (world.fuel < 20 && !world.fuelWarned) {
    world.fuelWarned = true;
    world.audio.fuelLow();
    addFloat(world, world.player.x, world.player.y - 44, 'LANTERN LOW!', '#ff9a3d');
  }
  if (world.fuel >= 20) world.fuelWarned = false;
  if (world.fuel <= 0) loseToDarkness(world);
}

function updateBolts(world, dt) {
  const p = world.player;
  const reach = p ? lightRadius(world) : 0;
  for (let i = world.bolts.length - 1; i >= 0; i--) {
    const b = world.bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    // A bolt fizzles out the moment it leaves the lantern's light: the
    // light is the Warden's only range.
    const outOfLight = p && Math.hypot(b.x - p.x, b.y - p.y) > reach;
    if (b.life <= 0 || outOfLight || b.x < 0 || b.x > ARENA.w || b.y < ARENA.hud || b.y > ARENA.h) {
      if (outOfLight) burst(world, b.x, b.y, '#ffd21f', 3, 60);
      world.bolts.splice(i, 1);
      continue;
    }
    // Hit the first shade the bolt touches — but only a shade whose body
    // has crossed into the light can be hurt.
    for (let j = world.shades.length - 1; j >= 0; j--) {
      const s = world.shades[j];
      const inLight = p && Math.hypot(s.x - p.x, s.y - p.y) < reach + 10;
      if (!inLight) continue;
      const dx = b.x - s.x;
      const dy = b.y - s.y;
      const rr = s.r + 6;
      if (dx * dx + dy * dy < rr * rr) {
        world.bolts.splice(i, 1);
        s.hp--;
        s.flash = 0.12;
        burst(world, b.x, b.y, '#ffe14d', 4, 120);
        if (s.hp <= 0) awardKill(world, s, j);
        break;
      }
    }
  }
}

function updateShades(world, dt) {
  const p = world.player;
  for (const s of world.shades) {
    if (s.flash > 0) s.flash -= dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    s.wobble += dt * 2;
    // A wobble across the chase line keeps the swarm from stacking into a
    // single file.
    const wx = Math.cos(s.wobble) * 0.35;
    const wy = Math.sin(s.wobble) * 0.35;
    let tx = dx / d;
    let ty = dy / d;
    if (s.kind === 'spitter') {
      // Spitters hold off at range and spit shadow bolts — but their
      // holding ring shrinks, so sooner or later they must enter the light.
      s.holdRange = Math.max(120, s.holdRange - 8 * dt);
      if (d > s.holdRange) {
        // Close in.
      } else {
        tx = -dx / d + wx;
        ty = -dy / d + wy;
      }
      s.spitTimer -= dt;
      if (s.spitTimer <= 0 && d < 560) {
        s.spitTimer = 2.2;
        world.shadowBolts.push({
          x: s.x, y: s.y,
          vx: (dx / d) * 190, vy: (dy / d) * 190,
          life: 4,
        });
        world.audio.shoot();
      }
    }
    const mx = tx + wx * 0.5;
    const my = ty + wy * 0.5;
    const ml = Math.hypot(mx, my) || 1;
    s.vx += (mx / ml) * s.speed * 3 * dt;
    s.vy += (my / ml) * s.speed * 3 * dt;
    s.vx *= Math.pow(0.4, dt);
    s.vy *= Math.pow(0.4, dt);
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > s.speed) {
      s.vx = (s.vx / sp) * s.speed;
      s.vy = (s.vy / sp) * s.speed;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.x = Math.min(ARENA.w - s.r, Math.max(s.r, s.x));
    s.y = Math.min(ARENA.h - s.r, Math.max(ARENA.hud + s.r, s.y));
    // Touching the Warden hurts — and the shade that scored the hit burns
    // away with it, so the death always has a visible cause.
    const pdx = p.x - s.x;
    const pdy = p.y - s.y;
    const rr = s.r * 0.85 + p.r * 0.85;
    if (pdx * pdx + pdy * pdy < rr * rr) {
      hurtWarden(world, 'A SHADE TOOK YOU');
      if (world.mode !== 'playing') return;
      const idx = world.shades.indexOf(s);
      if (idx >= 0) awardKill(world, s, idx);
      return;
    }
  }
}

function updateShadowBolts(world, dt) {
  const p = world.player;
  for (let i = world.shadowBolts.length - 1; i >= 0; i--) {
    const b = world.shadowBolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.x > ARENA.w || b.y < ARENA.hud || b.y > ARENA.h) {
      world.shadowBolts.splice(i, 1);
      continue;
    }
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const rr = p.r + 6;
    if (dx * dx + dy * dy < rr * rr) {
      world.shadowBolts.splice(i, 1);
      hurtWarden(world, 'A SHADOW BOLT TOOK YOU');
      return;
    }
  }
}

function updateEmbers(world, dt) {
  const p = world.player;
  for (let i = world.emberDrops.length - 1; i >= 0; i--) {
    const e = world.emberDrops[i];
    e.life -= dt;
    if (e.life <= 0) {
      world.emberDrops.splice(i, 1);
      continue;
    }
    // Drift, then magnet toward the Warden when close.
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 130) {
      e.vx += (dx / d) * 900 * dt;
      e.vy += (dy / d) * 900 * dt;
    }
    e.vx *= Math.pow(0.2, dt);
    e.vy *= Math.pow(0.2, dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (d < p.r + 12) {
      world.emberDrops.splice(i, 1);
      world.fuel = Math.min(FUEL_MAX, world.fuel + EMBER_FUEL);
      world.embers++;
      world.score += 10;
      world.audio.pickup(world.combo);
      addFloat(world, e.x, e.y - 14, '+10  +LIGHT', '#ffd21f');
    }
  }
}

function updateSpawning(world, dt) {
  if (world.spawnQueue.length === 0) return;
  world.spawnTimer -= dt;
  if (world.spawnTimer > 0) return;
  const kind = world.spawnQueue.shift();
  world.shades.push(spawnShade(world.rng, kind, world.wave));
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
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  if (world.mode !== 'playing') {
    updateParticles(world, dt);
    return;
  }
  steerWarden(world, dt, input);
  if (world.mode !== 'playing') return; // hurtWarden may have ended the game
  burnFuel(world, dt);
  if (world.mode !== 'playing') return; // the dark may have taken the Warden
  updateBolts(world, dt);
  updateShades(world, dt);
  if (world.mode !== 'playing') return;
  updateShadowBolts(world, dt);
  if (world.mode !== 'playing') return;
  updateEmbers(world, dt);
  updateSpawning(world, dt);
  updateParticles(world, dt);
  // Wave cleared: every spawned shade is gone.
  if (world.spawnQueue.length === 0 && world.shades.length === 0) {
    const bonus = 400 * world.wave;
    world.score += bonus;
    addFloat(world, ARENA.w / 2, 300, `WAVE CLEAR +${bonus}`, '#2affc4');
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
