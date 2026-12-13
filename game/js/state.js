// Lantern Grid — shared state, seeded random, unit definitions.
//
// One mutable game object `G` is the single source of truth. Every other
// module reads and mutates it; nothing keeps a private copy of board
// state, so the screenshot staging, the headless tests and real play all
// walk the exact same code paths.

export const W = 1280;
export const H = 720;
export const COLS = 7;
export const ROWS = 7;
export const TILE = 80;
export const BOARD_X = 56;
export const BOARD_Y = 128;

// Palette: ink-navy night, ONE accent (lantern amber), parchment text,
// one muted danger red. Solid surfaces only — glow is reserved for lit
// tiles and the active unit's ring.
export const C = {
  ink: '#0d1420',
  ink2: '#111b2a',
  panel: '#131e2f',
  panelEdge: '#26344a',
  tileA: '#182438',
  tileB: '#141f31',
  tileEdge: '#0a101c',
  lit: '#8a5a1e',
  litCore: '#c98a2e',
  amber: '#e8a33d',
  amberSoft: '#f2c879',
  parchment: '#e9dfc9',
  muted: '#93a3ba',
  faint: '#5d6f88',
  danger: '#c0504a',
  dangerSoft: '#e08a84',
  good: '#7fae6d',
  shadow: '#23202e',
  shadowEdge: '#3b3650',
};

export const SERIF = 'Georgia, "Times New Roman", serif';
export const SANS = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

// --- seeded random (mulberry32): ?seed= makes a run reproducible -------
let rngState = 1;
export function seedRng(seed) {
  rngState = (seed >>> 0) || 1;
}
export function rand() {
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(n) {
  return Math.floor(rand() * n);
}
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --- unit definitions ----------------------------------------------------
// Wardens: three distinct jobs. The blade holds the front, the keeper's
// burst paints light onto the grid, the archer strikes from range 3.
export const WARDENS = [
  { kind: 'blade', name: 'Bram', role: 'Blade warden', hp: 15, move: 3,
    strike: 4, strikeRange: 1, burst: 2, burstRange: 2, burstRadius: 1, speed: 6 },
  { kind: 'keeper', name: 'Sera', role: 'Lantern-keeper', hp: 11, move: 3,
    strike: 2, strikeRange: 1, burst: 4, burstRange: 3, burstRadius: 1, speed: 7 },
  { kind: 'archer', name: 'Wren', role: 'Archer warden', hp: 10, move: 3,
    strike: 3, strikeRange: 3, burst: 2, burstRange: 2, burstRadius: 1, speed: 8 },
];

// Shadow sprites: fast and frail, slow and tanky, ranged and spiteful.
export const SPRITES = {
  skitter: { kind: 'skitter', name: 'Skitter', hp: 5, move: 4, dmg: 2, range: 1, speed: 9 },
  brute:   { kind: 'brute',   name: 'Brute',   hp: 15, move: 2, dmg: 4, range: 1, speed: 3 },
  spitter: { kind: 'spitter', name: 'Spitter', hp: 7, move: 2, dmg: 2, range: 3, speed: 5 },
};

let nextId = 1;
export function makeUnit(def, side, x, y) {
  return {
    id: nextId++,
    kind: def.kind,
    name: def.name,
    role: def.role || 'Shadow sprite',
    side, // 'warden' | 'sprite'
    x, y,
    px: x, py: y, // pixel-space position in tile units, for animation
    hp: def.hp,
    maxHp: def.hp,
    move: def.move,
    speed: def.speed,
    strike: def.strike ?? def.dmg,
    strikeRange: def.strikeRange ?? def.range,
    burst: def.burst ?? 0,
    burstRange: def.burstRange ?? 0,
    burstRadius: def.burstRadius ?? 0,
    burstCd: 0,
    guard: 0, // armour until its next activation
    counter: 0,
    moved: false,
    acted: false,
    flash: 0, // hit-flash timer
    dying: 0, // death-fade timer, >0 while fading out
    intent: null, // sprites: { tx, ty, targetName, dmg } telegraph
  };
}

// --- the game object ------------------------------------------------------
export const G = {
  mode: 'title', // title | play | draft | victory | defeat | pause
  prevMode: 'play',
  seed: 1,
  time: 0,
  encounter: 0, // index into ENCOUNTERS
  round: 1,
  totalRounds: 0,
  gateHp: 12,
  gateMax: 12,
  units: [],
  obstacles: new Set(), // "x,y"
  high: new Set(), // high-ground tiles "x,y"
  lit: new Map(), // "x,y" -> rounds of light remaining
  queue: [], // activation order (unit ids), current first
  activeId: null,
  inspectId: null, // warden shown in the panel (Tab cycles)
  mode2: 'move', // pending action: move | strike | burst
  reachable: new Map(), // "x,y" -> path for the active warden
  undo: null, // { x, y } position before this activation's move
  cursor: { x: 2, y: 3 },
  hover: null,
  busy: false, // an animation / enemy activation is running
  timeline: [], // scheduled steps { at, fn }
  floats: [], // damage numbers { x, y, text, color, t }
  particles: [],
  log: [],
  upgradesTaken: [],
  draftChoices: [],
  score: 0,
  best: 0,
  muted: false,
  banner: null, // { text, sub, t }
  counterBonus: 0, // from the Riposte Drill draft
  buttons: [], // hit rects registered by hud.js each frame
  mouse: null,
  burstFx: null,
  shake: 0,
  shot: null, // screenshot staging name, if any
};

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function unitAt(x, y) {
  return G.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}
export function byId(id) {
  return G.units.find((u) => u.id === id) || null;
}
export function active() {
  return byId(G.activeId);
}
export function wardens() {
  return G.units.filter((u) => u.side === 'warden' && u.hp > 0);
}
export function sprites() {
  return G.units.filter((u) => u.side === 'sprite' && u.hp > 0);
}

export function logLine(text) {
  G.log.unshift(text);
  G.log = G.log.slice(0, 5);
}

export function floatText(x, y, text, color) {
  G.floats.push({ x, y, text, color: color || C.parchment, t: 0 });
}

export function burstParticles(x, y, color, n) {
  for (let i = 0; i < (n || 14); i++) {
    const a = rand() * Math.PI * 2;
    const sp = 0.6 + rand() * 2.2;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 0.7,
      t: 0,
      life: 0.45 + rand() * 0.5,
      color,
      r: 1.6 + rand() * 2.6,
    });
  }
}

// Schedule a step `delay` seconds from now. The main loop (and
// window.advanceTime) drains the timeline, which keeps enemy activations
// deterministic under headless stepping.
export function after(delay, fn) {
  G.timeline.push({ at: G.time + delay, fn });
  G.timeline.sort((a, b) => a.at - b.at);
}

export function loadBest() {
  try {
    G.best = Number(localStorage.getItem('lantern-grid-best') || 0) || 0;
  } catch {
    G.best = 0;
  }
}
export function saveBest() {
  if (G.score > G.best) {
    G.best = G.score;
    try {
      localStorage.setItem('lantern-grid-best', String(G.best));
    } catch { /* storage unavailable: best run just won't persist */ }
  }
}
