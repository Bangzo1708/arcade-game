// Boot and the main loop. Fits the 1280x720 arena to the window, wires
// input to the world, and runs a fixed-timestep update with requestAnimationFrame.
import { ARENA } from './enemies.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { createWorld, startGame, updateWaveClear, updateWorld } from './world.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const query = new URLSearchParams(window.location.search);

// Fixed seed: every run spawns the same waves, so replays match.
const rng = makeRng(20261201);
const audio = makeAudio();
const world = createWorld(rng, audio);
world.paused = false;

// Screenshot mode: stage one fixed scene, render once, never loop.
if (query.has('shot')) {
  const scene = stageShot(ctx, query);
  if (scene) {
    document.title = `VOLT HARVEST — ${scene}`;
  }
} else {
  const input = makeInput(canvas, {
    onConfirm() {
      audio.unlock();
      if (world.mode === 'title') startGame(world);
      else if (world.mode === 'gameover') startGame(world);
    },
    onRestart() {
      if (world.mode === 'gameover' || world.mode === 'playing' || world.mode === 'waveclear') {
        audio.unlock();
        startGame(world);
      }
    },
    onPause() {
      if (world.mode === 'playing' || world.mode === 'waveclear') {
        world.paused = !world.paused;
      }
    },
    onMute() {
      const muted = audio.toggleMute();
      if (!muted && world.mode === 'playing') audio.startMusic();
    },
  });

  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // tab was in the background: don't spiral
    if (world.paused) {
      render(ctx, world);
      return;
    }
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (world.mode === 'playing') updateWorld(world, STEP, input);
      else if (world.mode === 'waveclear') updateWaveClear(world, STEP);
      else {
        // Keep particles drifting on the title / game-over screens.
        updateWorld(world, STEP, input);
      }
    }
    render(ctx, world);
  }

  requestAnimationFrame(frame);
}

// Keep the canvas exactly the arena size; CSS scales it to the window.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / ARENA.w, window.innerHeight / ARENA.h);
  canvas.style.width = `${Math.floor(ARENA.w * scale)}px`;
  canvas.style.height = `${Math.floor(ARENA.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
