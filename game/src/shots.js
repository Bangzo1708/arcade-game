// Deterministic screenshot staging for ?shot=<scene>&seed=<n>.
// A staged scene builds a fixed world, steps it a fixed number of ticks with
// a scripted input, then renders once and freezes — so the screenshot is a
// real render of the game's own code, reproducible from the seed. Normal play
// never loads this path (main.js only calls it when ?shot= is present).
import { ARENA, KINDS } from './enemies.js';
import { createWorld, startGame } from './world.js';
import { render } from './render.js';
import { updateWorld } from './world.js';
import { makeRng } from './rng.js';
import { makeAudio } from './audio.js';

const IDLE_INPUT = {
  up: false, down: false, left: false, right: false, fire: false,
  mouseX: 640, mouseY: 360, mouseActive: false, mouseDown: false,
};

function scriptedInput(tick) {
  // Fly a slow circle and keep firing, so the staged frame looks alive.
  const a = tick * 0.045;
  return {
    ...IDLE_INPUT,
    fire: tick % 3 !== 0,
    mouseX: 640 + Math.cos(a) * 200,
    mouseY: 388 + Math.sin(a) * 140,
    mouseActive: true,
  };
}

function scatterEnemies(world, rng, spec) {
  // spec: array of [kind, x, y] — exact positions for a readable frame.
  for (const [kind, x, y] of spec) {
    const def = KINDS[kind];
    world.enemies.push({
      kind, x, y, vx: 0, vy: 0, r: def.r, hp: def.hp, maxHp: def.hp,
      speed: def.speed, score: def.score, orbs: def.orbs,
      seed: rng() * 10, orbitDir: 1, orbitR: 180, flash: 0,
    });
  }
}

function scatterOrbs(world, rng, positions) {
  for (const [x, y] of positions) {
    world.orbs.push({ x, y, vx: 0, vy: 0, seed: rng() * 10, life: 14 });
  }
}

function stepWorld(world, ticks) {
  for (let i = 0; i < ticks; i++) {
    updateWorld(world, 1 / 60, scriptedInput(i));
    if (world.mode !== 'playing') break;
  }
  world.shake = 0;
}

function stageCover(world, rng) {
  startGame(world);
  world.spawnQueue = [];
  world.wave = 4;
  world.player.invulnerable = 999;
  scatterEnemies(world, rng, [
    ['mite', 180, 180], ['mite', 320, 150], ['mite', 980, 170],
    ['mite', 1120, 300], ['mite', 220, 520], ['mite', 1080, 540],
    ['mite', 520, 130], ['mite', 760, 140],
    ['spinner', 880, 240], ['spinner', 300, 420], ['spinner', 1000, 460],
    ['bulwark', 1120, 130],
  ]);
  scatterOrbs(world, rng, [[420, 240], [700, 210], [900, 330], [380, 480], [760, 520], [560, 560]]);
  stepWorld(world, 150);
  // Final display values, set after stepping so the frame reads clearly.
  // The wave banner is left almost faded so it never hides the drone.
  world.score = 12450;
  world.best = 12450;
  world.lives = 3;
  world.carry = 6;
  world.banked = 38;
  world.wave = 4;
  world.message = 'WAVE 4';
  world.messageTimer = 0.25;
}

function stageSurge(world, rng) {
  startGame(world);
  world.spawnQueue = [];
  world.wave = 8;
  world.player.invulnerable = 999;
  // Surge ring around the coil.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    world.enemies.push({
      kind: 'mite',
      x: ARENA.coilX + Math.cos(a) * 250,
      y: ARENA.coilY + Math.sin(a) * 250,
      vx: 0, vy: 0, r: KINDS.mite.r, hp: 1, maxHp: 1,
      speed: KINDS.mite.speed * 1.4, score: 50, orbs: 1,
      seed: rng() * 10, orbitDir: 1, orbitR: 0, flash: 0,
    });
  }
  scatterEnemies(world, rng, [
    ['bulwark', 640, 150], ['bulwark', 150, 380],
    ['spinner', 1050, 200], ['spinner', 180, 600], ['spinner', 900, 600],
    ['mite', 500, 200], ['mite', 780, 180], ['mite', 420, 560],
  ]);
  scatterOrbs(world, rng, [[520, 300], [760, 300], [640, 480], [300, 300], [980, 420]]);
  stepWorld(world, 110);
  world.score = 48200;
  world.best = 48200;
  world.lives = 2;
  world.carry = 9;
  world.banked = 96;
  world.wave = 8;
  world.message = 'WAVE 8 — SURGE RING!';
  world.messageTimer = 0.25;
}

function stageGameOver(world) {
  startGame(world);
  world.mode = 'gameover';
  world.score = 31240;
  world.best = 31240;
  world.lives = 0;
  world.wave = 6;
  world.banked = 57;
  world.kills = 143;
  world.carry = 0;
  world.time = 4.2;
  world.player = null;
  // A few fading explosion embers for drama.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    world.particles.push({
      kind: 'dot',
      x: 640 + Math.cos(a) * (40 + i * 6),
      y: 388 + Math.sin(a) * (40 + i * 6),
      vx: 0, vy: 0, size: 3, color: i % 2 ? '#ff2fd6' : '#ffd21f',
      life: 0.8, maxLife: 0.9,
    });
  }
}

function stageTitle(world) {
  world.mode = 'title';
  world.time = 3.4;
  world.score = 0;
  world.lives = 3;
  world.wave = 1;
}

// Stage one scene and render it once. Returns the scene name, or null when
// the query asks for no scene.
export function stageShot(ctx, query) {
  const scene = query.get('shot');
  if (!scene) return null;
  const seed = Number(query.get('seed') || '20261201');
  const rng = makeRng(seed);
  const audio = makeAudio();
  const world = createWorld(rng, audio);
  world.paused = false;
  if (scene === 'cover') stageCover(world, rng);
  else if (scene === 'surge') stageSurge(world, rng);
  else if (scene === 'over') stageGameOver(world);
  else if (scene === 'title') stageTitle(world);
  else return null;
  render(ctx, world);
  return scene;
}
