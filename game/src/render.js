// Tumbleworks — canvas renderer. One frame draws the whole scene: sky and
// hills, ground, static scenery, every part with a material look, ropes,
// the star, impact dust and explosion flashes. Nothing here simulates; it
// only reads the world.
import { PALETTE } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, x, y, r, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const ang = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawSky(ctx, w, h, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun with a soft halo.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(96, 84, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(96, 84, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((time * (6 + i * 3) + i * 430) % (w + 260)) - 130;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 46, cy + 7, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far and near hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h - 190 - Math.sin(x / 260) * 46 - Math.sin(x / 90) * 14);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h - 130 - Math.sin(x / 190 + 2) * 34);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

export function drawGround(ctx, world) {
  const { width: w, groundY: g, height: h } = world;
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, g, w, h - g);
  ctx.fillStyle = PALETTE.dirtDark;
  for (let x = 14; x < w; x += 46) {
    ctx.beginPath();
    ctx.ellipse(x, g + 30, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, g - 6, w, 12);
  ctx.fillStyle = PALETTE.grassLight;
  ctx.fillRect(0, g - 6, w, 4);
  // Ramp and perch get a wooden cap so they read as built structures.
  drawBeam(ctx, world.ramp);
  drawBeam(ctx, world.perch);
  drawBeam(ctx, world.beam);
}

function drawBeam(ctx, seg) {
  const ax = seg.pa.x;
  const ay = seg.pa.y;
  const bx = seg.pb.x;
  const by = seg.pb.y;
  ctx.save();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.woodLight;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ax, ay - 2);
  ctx.lineTo(bx, by - 2);
  ctx.stroke();
  ctx.restore();
}

