// Tumbleworks — world state: the parts in play, the scenery, the goals and
// the score. The engine moves particles; this file decides what the game
// means: spawning, toppling, the star, the demolition targets, the score.
import { Engine } from './physics.js';
import {
  giveVelocity, makeBall, makeBomb, makeCar, makeCrate, makePlank,
  makeRope, makeStaticEdge, makeWheel, removePart,
} from './parts.js';
import { PHYSICS } from './config.js';
import { makeRng, range } from './random.js';

const STEP = 1 / 60;

export class World {
  constructor(width, height, seed) {
    this.width = width;
    this.height = height;
    this.groundY = height - 56;
    this.engine = new Engine(width, height);
    this.rng = makeRng(seed ?? 7);
    this.parts = [];
    this.fx = [];
    this.score = 0;
    this.challenge = 'tower';
    this.starReached = false;
    this.targetsDown = 0;
    this.targetsTotal = 0;
    this.bestHeight = 0;
    this.bombsUsed = 0;
    this.paused = false;
    this.gravityName = 'Earth';
    this.events = [];
    this.star = { x: width - 130, y: 170, r: 42 };
    this.time = 0;
    this.buildScenery();
    this.buildDefaultScene();
  }

  buildScenery() {
    const e = this.engine;
    const w = this.width;
    const g = this.groundY;
    const ground = makeStaticEdge(e, -40, g, w + 40, g, 0.4, 0.1);
    ground.oneSided = true;
    ground.nx = 0;
    ground.ny = -1;
    const wallL = makeStaticEdge(e, -40, -40, -40, g, 0.2, 0.2);
    wallL.oneSided = true;
    wallL.nx = 1;
    wallL.ny = 0;
    const wallR = makeStaticEdge(e, w + 40, -40, w + 40, g, 0.2, 0.2);
    wallR.oneSided = true;
    wallR.nx = -1;
    wallR.ny = 0;
    // The ramp on the right.
    this.ramp = makeStaticEdge(e, w - 430, g, w - 230, g - 150, 0.25, 0.1);
    // The high perch holding the demolition targets.
    this.perch = makeStaticEdge(e, w - 260, g - 218, w - 20, g - 218, 0.3, 0.1);
    makeStaticEdge(e, w - 260, g - 218, w - 260, g, 0.3, 0.1);
    // The crane beam the wrecking ball hangs from.
    this.beam = makeStaticEdge(e, 300, 64, 660, 64, 0.2, 0.1);
  }

  buildDefaultScene() {
    const g = this.groundY;
    // Starter tower of crates on the left.
    this.spawn('crate', 200, g - 27);
    this.spawn('crate', 272, g - 27);
    this.spawn('crate', 236, g - 84);
    // The wrecking ball: a long rope from the crane beam, swung out and let go.
    const rope = makeRope(this.engine, 480, 64, 330, 540, 12, true);
    rope.kind = 'wrecker';
    const ball = makeBall(this.engine, 330, 540, 30, 'metal');
    ball.kind = 'wreckerball';
    const link = { a: rope.particles[rope.particles.length - 1], b: ball.particles[0], rest: 34, stiffness: 1 };
    this.engine.addConstraint(link);
    rope.constraints.push(link);
    rope.tail = ball;
    this.parts.push(rope, ball);
    giveVelocity(ball, -260, 0, STEP);
    this.wrecker = { rope, ball };
    // A few loose balls to play with.
    this.spawn('ball', 520, g - 60, 16, 'rubber');
    this.spawn('ball', 760, g - 90, 22, 'metal');
    // Demolition targets on the perch.
    for (let i = 0; i < 3; i += 1) {
      const t = this.spawn('crate', this.width - 230 + i * 62, g - 245, 52, true);
      t.target = true;
    }
    this.targetsTotal = 3;
    // A cart parked by the ramp, ready to roll.
    this.spawn('car', this.width - 330, g - 60);
  }

  spawn(kind, x, y, a, b) {
    const e = this.engine;
    let part = null;
    if (kind === 'ball') part = makeBall(e, x, y, a ?? 18, b ?? 'rubber');
    else if (kind === 'crate') part = makeCrate(e, x, y, a ?? 54, b ?? false);
    else if (kind === 'plank') part = makePlank(e, x, y, a ?? x + 140, b ?? y);
    else if (kind === 'rope') part = makeRope(e, x, y, a ?? x, b ?? y + 120, 8, false);
    else if (kind === 'car') part = makeCar(e, x, y);
    else if (kind === 'bomb') part = makeBomb(e, x, y);
    else if (kind === 'wheel') part = makeWheel(e, x, y, a ?? 22);
    if (!part) return null;
    this.parts.push(part);
    this.events.push({ type: 'spawn', x, y });
    return part;
  }

  remove(part) {
    const i = this.parts.indexOf(part);
    if (i !== -1) this.parts.splice(i, 1);
    removePart(this.engine, part);
  }

