// Tumbleworks — Verlet physics engine. Particles carry position and previous
// position (velocity is implicit), distance constraints hold shapes together,
// and segments are solid edges (ground, ramps, planks, crate sides). No
// library: plain canvas 2D, deterministic for a fixed step count.
import { PHYSICS } from './config.js';

export function makeParticle(x, y, radius, invMass) {
  return {
    x, y, px: x, py: y,
    r: radius,
    invMass,
    fixed: invMass === 0,
    // tag the part this particle belongs to, for rendering and scoring.
    part: null,
  };
}

// Give a particle an instant velocity (px/s) by offsetting its old position.
export function setVelocity(p, vx, vy, dt) {
  p.px = p.x - vx * dt;
  p.py = p.y - vy * dt;
}

export function makeConstraint(a, b, stiffness) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), stiffness: stiffness ?? 1 };
}

// A segment is a solid edge between two particles. Static scenery uses
// fixed (invMass 0) particles as its endpoints, so one code path collides
// everything: dynamic edges push, static edges never move.
export function makeSegment(pa, pb, friction, bounce) {
  return { pa, pb, friction: friction ?? 0.25, bounce: bounce ?? 0.15 };
}

// Whether segments (a,b) and (c,d) properly cross (used for swept collision).
function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const o1 = orient(ax, ay, bx, by, cx, cy);
  const o2 = orient(ax, ay, bx, by, dx, dy);
  const o3 = orient(cx, cy, dx, dy, ax, ay);
  const o4 = orient(cx, cy, dx, dy, bx, by);
  return o1 !== o2 && o3 !== o4;
}

function orient(ax, ay, bx, by, cx, cy) {
  const v = (by - ay) * (cx - bx) - (bx - ax) * (cy - by);
  return v > 0 ? 1 : v < 0 ? -1 : 0;
}

export class Engine {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.gravity = PHYSICS.gravityEarth;
    this.particles = [];
    this.constraints = [];
    this.segments = [];
    this.impacts = [];
    this.grabbed = null;
    this.grabX = 0;
    this.grabY = 0;
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addSegment(s) {
    this.segments.push(s);
    return s;
  }

  removeParticle(p) {
    const i = this.particles.indexOf(p);
    if (i !== -1) this.particles.splice(i, 1);
  }

  removeConstraint(c) {
    const i = this.constraints.indexOf(c);
    if (i !== -1) this.constraints.splice(i, 1);
  }

  removeSegment(s) {
    const i = this.segments.indexOf(s);
    if (i !== -1) this.segments.splice(i, 1);
  }