function drawCrate(ctx, part) {
  const [tl, tr, br, bl] = part.particles;
  const cx = (tl.x + br.x) / 2;
  const cy = (tl.y + br.y) / 2;
  const ang = Math.atan2(tr.y - tl.y, tr.x - tl.x);
  const s = part.size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = part.target ? '#e8b25e' : PALETTE.wood;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 3;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s / 2);
  ctx.lineTo(s / 2, s / 2);
  ctx.moveTo(s / 2, -s / 2);
  ctx.lineTo(-s / 2, s / 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = PALETTE.woodLight;
  ctx.stroke();
  ctx.fillStyle = PALETTE.woodDark;
  for (const [nx, ny] of [[-s / 2 + 7, -s / 2 + 7], [s / 2 - 7, -s / 2 + 7], [-s / 2 + 7, s / 2 - 7], [s / 2 - 7, s / 2 - 7]]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (part.target) {
    ctx.fillStyle = PALETTE.target;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TARGET', 0, 0);
  }
  ctx.restore();
}

function drawPlank(ctx, part) {
  const [a, , b] = part.particles;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = PALETTE.wood;
  roundedRect(ctx, -len / 2, -6, len, 12, 5);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138,92,42,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 8, -2);
  ctx.lineTo(len / 2 - 8, -2);
  ctx.moveTo(-len / 2 + 8, 2);
  ctx.lineTo(len / 2 - 8, 2);
  ctx.stroke();
  ctx.restore();
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  const r = part.radius;
  const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  if (part.material === 'metal') {
    grad.addColorStop(0, '#e8eef4');
    grad.addColorStop(0.6, PALETTE.metal);
    grad.addColorStop(1, PALETTE.metalDark);
  } else {
    grad.addColorStop(0, '#ff8a70');
    grad.addColorStop(0.6, PALETTE.rubber);
    grad.addColorStop(1, '#a32e1d');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,60,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.35, p.y - r * 0.4, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawWheel(ctx, part) {
  const p = part.particles[0];
  const r = part.radius;
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5f6d7d';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = (part.angle ?? 0) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * r * 0.9, p.y + Math.sin(a) * r * 0.9);
    ctx.stroke();
  }
}

function drawRope(ctx, part) {
  ctx.save();
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  part.particles.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawBomb(ctx, part) {
  const p = part.particles[0];
  ctx.fillStyle = '#22262b';
  ctx.beginPath();
  ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + 8, p.y - 12);
  ctx.quadraticCurveTo(p.x + 20, p.y - 26, p.x + 14, p.y - 30);
  ctx.stroke();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.arc(p.x + 14, p.y - 30, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(p.x - 5, p.y - 6, 5, 3, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, star, time, reached) {
  const pulse = 1 + Math.sin(time * 3) * 0.06;
  ctx.save();
  ctx.translate(star.x, star.y);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = PALETTE.star;
  ctx.shadowBlur = reached ? 34 : 18;
  ctx.fillStyle = reached ? '#ffe98a' : PALETTE.star;
  starPath(ctx, 0, 0, star.r, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#b97f10';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff6c9';
  starPath(ctx, -6, -8, star.r * 0.4, 5);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#5a3d16';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(reached ? 'STAR!' : 'REACH THE STAR', star.x, star.y + star.r + 20);
  ctx.restore();
}

function drawFx(ctx, fx) {
  for (const f of fx) {
    const a = Math.max(0, f.life / (f.max ?? 1));
    if (f.kind === 'flash') {
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = '#ffb13c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (f.kind === 'dust') {
      ctx.save();
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = '#cbb28a';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = Math.min(1, a + 0.3);
      ctx.fillStyle = f.color ?? '#ff9a3c';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawShadow(ctx, part, groundY) {
  let cx = 0;
  let cy = 0;
  let n = 0;
  let top = Infinity;
  for (const p of part.particles) {
    cx += p.x;
    cy += p.y;
    n += 1;
    top = Math.min(top, p.y);
  }
  if (n === 0) return;
  cx /= n;
  cy /= n;
  const h = Math.max(0, groundY - cy);
  const w = part.kind === 'crate' ? part.size * 0.55 : part.radius ? part.radius : 30;
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, 0.22 - h / 2200);
  ctx.fillStyle = '#22303c';
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 4, w * (1 - h / 3000), 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPart(ctx, part) {
  if (part.kind === 'crate' || part.kind === 'carbody') drawCrate(ctx, part);
  else if (part.kind === 'plank') drawPlank(ctx, part);
  else if (part.kind === 'ball' || part.kind === 'wreckerball') drawBall(ctx, part);
  else if (part.kind === 'wheel') drawWheel(ctx, part);
  else if (part.kind === 'rope' || part.kind === 'wrecker') drawRope(ctx, part);
  else if (part.kind === 'bomb') drawBomb(ctx, part);
  else if (part.kind === 'car') {
    drawCrate(ctx, part.body);
    drawWheel(ctx, part.wheelL);
    drawWheel(ctx, part.wheelR);
  }
}

export function draw(ctx, world, view) {
  const { width: w, height: h } = world;
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, w, h, world.time);
  drawGround(ctx, world);
  for (const part of world.parts) {
    if (part.kind !== 'rope' && part.kind !== 'wrecker') drawShadow(ctx, part, world.groundY);
  }
  drawStar(ctx, world.star, world.time, world.starReached);
  for (const part of world.parts) drawPart(ctx, part);
  drawFx(ctx, world.fx);
  // Ghost preview of the part about to be placed.
  if (view.ghost) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = PALETTE.ink;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    if (view.ghost.kind === 'ball' || view.ghost.kind === 'bomb') {
      ctx.beginPath();
      ctx.arc(view.ghost.x, view.ghost.y, view.ghost.r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (view.ghost.kind === 'crate' || view.ghost.kind === 'car') {
      ctx.strokeRect(view.ghost.x - 27, view.ghost.y - 27, 54, 54);
    } else if (view.ghost.kind === 'plank' || view.ghost.kind === 'rope') {
      ctx.beginPath();
      ctx.moveTo(view.ghost.x1, view.ghost.y1);
      ctx.lineTo(view.ghost.x2, view.ghost.y2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Grab line from the cursor to the held particle.
  if (view.grabbed && view.mouse) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34,48,60,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(view.mouse.x, view.mouse.y);
    ctx.lineTo(view.grabbed.x, view.grabbed.y);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
