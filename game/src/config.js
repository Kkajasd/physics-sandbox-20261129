// Tumbleworks — physics sandbox. Shared constants: physics tuning, tools,
// palette and the staged screenshot scenes. One clear job: configuration.
export const PHYSICS = {
  gravityEarth: 1500,
  gravityMoon: 520,
  airDrag: 0.999,
  substeps: 3,
  iterations: 10,
  maxParticles: 600,
  bombRadius: 280,
  bombPower: 1050,
};

export const TOOLS = [
  { id: 'ball', label: 'Ball', key: '1', hint: 'Click to drop a bouncy ball' },
  { id: 'crate', label: 'Crate', key: '2', hint: 'Click to stack a wooden crate' },
  { id: 'plank', label: 'Plank', key: '3', hint: 'Drag to lay a plank between two points' },
  { id: 'rope', label: 'Rope', key: '4', hint: 'Drag to hang a rope between two points' },
  { id: 'car', label: 'Car', key: '5', hint: 'Click to spawn a wheeled cart' },
  { id: 'bomb', label: 'Bomb', key: '6', hint: 'Click a bomb to blow it up' },
  { id: 'erase', label: 'Erase', key: '7', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  { id: 'tower', label: 'Tower: reach the star', goal: 'Build up to the golden star' },
  { id: 'demolition', label: 'Demolition: topple the targets', goal: 'Knock every red target crate off its perch' },
  { id: 'free', label: 'Free play', goal: 'Build anything — no score, just physics' },
];

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyBot: '#eaf7ff',
  hillFar: '#9fc98f',
  hillNear: '#79b06a',
  dirt: '#8a5a33',
  dirtDark: '#6f4525',
  grass: '#5da24a',
  grassLight: '#79c25f',
  wood: '#b07a3e',
  woodDark: '#8a5c2a',
  woodLight: '#d29a55',
  metal: '#9aa7b5',
  metalDark: '#5f6d7d',
  rubber: '#e2543e',
  rope: '#c9a86a',
  target: '#d63c2f',
  star: '#ffc93c',
  ink: '#22303c',
};

export const SHOTS = ['1', '2', '3', '4'];
