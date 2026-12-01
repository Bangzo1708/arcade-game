// Seeded random numbers (mulberry32). One fixed seed per run keeps spawns and
// screenshot scenes reproducible; gameplay never touches Math.random.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max) from a rng function.
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min));
}

// Pick one item from an array.
export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A value in [min, max).
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Shuffle a copy of an array with the seeded rng (Fisher-Yates).
export function shuffle(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
