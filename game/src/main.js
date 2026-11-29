// Tumbleworks — bootstrap and game loop. Serves the page, wires the toolbar
// and HUD, runs the world on a fixed timestep, and stages a deterministic
// screenshot scene when the page is opened with ?shot=1..4 (the frame is then
// rendered once and the loop stays paused, so a headless screenshot catches
// exactly the staged moment).
import { World } from './world.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';
import { CHALLENGES, PHYSICS, TOOLS } from './config.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(320, Math.floor(rect.width));
  canvas.height = Math.max(240, Math.floor(rect.height));
}

fitCanvas();
const world = new World(canvas.width, canvas.height, seed);
const sfx = new Sfx();

const ui = {
  score: document.getElementById('score'),
  parts: document.getElementById('parts'),
  status: document.getElementById('status'),
  hint: document.getElementById('hint'),
  banner: document.getElementById('banner'),
  pauseBtn: document.getElementById('pause'),
  gravityBtn: document.getElementById('gravity'),
  soundBtn: document.getElementById('sound'),
  clearBtn: document.getElementById('clear'),
  challenge: document.getElementById('challenge'),
  togglePause() {
    world.paused = !world.paused;
    ui.pauseBtn.textContent = world.paused ? 'Resume' : 'Pause';
  },
  toggleGravity() {
    if (world.engine.gravity === PHYSICS.gravityEarth) {
      world.engine.gravity = PHYSICS.gravityMoon;
      world.gravityName = 'Moon';
      ui.gravityBtn.textContent = 'Gravity: Moon';
    } else {
      world.engine.gravity = PHYSICS.gravityEarth;
      world.gravityName = 'Earth';
      ui.gravityBtn.textContent = 'Gravity: Earth';
    }
  },
};

const input = attachInput(canvas, world, ui);

ui.pauseBtn.addEventListener('click', () => ui.togglePause());
ui.gravityBtn.addEventListener('click', () => ui.toggleGravity());
ui.soundBtn.addEventListener('click', () => {
  sfx.enabled = !sfx.enabled;
  ui.soundBtn.textContent = sfx.enabled ? 'Sound: On' : 'Sound: Off';
});
ui.clearBtn.addEventListener('click', () => world.reset());
ui.challenge.addEventListener('change', () => {
  world.challenge = ui.challenge.value;
  const c = CHALLENGES.find((x) => x.id === world.challenge);
  if (c) ui.hint.textContent = c.goal;
});
window.addEventListener('pointerdown', () => sfx.ensure(), { once: true });

let bannerTimer = 0;
function showBanner(text) {
  ui.banner.textContent = text;
  ui.banner.classList.add('show');
  bannerTimer = 2.6;
}

function drainEvents() {
  for (const ev of world.events) {
    if (ev.type === 'thud') sfx.thud(ev.strength);
    else if (ev.type === 'spawn') sfx.pop();
    else if (ev.type === 'boom') sfx.boom();
    else if (ev.type === 'star') {
      sfx.chime();
      showBanner('STAR REACHED! +200');
    } else if (ev.type === 'topple') {
      showBanner(`Target down! +50 — ${world.targetsDown}/${world.targetsTotal}`);
    }
  }
  world.events.length = 0;
}

function updateHud() {
  ui.score.textContent = `Score ${world.score}`;
  ui.parts.textContent = `${world.parts.length} parts`;
  ui.status.textContent = world.status;
}

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    world.step(STEP);
    acc -= STEP;
  }
  drainEvents();
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) ui.banner.classList.remove('show');
  }
  draw(ctx, world, { ghost: input.ghost, grabbed: input.grabbed, mouse: input.mouse });
  updateHud();
  requestAnimationFrame(frame);
}

if (shot) {
  document.title = stageShot(shot, world);
  draw(ctx, world, { ghost: null, grabbed: null, mouse: null });
  updateHud();
  document.body.classList.add('shot');
} else {
  updateHud();
  requestAnimationFrame(frame);
}