  nearestParticle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.particles) {
      if (p.fixed || p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < bestD + p.r && d - p.r < bestD) {
        best = p;
        bestD = d - p.r;
      }
    }
    return best;
  }

  applyExplosion(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.fixed) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d < 1) continue;
      const fall = 1 - d / radius;
      const nx = dx / d;
      const ny = dy / d - 0.35;
      const kick = power * fall * (1 / 60);
      p.px -= nx * kick;
      p.py -= ny * kick;
    }
  }

  step(dt) {
    this.impacts.length = 0;
    const sub = PHYSICS.substeps;
    const h = dt / sub;
    for (let s = 0; s < sub; s += 1) {
      this.integrate(h);
      for (let i = 0; i < PHYSICS.iterations; i += 1) {
        this.satisfyConstraints();
        this.collide(h);
      }
    }
  }

  integrate(h) {
    const g = this.gravity * h * h;
    const maxStep = 12;
    for (const p of this.particles) {
      if (p.fixed) continue;
      let vx = (p.x - p.px) * PHYSICS.airDrag;
      let vy = (p.y - p.py) * PHYSICS.airDrag;
      const speed = Math.hypot(vx, vy);
      if (speed > maxStep) {
        vx = (vx / speed) * maxStep;
        vy = (vy / speed) * maxStep;
      }
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
    if (this.grabbed) {
      const p = this.grabbed;
      p.x += (this.grabX - p.x) * 0.35;
      p.y += (this.grabY - p.y) * 0.35;
      p.px = p.x;
      p.py = p.y;
    }
  }

  satisfyConstraints() {
    for (const c of this.constraints) {
      const { a, b } = c;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.0001) continue;
      const diff = ((d - c.rest) / d) * c.stiffness;
      const wa = a.invMass / (a.invMass + b.invMass);
      const wb = b.invMass / (a.invMass + b.invMass);
      // Move the previous position along with the position, so the
      // correction repositions the particle without becoming velocity:
      // otherwise every solver pass pumps energy into the system.
      a.x += dx * diff * wa;
      a.px += dx * diff * wa;
      a.y += dy * diff * wa;
      a.py += dy * diff * wa;
      b.x -= dx * diff * wb;
      b.px -= dx * diff * wb;
      b.y -= dy * diff * wb;
      b.py -= dy * diff * wb;
    }
  }

  collide(h) {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i += 1) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j += 1) {
        const b = ps[j];
        if (a.fixed && b.fixed) continue;
        if (a.group && a.group === b.group) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = min - d;
        const wa = a.invMass / (a.invMass + b.invMass);
        const wb = b.invMass / (a.invMass + b.invMass);
        // Move both the position and the previous position by the same
        // correction, so the push-out never becomes velocity.
        a.x -= nx * overlap * wa;
        a.px -= nx * overlap * wa;
        a.y -= ny * overlap * wa;
        a.py -= ny * overlap * wa;
        b.x += nx * overlap * wb;
        b.px += nx * overlap * wb;
        b.y += ny * overlap * wb;
        b.py += ny * overlap * wb;
      }
      // Keep every particle inside the canvas as a last resort, moving the
      // previous position along so the clamp adds no velocity.
      if (a.x < a.r) { a.px += a.r - a.x; a.x = a.r; }
      if (a.x > this.width - a.r) { a.px -= a.x - (this.width - a.r); a.x = this.width - a.r; }
      if (a.y < a.r) { a.py += a.r - a.y; a.y = a.r; }
      if (a.y > this.height - a.r) { a.py -= a.y - (this.height - a.r); a.y = this.height - a.r; }
    }
    for (const s of this.segments) {
      this.collideSegment(s, h);
    }
  }

  collideSegment(s, h) {
    const ax = s.pa.x;
    const ay = s.pa.y;
    const bx = s.pb.x;
    const by = s.pb.y;
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const len = Math.sqrt(len2);
    for (const p of this.particles) {
      if (p.fixed) continue;
      if (p.group && s.group && p.group === s.group) continue;
      if (p.part && p.part.segments && p.part.segments.includes(s)) continue;
      // One-sided edges (ground, walls): the playable side is unambiguous,
      // so push the particle back to r on that side however deep it went.
      // This is the backstop against a particle being dragged across an edge
      // by the constraint solver a little at a time, which the swept check
      // (which watches one substep's path) cannot see.
      if (s.oneSided) {
        let t = len2 === 0 ? 0 : ((p.x - ax) * ex + (p.y - ay) * ey) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + ex * t;
        const cy = ay + ey * t;
        const d = (p.x - cx) * s.nx + (p.y - cy) * s.ny;
        if (d < p.r) {
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          const push = p.r - d;
          p.px += s.nx * push;
          p.py += s.ny * push;
          p.x += s.nx * push;
          p.y += s.ny * push;
          const vn = vx * s.nx + vy * s.ny;
          const tx = -s.ny;
          const ty = s.nx;
          const vt = vx * tx + vy * ty;
          const vn2 = vn < 0 ? -vn * s.bounce : vn;
          const vt2 = vt * (1 - s.friction);
          p.px = p.x - (s.nx * vn2 + tx * vt2);
          p.py = p.y - (s.ny * vn2 + ty * vt2);
          const speed = Math.hypot(vx, vy);
          if (speed > 260) this.impacts.push({ x: p.x, y: p.y, strength: speed });
        }
        continue;
      }
      // Swept check: a fast particle can jump clean over an edge in one
      // substep and tunnel through it. If its path since the last position
      // crosses the edge, rewind it to the side it came from and bounce the
      // part of its velocity that was heading into the edge.
      if (len > 0 && segmentsCross(p.px, p.py, p.x, p.y, ax, ay, bx, by)) {
        let nx = -ey / len;
        let ny = ex / len;
        if ((p.px - ax) * nx + (p.py - ay) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        const ox = p.x;
        const oy = p.y;
        const vx = ox - p.px;
        const vy = oy - p.py;
        p.x = p.px;
        p.y = p.py;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          const rx = vx - (1 + s.bounce) * vn * nx;
          const ry = vy - (1 + s.bounce) * vn * ny;
          p.px = p.x - rx;
          p.py = p.y - ry;
        }
      }
      let t = len2 === 0 ? 0 : ((p.x - ax) * ex + (p.y - ay) * ey) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + ex * t;
      const cy = ay + ey * t;
      let dx = p.x - cx;
      let dy = p.y - cy;
      let d = Math.hypot(dx, dy);
      if (d >= p.r || d < 0.0001) continue;
      const nx = dx / d;
      const ny = dy / d;
      // Velocity before the push-out: the correction itself must not become
      // velocity, so bounce and friction apply to the pre-push velocity.
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      p.px += cx + nx * p.r - p.x;
      p.py += cy + ny * p.r - p.y;
      p.x = cx + nx * p.r;
      p.y = cy + ny * p.r;
      // Split velocity into normal and tangential parts, bounce the normal
      // a little and drag the tangential part (friction).
      const vn = vx * nx + vy * ny;
      const tx = -ny;
      const ty = nx;
      const vt = vx * tx + vy * ty;
      const vn2 = vn < 0 ? -vn * s.bounce : vn;
      const vt2 = vt * (1 - s.friction);
      const nvx = nx * vn2 + tx * vt2;
      const nvy = ny * vn2 + ty * vt2;
      p.px = p.x - nvx;
      p.py = p.y - nvy;
      const speed = Math.hypot(vx, vy);
      if (speed > 260) this.impacts.push({ x: p.x, y: p.y, strength: speed });
    }
  }
}