  removeAt(x, y) {
    let best = null;
    let bestD = 60;
    for (const part of this.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = part;
        }
      }
    }
    if (best) {
      if (best.kind === 'car') {
        // Removing a cart removes its wheels too (they share its particles).
      }
      this.remove(best);
      this.events.push({ type: 'erase', x, y });
    }
    return best;
  }

  detonate(bomb) {
    const p = bomb.particles[0];
    this.engine.applyExplosion(p.x, p.y, PHYSICS.bombRadius, PHYSICS.bombPower);
    this.bombsUsed += 1;
    this.fx.push({ kind: 'flash', x: p.x, y: p.y, r: 10, life: 1 });
    for (let i = 0; i < 26; i += 1) {
      const ang = this.rng() * Math.PI * 2;
      const sp = range(this.rng, 60, 420);
      this.fx.push({
        kind: 'spark', x: p.x, y: p.y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 120,
        life: range(this.rng, 0.4, 0.9), max: 0.9,
        size: range(this.rng, 2, 5),
      });
    }
    this.events.push({ type: 'boom', x: p.x, y: p.y });
    this.remove(bomb);
    this.shake = 14;
  }

  partAt(x, y) {
    let best = null;
    let bestD = 70;
    for (const part of this.parts) {
      if (part.kind === 'rope') continue;
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y) - p.r;
        if (d < bestD) {
          bestD = d;
          best = part;
        }
      }
    }
    return best;
  }

  clearDynamic() {
    for (const part of [...this.parts]) {
      this.remove(part);
    }
    this.fx.length = 0;
    this.score = 0;
    this.bestHeight = 0;
    this.targetsDown = 0;
    this.starReached = false;
  }

  reset() {
    this.clearDynamic();
    this.buildDefaultScene();
  }

  step(dt) {
    if (this.paused) return;
    this.time += dt;
    this.engine.step(dt);
    // Wheel spin follows rolling speed.
    for (const part of this.parts) {
      if (part.kind === 'wheel' || part.kind === 'car') {
        const wheels = part.kind === 'car' ? [part.wheelL, part.wheelR] : [part];
        for (const w of wheels) {
          const p = w.particles[0];
          const vx = (p.x - p.px) * 60;
          w.angle = (w.angle ?? 0) + (vx / w.radius) * dt;
        }
      }
    }
    // Impact dust and sound events.
    for (const hit of this.engine.impacts) {
      if (this.fx.length < 120) {
        this.fx.push({ kind: 'dust', x: hit.x, y: hit.y, vx: 0, vy: -20, life: 0.5, max: 0.5, size: 5 });
      }
    }
    if (this.engine.impacts.length > 0) {
      this.events.push({ type: 'thud', strength: Math.max(...this.engine.impacts.map((h) => h.strength)) });
    }
    // FX particles age.
    for (const f of this.fx) {
      f.life -= dt;
      if (f.kind === 'spark' || f.kind === 'dust') {
        f.x += (f.vx ?? 0) * dt;
        f.y += (f.vy ?? 0) * dt;
        f.vy = (f.vy ?? 0) + 500 * dt;
      }
      if (f.kind === 'flash') f.r += 900 * dt;
    }
    this.fx = this.fx.filter((f) => f.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 40);
    this.checkGoals();
  }

  checkGoals() {
    // Highest point any player part has reached above the ground.
    let top = this.groundY;
    for (const part of this.parts) {
      if (part.kind === 'wrecker' || part.kind === 'wreckerball' || part.kind === 'rope') continue;
      for (const p of part.particles) top = Math.min(top, p.y);
    }
    this.bestHeight = Math.max(this.bestHeight, Math.round(this.groundY - top));
    // Tower challenge: touch the star.
    if (this.challenge !== 'demolition' && !this.starReached) {
      for (const part of this.parts) {
        for (const p of part.particles) {
          if (Math.hypot(p.x - this.star.x, p.y - this.star.y) < this.star.r + p.r) {
            this.starReached = true;
            this.score += 200;
            this.events.push({ type: 'star', x: this.star.x, y: this.star.y });
            for (let i = 0; i < 40; i += 1) {
              const ang = this.rng() * Math.PI * 2;
              const sp = range(this.rng, 80, 380);
              this.fx.push({
                kind: 'confetti', x: this.star.x, y: this.star.y,
                vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 160,
                life: range(this.rng, 0.8, 1.6), max: 1.6, size: range(this.rng, 3, 6),
                color: ['#ffc93c', '#e2543e', '#5da24a', '#7ec8f2'][i % 4],
              });
            }
            break;
          }
        }
        if (this.starReached) break;
      }
    }
    // Demolition: a target crate counts when it leaves its perch.
    for (const part of this.parts) {
      if (!part.target || part.toppled) continue;
      const cx = part.particles.reduce((s, p) => s + p.x, 0) / part.particles.length;
      const cy = part.particles.reduce((s, p) => s + p.y, 0) / part.particles.length;
      if (Math.abs(cx - part.homeX) > 130 || cy - part.homeY > 90) {
        part.toppled = true;
        this.targetsDown += 1;
        this.score += 50;
        this.events.push({ type: 'topple', x: cx, y: cy });
      }
    }
  }

  get status() {
    const targetText = `${this.targetsDown}/${this.targetsTotal} targets down`;
    if (this.challenge === 'tower') {
      return this.starReached ? 'STAR REACHED! +200' : `Reach the star — best height ${this.bestHeight}px`;
    }
    if (this.challenge === 'demolition') return targetText;
    return `Free play — ${this.parts.length} parts in the yard`;
  }
}
