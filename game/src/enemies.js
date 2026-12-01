// Enemy kinds, wave composition and spawning. The field is a 1280x720 arena
// with the charging coil at its centre; enemies spawn at the edges and close in.
import { randInt, randPick, randRange } from './rng.js';

export const ARENA = { w: 1280, h: 720, hud: 56, coilX: 640, coilY: 388, coilR: 46 };

// One entry per kind: hit points, radius, speed, score, orbs dropped, colour.
export const KINDS = {
  mite: { hp: 1, r: 15, speed: 62, score: 50, orbs: 1 },
  spinner: { hp: 2, r: 17, speed: 96, score: 120, orbs: 2 },
  bulwark: { hp: 5, r: 34, speed: 34, score: 300, orbs: 4 },
};

// How many of each kind a wave fields. Later waves add spinners, then
// bulwarks, and a "surge" ring every 4th wave.
export function waveComposition(wave) {
  const mites = 6 + wave * 2;
  const spinners = wave >= 2 ? 2 + wave : 0;
  const bulwarks = wave >= 3 ? Math.floor((wave - 1) / 2) : 0;
  return { mite: mites, spinner: spinners, bulwark: bulwarks, surge: wave % 4 === 0 };
}

export function waveTotal(wave) {
  const c = waveComposition(wave);
  return c.mite + c.spinner + c.bulwark + (c.surge ? 8 : 0);
}

// Spawn one enemy of the given kind at a random arena edge.
export function spawnEnemy(rng, kind, wave) {
  const def = KINDS[kind];
  const edge = randInt(rng, 0, 4);
  let x;
  let y;
  if (edge === 0) { x = randRange(rng, 40, ARENA.w - 40); y = ARENA.hud + 24; }
  else if (edge === 1) { x = randRange(rng, 40, ARENA.w - 40); y = ARENA.h - 24; }
  else if (edge === 2) { x = 24; y = randRange(rng, ARENA.hud + 40, ARENA.h - 40); }
  else { x = ARENA.w - 24; y = randRange(rng, ARENA.hud + 40, ARENA.h - 40); }
  const speedBoost = 1 + (wave - 1) * 0.06;
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * speedBoost * randRange(rng, 0.85, 1.15),
    score: def.score,
    orbs: def.orbs,
    seed: rng() * 10,
    // Spinners circle the player instead of chasing straight.
    orbitDir: randPick(rng, [-1, 1]),
    orbitR: randRange(rng, 120, 220),
    flash: 0,
  };
}

// Build the spawn queue for a wave: shuffled kinds, plus a surge ring of
// mites around the coil on every 4th wave.
export function buildSpawnQueue(rng, wave) {
  const c = waveComposition(wave);
  const queue = [];
  for (let i = 0; i < c.mite; i++) queue.push('mite');
  for (let i = 0; i < c.spinner; i++) queue.push('spinner');
  for (let i = 0; i < c.bulwark; i++) queue.push('bulwark');
  // Fisher-Yates with the seeded rng so the queue order is reproducible.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  if (c.surge) {
    for (let i = 0; i < 8; i++) queue.push('surge-mite');
  }
  return queue;
}

// A surge mite spawns on a ring around the coil and dives at the player.
export function spawnSurgeMite(rng, index, wave) {
  const a = (index / 8) * Math.PI * 2;
  const def = KINDS.mite;
  return {
    kind: 'mite',
    x: ARENA.coilX + Math.cos(a) * 260,
    y: ARENA.coilY + Math.sin(a) * 260,
    vx: 0,
    vy: 0,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * (1 + (wave - 1) * 0.06) * 1.25,
    score: def.score,
    orbs: def.orbs,
    seed: rng() * 10,
    orbitDir: 1,
    orbitR: 0,
    flash: 0,
  };
}
