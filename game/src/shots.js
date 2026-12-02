// Deterministic screenshot staging for ?shot=<scene>&seed=<n>.
// A staged scene builds a fixed world, steps it a fixed number of ticks
// with a scripted input, then renders once and freezes — so the screenshot
// is a real render of the game's own code, reproducible from the seed.
// Normal play never loads this path (main.js only calls it when ?shot=
// is present).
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
  // Drift in a slow circle and keep firing, so the staged frame looks alive.
  const a = tick * 0.04;
  return {
    ...IDLE_INPUT,
    fire: tick % 3 !== 0,
    mouseX: 640 + Math.cos(a) * 220,
    mouseY: 388 + Math.sin(a) * 150,
    mouseActive: true,
  };
}

function scatterShades(world, rng, spec) {
  // spec: array of [kind, x, y] — exact positions for a readable frame.
  for (const [kind, x, y] of spec) {
    const def = KINDS[kind];
    world.shades.push({
      kind, x, y, vx: 0, vy: 0, r: def.r, hp: def.hp, maxHp: def.hp,
      speed: def.speed, score: def.score, embers: def.embers,
      seed: rng() * 10, holdRange: kind === 'spitter' ? 280 : 0,
      spitTimer: 1.5, flash: 0, wobble: rng() * Math.PI * 2,
    });
  }
}

function scatterEmbers(world, rng, positions) {
  for (const [x, y] of positions) {
    world.emberDrops.push({ x, y, vx: 0, vy: 0, seed: rng() * 10, life: 14 });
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
  world.tide = false;
  world.player.invulnerable = 999;
  // A busy mid-fight frame: shades packed inside the light to shoot, eyes
  // watching from the dark beyond it, embers scattered to chase.
  scatterShades(world, rng, [
    ['wisp', 560, 330], ['wisp', 720, 310], ['wisp', 540, 460], ['wisp', 760, 470],
    ['wisp', 640, 280], ['wisp', 820, 400], ['wisp', 470, 380],
    ['shade', 700, 260], ['shade', 580, 430], ['shade', 860, 300],
    ['spitter', 900, 380], ['splitter', 480, 330],
    ['brute', 980, 260], ['brute', 420, 520],
    ['wisp', 180, 180], ['wisp', 1120, 560], ['shade', 150, 560], ['shade', 1130, 150],
  ]);
  scatterEmbers(world, rng, [[420, 240], [700, 210], [900, 330], [380, 480], [760, 520], [560, 560]]);
  stepWorld(world, 140);
  // Final display values, set after stepping so the frame reads clearly.
  world.score = 18450;
  world.best = 18450;
  world.lives = 3;
  world.fuel = 85;
  world.embers = 23;
  world.combo = 4;
  world.comboTimer = 2.0;
  world.wave = 4;
  world.tide = false;
  world.message = 'WAVE 4';
  world.messageTimer = 0.3;
}

function stageTide(world, rng) {
  startGame(world);
  world.spawnQueue = [];
  world.wave = 5;
  world.tide = true;
  world.player.invulnerable = 999;
  // A DARK TIDE ring: wisps closing in from every side, eyes everywhere.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    world.shades.push({
      kind: 'wisp',
      x: ARENA.w / 2 + Math.cos(a) * 290,
      y: 388 + Math.sin(a) * 290,
      vx: 0, vy: 0, r: KINDS.wisp.r, hp: 1, maxHp: 1,
      speed: KINDS.wisp.speed * 1.3, score: 50, embers: 1,
      seed: rng() * 10, holdRange: 0, spitTimer: 0, flash: 0,
      wobble: rng() * Math.PI * 2,
    });
  }
  scatterShades(world, rng, [
    ['brute', 640, 150], ['brute', 150, 380],
    ['spitter', 1050, 200], ['spitter', 180, 600],
    ['shade', 500, 200], ['shade', 780, 180], ['shade', 420, 560],
  ]);
  scatterEmbers(world, rng, [[520, 300], [760, 300], [640, 480], [300, 300], [980, 420]]);
  stepWorld(world, 100);
  world.score = 52100;
  world.best = 52100;
  world.lives = 2;
  world.fuel = 58;
  world.embers = 57;
  world.combo = 6;
  world.comboTimer = 2.0;
  world.wave = 5;
  world.tide = true;
  world.message = 'WAVE 5 — DARK TIDE!';
  world.messageTimer = 0.3;
}

function stageGameOver(world) {
  startGame(world);
  world.mode = 'gameover';
  world.message = 'A SHADE TOOK YOU';
  world.score = 42830;
  world.best = 42830;
  world.lives = 0;
  world.wave = 7;
  world.kills = 167;
  world.embers = 89;
  world.fuel = 0;
  world.time = 4.2;
  world.player = null;
  // A few fading embers where the lantern died.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    world.particles.push({
      kind: 'dot',
      x: 640 + Math.cos(a) * (40 + i * 6),
      y: 388 + Math.sin(a) * (40 + i * 6),
      vx: 0, vy: 0, size: 3, color: i % 2 ? '#ffb347' : '#ffd21f',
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
  world.fuel = 100;
}

// Stage one scene and render it once. Returns the scene name, or null when
// the query asks for no scene.
export function stageShot(ctx, query) {
  const scene = query.get('shot');
  if (!scene) return null;
  const seed = Number(query.get('seed') || '20261202');
  const rng = makeRng(seed);
  const audio = makeAudio();
  const world = createWorld(rng, audio);
  world.paused = false;
  if (scene === 'cover') stageCover(world, rng);
  else if (scene === 'tide') stageTide(world, rng);
  else if (scene === 'over') stageGameOver(world);
  else if (scene === 'title') stageTitle(world);
  else return null;
  render(ctx, world);
  return scene;
}
