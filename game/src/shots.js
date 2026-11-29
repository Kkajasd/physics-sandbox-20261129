// Tumbleworks — staged screenshot scenes behind ?shot=1..4. Each scene builds
// its setup from the same factories the player uses, then steps the real
// physics forward a fixed number of steps, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { giveVelocity } from './parts.js';

const STEP = 1 / 60;

function stepWorld(world, steps) {
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

// Shot 1 (cover): the wrecking ball smashes into the starter tower while
// crates and planks are mid-collapse, targets on their perch, star above.
function shotCollapse(world) {
  world.reset();
  giveVelocity(world.wrecker.ball, -480, -40, STEP);
  stepWorld(world, 56);
  return 'Tumbleworks — wrecking ball vs the tower';
}

// Shot 2: a cart flies off the ramp while balls roll across a plank bridge.
function shotFlight(world) {
  world.clearDynamic();
  const g = world.groundY;
  const w = world.width;
  // Bridge: two posts and one long plank decking between them.
  world.spawn('crate', 300, g - 27);
  world.spawn('crate', 580, g - 27);
  world.spawn('plank', 300, g - 62, 592, g - 62);
  world.spawn('ball', 330, g - 110, 16, 'rubber');
  world.spawn('ball', 470, g - 110, 16, 'metal');
  // The cart launches off the ramp with speed.
  const car = world.spawn('car', w - 330, g - 350);
  giveVelocity(car, 340, -300, STEP);
  stepWorld(world, 26);
  return 'Tumbleworks — cart mid-flight off the ramp';
}

// Shot 3: a tall player tower climbs toward the star, crates and planks
// stacked high, a ball balanced on top reaching for it.
function shotTower(world) {
  world.clearDynamic();
  const g = world.groundY;
  const cx = 880;
  // A stable pyramid, four rows high, with a ball balanced on its top.
  for (let r = 0; r < 4; r += 1) {
    const n = 4 - r;
    const y = g - 27 - r * 57;
    for (let i = 0; i < n; i += 1) {
      world.spawn('crate', cx + (i - (n - 1) / 2) * 66, y);
    }
  }
  world.spawn('ball', cx, g - 242, 16, 'rubber');
  world.spawn('crate', 300, g - 27);
  world.spawn('crate', 300, g - 84);
  world.spawn('crate', 354, g - 27);
  stepWorld(world, 90);
  return 'Tumbleworks — a tower reaching for the star';
}

// Shot 4: a bomb goes off in a pile of crates and balls — debris mid-air.
function shotBlast(world) {
  world.clearDynamic();
  const g = world.groundY;
  world.spawn('crate', 560, g - 27);
  world.spawn('crate', 618, g - 27);
  world.spawn('crate', 589, g - 84);
  world.spawn('crate', 672, g - 27);
  world.spawn('ball', 520, g - 40, 18, 'rubber');
  world.spawn('ball', 700, g - 40, 18, 'metal');
  world.spawn('plank', 500, g - 120, 680, g - 140);
  const bomb = world.spawn('bomb', 600, g - 60);
  stepWorld(world, 30);
  world.detonate(bomb);
  stepWorld(world, 16);
  return 'Tumbleworks — bomb blast, crates in the air';
}

const SHOTS = { 1: shotCollapse, 2: shotFlight, 3: shotTower, 4: shotBlast };

export function stageShot(name, world) {
  const fn = SHOTS[name] ?? SHOTS[1];
  return fn(world);
}
