// Tumbleworks — mouse, touch and keyboard input. The toolbar buttons live in
// the DOM; the canvas takes pointer input. Dragging a part grabs its nearest
// particle, dragging with the plank/rope tool draws a line to place, and a
// click with any other tool spawns that part. A fast fling throws parts.
import { TOOLS } from './config.js';

export function attachInput(canvas, world, ui) {
  const state = {
    tool: 'ball',
    mouse: { x: 0, y: 0, down: false },
    dragStart: null,
    grabbed: null,
    ghost: null,
  };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function selectTool(id) {
    state.tool = id;
    state.dragStart = null;
    state.ghost = null;
    for (const btn of document.querySelectorAll('[data-tool]')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
    }
    const tool = TOOLS.find((t) => t.id === id);
    if (tool) ui.hint.textContent = tool.hint;
  }

  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.addEventListener('click', () => selectTool(btn.dataset.tool));
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const pos = canvasPos(event);
    state.mouse = { ...pos, down: true };
    if (state.tool === 'plank' || state.tool === 'rope') {
      state.dragStart = pos;
      return;
    }
    if (state.tool === 'erase') {
      world.removeAt(pos.x, pos.y);
      return;
    }
    if (state.tool === 'bomb') {
      const part = world.partAt(pos.x, pos.y);
      if (part && part.kind === 'bomb') world.detonate(part);
      else world.spawn('bomb', pos.x, pos.y);
      return;
    }
    // Any other tool: grab a part to throw it, or spawn when empty space.
    const near = world.engine.nearestParticle(pos.x, pos.y, 46);
    if (near) {
      state.grabbed = near;
      world.engine.grabbed = near;
      world.engine.grabX = pos.x;
      world.engine.grabY = pos.y;
      return;
    }
    spawnAt(state.tool, pos.x, pos.y);
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = canvasPos(event);
    const now = performance.now();
    state.lastMove = { x: pos.x, y: pos.y, t: now };
    state.mouse = { ...pos, down: state.mouse.down };
    if (state.grabbed) {
      world.engine.grabX = pos.x;
      world.engine.grabY = pos.y;
      return;
    }
    if (state.dragStart) {
      const s = state.dragStart;
      const len = Math.hypot(pos.x - s.x, pos.y - s.y);
      const clamped = Math.min(len, state.tool === 'rope' ? 320 : 260);
      const ang = Math.atan2(pos.y - s.y, pos.x - s.x);
      state.ghost = {
        kind: state.tool,
        x1: s.x, y1: s.y,
        x2: s.x + Math.cos(ang) * clamped,
        y2: s.y + Math.sin(ang) * clamped,
      };
      return;
    }
    state.ghost = ghostFor(state.tool, pos.x, pos.y);
  });

  canvas.addEventListener('pointerup', (event) => {
    const pos = canvasPos(event);
    state.mouse.down = false;
    if (state.grabbed) {
      // A fling: the release velocity comes from the last mouse movement.
      const p = state.grabbed;
      const lm = state.lastMove;
      if (lm) {
        const dt = Math.max(1, performance.now() - lm.t) / 1000;
        const vx = Math.max(-1400, Math.min(1400, (pos.x - lm.x) / dt));
        const vy = Math.max(-1400, Math.min(1400, (pos.y - lm.y) / dt));
        p.px = p.x - vx * (1 / 60);
        p.py = p.y - vy * (1 / 60);
      }
      state.grabbed = null;
      world.engine.grabbed = null;
      return;
    }
    if (state.dragStart) {
      const s = state.dragStart;
      const len = Math.hypot(pos.x - s.x, pos.y - s.y);
      if (len > 30) {
        const max = state.tool === 'rope' ? 320 : 260;
        const clamped = Math.min(len, max);
        const ang = Math.atan2(pos.y - s.y, pos.x - s.x);
        const x2 = s.x + Math.cos(ang) * clamped;
        const y2 = s.y + Math.sin(ang) * clamped;
        if (state.tool === 'plank') world.spawn('plank', s.x, s.y, x2, y2);
        else world.spawn('rope', s.x, s.y, x2, y2);
      }
      state.dragStart = null;
      state.ghost = null;
      return;
    }
    state.ghost = null;
  });

  canvas.addEventListener('pointerleave', () => {
    state.ghost = null;
    if (state.grabbed) {
      state.grabbed = null;
      world.engine.grabbed = null;
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'SELECT' || event.target.tagName === 'INPUT')) return;
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      selectTool(tool.id);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      ui.togglePause();
    } else if (event.key === 'c' || event.key === 'C') {
      world.reset();
    } else if (event.key === 'g' || event.key === 'G') {
      ui.toggleGravity();
    }
  });

  function spawnAt(tool, x, y) {
    if (tool === 'ball') world.spawn('ball', x, y, 18, 'rubber');
    else if (tool === 'crate') world.spawn('crate', x, y, 54, false);
    else if (tool === 'car') world.spawn('car', x, y);
    else if (tool === 'wheel') world.spawn('wheel', x, y, 22);
  }

  function ghostFor(tool, x, y) {
    if (tool === 'ball') return { kind: 'ball', x, y, r: 18 };
    if (tool === 'bomb') return { kind: 'bomb', x, y, r: 16 };
    if (tool === 'crate') return { kind: 'crate', x, y };
    if (tool === 'car') return { kind: 'car', x, y };
    return null;
  }

  selectTool('ball');
  return state;
}
