// Seeded random numbers for EMBERFALL: the same seed always deals the same
// waves, so a screenshot staged from a seed is reproducible, and two runs of
// the game play the same opening. Plain mulberry32, no dependencies.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A float in [min, max).
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max] inclusive.
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// One element of an array, picked uniformly.
export function randPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A unit vector pointing in a random direction.
export function randDirection(rng) {
  const a = rng() * Math.PI * 2;
  return { x: Math.cos(a), y: Math.sin(a) };
}
