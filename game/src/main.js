// Boot and the frame loop: resize the canvas, read the input, step the
// world, render it, and keep the screen-reader status line honest.
// ?shot=start|play|overtake|end renders one staged scene for screenshots.
import { CONFIG } from './config.js';
import { consumePresses, createInput } from './input.js';
import { createAudio } from './audio.js';
import { autopilot, buildShot } from './shots.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PAUSED, SCREEN_RACE, SCREEN_TITLE, createWorld, resetRace, statusText, stepWorld } from './world.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(CONFIG.seed);

let width = CONFIG.width;
let height = CONFIG.height;
let lastTime = performance.now();
let time = 0;
// Title-screen attract mode: the camera drifts down the start straight.
let demoZ = 600;
let lastStatus = '';

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();

function updateStatus() {
  const text = statusText(world);
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 1 / 20);
  lastTime = now;
  time += dt;

  // Mute toggles anywhere.
  if (input.pressedMute) audio.toggleMute();

  if (world.screen === SCREEN_TITLE) {
    // Attract mode: the road scrolls by behind the title.
    demoZ += 900 * dt;
    if (demoZ >= world.track.trackLength) demoZ -= world.track.trackLength;
    world.playerZ = demoZ;
    world.playerX = Math.sin(time * 0.2) * 0.15;
    if (input.pressedEnter || input.clicked) {
      audio.ensure();
      resetRace(world);
    }
  } else if (world.screen === SCREEN_PAUSED) {
    if (input.pressedPause || input.pressedEnter) world.screen = SCREEN_RACE;
  } else if (world.screen === SCREEN_FINISH) {
    if (input.pressedEnter || input.clicked) {
      audio.ensure();
      resetRace(world);
    }
  } else {
    if (input.pressedPause) {
      world.screen = SCREEN_PAUSED;
    } else {
      // ?drive=auto hands the wheel to the same autopilot that stages the
      // screenshots: a demo race that plays itself, and an end-to-end check
      // that the whole race loop works without a human at the keys.
      const driving = autoDrive ? autopilot(world) : input;
      stepWorld(world, driving, dt, audio);
      if (world.screen === SCREEN_RACE || world.screen === SCREEN_COUNTDOWN) {
        const ratio = world.speed / CONFIG.maxSpeed;
        audio.update(ratio, world.offRoad, world.drifting, true);
      }
      if (world.screen === SCREEN_FINISH) audio.finish();
    }
  }

  render(ctx, world, width, height, time);
  updateStatus();
  consumePresses(input);
  requestAnimationFrame(frame);
}

// Staged screenshot mode: build the scene, render one frame, say ready.
const params = new URLSearchParams(window.location.search);
const autoDrive = params.get('drive') === 'auto';
const shot = params.get('shot');
if (shot) {
  buildShot(world, shot);
  render(ctx, world, width, height, 1.2);
  updateStatus();
  window.__shotReady = true;
} else {
  window.__shotReady = true;
  requestAnimationFrame(frame);
}
