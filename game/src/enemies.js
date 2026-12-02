// The shades that hunt the Warden, and the waves they arrive in. The field
// is a 1280x720 arena; shades spawn at the edges and drift toward the light.
// A shade is only a pair of eyes in the dark: it takes damage only once its
// body crosses into the lantern's light.
import { randInt, randPick, randRange } from './rng.js';

export const ARENA = { w: 1280, h: 720, hud: 56 };

// One entry per shade: hit points, radius, speed, score, embers dropped,
// and the colour of its eyes in the dark.
export const KINDS = {
  wisp: { hp: 1, r: 13, speed: 118, score: 50, embers: 1, eye: '#ffb347', body: '#3a2b12' },
  shade: { hp: 2, r: 17, speed: 82, score: 120, embers: 1, eye: '#ff3b5c', body: '#2c1230' },
  spitter: { hp: 2, r: 16, speed: 66, score: 150, embers: 2, eye: '#7dff5e', body: '#122b16' },
  splitter: { hp: 3, r: 21, speed: 58, score: 180, embers: 2, eye: '#c46bff', body: '#241233' },
  brute: { hp: 6, r: 34, speed: 36, score: 300, embers: 3, eye: '#ff2fd6', body: '#33122b' },
};

// How many of each kind a wave fields. Later waves add shades, then
// spitters, splitters and brutes; every 5th wave is a DARK TIDE of wisps
// that drains the lantern twice as fast.
export function waveComposition(wave) {
  const wisps = 5 + wave * 2;
  const shades = wave >= 2 ? 2 + wave : 0;
  const spitters = wave >= 3 ? 1 + Math.floor(wave / 3) : 0;
  const splitters = wave >= 4 ? Math.floor(wave / 2) : 0;
  const brutes = wave >= 3 ? Math.floor((wave - 1) / 2) : 0;
  const tide = wave % 5 === 0;
  return { wisp: wisps, shade: shades, spitter: spitters, splitter: splitters, brute: brutes, tide };
}

export function waveTotal(wave) {
  const c = waveComposition(wave);
  return c.wisp + c.shade + c.spitter + c.splitter + c.brute + (c.tide ? 10 : 0);
}

// Spawn one shade of the given kind at a random arena edge.
export function spawnShade(rng, kind, wave) {
  const def = KINDS[kind];
  const edge = randInt(rng, 0, 4);
  let x;
  let y;
  if (edge === 0) { x = randRange(rng, 40, ARENA.w - 40); y = ARENA.hud + 24; }
  else if (edge === 1) { x = randRange(rng, 40, ARENA.w - 40); y = ARENA.h - 24; }
  else if (edge === 2) { x = 24; y = randRange(rng, ARENA.hud + 40, ARENA.h - 40); }
  else { x = ARENA.w - 24; y = randRange(rng, ARENA.hud + 40, ARENA.h - 40); }
  const boost = 1 + (wave - 1) * 0.05;
  return {
    kind, x, y, vx: 0, vy: 0,
    r: def.r, hp: def.hp, maxHp: def.hp,
    speed: def.speed * boost * randRange(rng, 0.85, 1.15),
    score: def.score, embers: def.embers,
    seed: rng() * 10,
    // Spitters hold off and shoot; the rest close in. A splitter's children
    // inherit its seed so they burst apart in a fan.
    holdRange: kind === 'spitter' ? randRange(rng, 260, 320) : 0,
    spitTimer: randRange(rng, 1.2, 2.4),
    flash: 0,
    wobble: randRange(rng, 0, Math.PI * 2),
  };
}

// Build the spawn queue for a wave: shuffled kinds, plus a ring of extra
// wisps on a DARK TIDE wave.
export function buildSpawnQueue(rng, wave) {
  const c = waveComposition(wave);
  const queue = [];
  for (let i = 0; i < c.wisp; i++) queue.push('wisp');
  for (let i = 0; i < c.shade; i++) queue.push('shade');
  for (let i = 0; i < c.spitter; i++) queue.push('spitter');
  for (let i = 0; i < c.splitter; i++) queue.push('splitter');
  for (let i = 0; i < c.brute; i++) queue.push('brute');
  // Fisher-Yates with the seeded rng so the queue order is reproducible.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  if (c.tide) {
    for (let i = 0; i < 10; i++) queue.push('wisp');
  }
  return queue;
}

// A splitter bursts into two wisps where it died, already inside the light
// so the player can finish them off.
export function splitShade(rng, parent) {
  const out = [];
  for (const dir of [-1, 1]) {
    const a = parent.seed + dir * 0.9;
    out.push({
      kind: 'wisp',
      x: parent.x + Math.cos(a) * 26,
      y: parent.y + Math.sin(a) * 26,
      vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
      r: KINDS.wisp.r, hp: 1, maxHp: 1,
      speed: KINDS.wisp.speed, score: KINDS.wisp.score, embers: 0,
      seed: rng() * 10, holdRange: 0,
      spitTimer: 0, flash: 0, wobble: rng() * Math.PI * 2,
    });
  }
  return out;
}
