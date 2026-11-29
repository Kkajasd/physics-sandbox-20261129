// Tumbleworks — part factories. Each factory builds one playable part out of
// engine particles, constraints and solid segments, registers it, and returns
// a part record the renderer and the world logic share. Parts are the nouns
// of the sandbox: ball, crate, plank, rope, wheel, car, bomb.
import { makeConstraint, makeParticle, makeSegment, setVelocity } from './physics.js';

let nextId = 1;

function basePart(engine, kind, particles, constraints, segments, data) {
  const part = {
    id: nextId++,
    kind,
    particles,
    constraints,
    segments,
    ...(data ?? {}),
  };
  for (const p of particles) p.part = part;
  part.segments = segments;
  return part;
}

function register(engine, part) {
  for (const p of part.particles) engine.addParticle(p);
  for (const c of part.constraints) engine.addConstraint(c);
  for (const s of part.segments) engine.addSegment(s);
  return part;
}

export function removePart(engine, part) {
  // Drop every constraint that touches one of this part's particles first:
  // a constraint left behind (such as the wrecking ball's link to its rope)
  // would keep moving a particle the engine no longer integrates, and its
  // frozen previous position corrupts the solver.
  const doomed = new Set(part.particles);
  for (const c of [...engine.constraints]) {
    if (doomed.has(c.a) || doomed.has(c.b)) engine.removeConstraint(c);
  }
  for (const s of part.segments) engine.removeSegment(s);
  for (const c of part.constraints) engine.removeConstraint(c);
  for (const p of part.particles) engine.removeParticle(p);
}

export function makeBall(engine, x, y, radius, material) {
  const r = radius ?? 18;
  const p = makeParticle(x, y, r, 1 / (r * r * 0.012));
  const part = basePart(engine, 'ball', [p], [], [], {
    radius: r,
    material: material ?? 'rubber',
  });
  return register(engine, part);
}

export function makeCrate(engine, x, y, size, target) {
  const s = (size ?? 54) / 2;
  const cornerR = 7;
  const mass = 1 / 26;
  const tl = makeParticle(x - s, y - s, cornerR, mass);
  const tr = makeParticle(x + s, y - s, cornerR, mass);
  const br = makeParticle(x + s, y + s, cornerR, mass);
  const bl = makeParticle(x - s, y + s, cornerR, mass);
  const corners = [tl, tr, br, bl];
  const constraints = [
    makeConstraint(tl, tr, 1), makeConstraint(tr, br, 1),
    makeConstraint(br, bl, 1), makeConstraint(bl, tl, 1),
    makeConstraint(tl, br, 1), makeConstraint(tr, bl, 1),
  ];
  const segments = [
    makeSegment(tl, tr, 0.3, 0.1), makeSegment(tr, br, 0.3, 0.1),
    makeSegment(br, bl, 0.3, 0.1), makeSegment(bl, tl, 0.3, 0.1),
  ];
  const part = basePart(engine, 'crate', corners, constraints, segments, {
    size: size ?? 54,
    target: !!target,
    homeX: x,
    homeY: y,
    toppled: false,
  });
  return register(engine, part);
}

export function makePlank(engine, x1, y1, x2, y2) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const a = makeParticle(x1, y1, 6, 1 / 22);
  const m = makeParticle(mx, my, 6, 1 / 22);
  const b = makeParticle(x2, y2, 6, 1 / 22);
  const constraints = [makeConstraint(a, m, 1), makeConstraint(m, b, 1), makeConstraint(a, b, 1)];
  const segments = [makeSegment(a, b, 0.35, 0.08)];
  const part = basePart(engine, 'plank', [a, m, b], constraints, segments, {
    thickness: 12,
  });
  return register(engine, part);
}

export function makeRope(engine, x1, y1, x2, y2, links, anchored) {
  const n = Math.max(2, links ?? 8);
  const particles = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const inv = i === 0 && anchored ? 0 : 1 / 6;
    particles.push(makeParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4, inv));
  }
  const constraints = [];
  for (let i = 0; i < n; i += 1) constraints.push(makeConstraint(particles[i], particles[i + 1], 1));
  const part = basePart(engine, 'rope', particles, constraints, [], {});
  return register(engine, part);
}

export function makeWheel(engine, x, y, radius) {
  const r = radius ?? 22;
  const p = makeParticle(x, y, r, 1 / (r * r * 0.01));
  const part = basePart(engine, 'wheel', [p], [], [], {
    radius: r,
    angle: 0,
    spin: 0,
  });
  return register(engine, part);
}

// A cart: a crate body riding on two wheels joined by axle constraints.
export function makeCar(engine, x, y) {
  const body = makeCrate(engine, x, y - 26, 64, false);
  body.kind = 'carbody';
  const wl = makeWheel(engine, x - 26, y + 8, 20);
  const wr = makeWheel(engine, x + 26, y + 8, 20);
  const axleL = makeConstraint(body.particles[3], wl.particles[0], 0.9);
  const axleR = makeConstraint(body.particles[2], wr.particles[0], 0.9);
  engine.addConstraint(axleL);
  engine.addConstraint(axleR);
  const part = basePart(engine, 'car', [...body.particles, ...wl.particles, ...wr.particles],
    [...body.constraints, axleL, axleR], [...body.segments],
    { body, wheelL: wl, wheelR: wr });
  for (const p of part.particles) p.part = part;
  wl.particles[0].part = wl;
  wr.particles[0].part = wr;
  // A cart's own wheels must never collide with its own body: they overlap
  // the body's edges by design (the axles), so the solver would eject them.
  part.group = `car${part.id}`;
  for (const p of part.particles) p.group = part.group;
  for (const s of part.segments) s.group = part.group;
  return part;
}

export function makeBomb(engine, x, y) {
  const p = makeParticle(x, y, 16, 1 / 14);
  const part = basePart(engine, 'bomb', [p], [], [], {
    radius: 16,
    fuse: 0,
  });
  return register(engine, part);
}

// Static scenery edge: two fixed particles joined by a solid segment.
export function makeStaticEdge(engine, x1, y1, x2, y2, friction, bounce) {
  const a = makeParticle(x1, y1, 0, 0);
  const b = makeParticle(x2, y2, 0, 0);
  engine.addParticle(a);
  engine.addParticle(b);
  const seg = makeSegment(a, b, friction ?? 0.3, bounce ?? 0.12);
  engine.addSegment(seg);
  return seg;
}

export function giveVelocity(part, vx, vy, dt) {
  // The engine integrates in substeps, so a velocity in px/s offsets the
  // previous position by v per substep, not per whole step.
  const h = dt / 3;
  for (const p of part.particles) setVelocity(p, vx, vy, h);
}
