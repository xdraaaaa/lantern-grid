// Lantern Grid — boot, frame loop, screenshot staging, test hooks.
//
// ?seed=N makes a run reproducible. ?shot=cover|intent|draft|late
// stages the four screenshot states deterministically (mid-battle with
// reachable tiles and telegraphs, an enemy activation, the upgrade
// draft, the final encounter) so screenshots are real renders of the
// game's own code in states a player actually reaches.
//
// window.render_game_to_text() and window.advanceTime(ms) expose the
// state for headless verification: the same update() the frame loop
// runs, stepped by hand.

import {
  G, W, H, seedRng, loadBest, active, wardens, sprites, byId, key,
  floatText,
} from './state.js';
import { ENCOUNTERS, UPGRADES } from './encounters.js';
import { reachable } from './board.js';
import { startRun, startEncounter, computeScore } from './flow.js';
import { refreshIntents } from './ai.js';
import { drawBoard } from './render.js';
import { drawBackground, drawHud } from './hud.js';
import { initInput } from './input.js';

const params = new URLSearchParams(location.search);
G.seed = Number(params.get('seed') || 7) || 7;
G.shot = params.get('shot');
seedRng(G.seed);
loadBest();
G.buttons = [];
G.mouse = null;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
initInput(canvas);

// --- update ----------------------------------------------------------------

function update(dt) {
  G.time += dt;
  if (G.banner && G.banner.t > 0) G.banner.t -= dt;
  if (G.shake > 0) G.shake -= dt;
  if (G.burstFx && G.burstFx.t > 0) G.burstFx.t -= dt;
  for (const u of G.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.dying > 0) u.dying -= dt;
    if (u.lunge && u.lunge.t > 0) u.lunge.t -= dt;
  }
  for (const f of G.floats) f.t += dt;
  G.floats = G.floats.filter((f) => f.t < 1.15);
  for (const p of G.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 2.4 * dt;
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
  // Drain scheduled steps (enemy activations, counters, death cleanup).
  let guard = 0;
  while (G.timeline.length && G.timeline[0].at <= G.time && guard++ < 200) {
    const step = G.timeline.shift();
    step.fn();
  }
}

function draw() {
  ctx.save();
  if (G.shake > 0) {
    const m = G.shake * 14;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawBackground(ctx);
  drawBoard(ctx);
  drawHud(ctx);
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.mode !== 'pause') update(dt);
  draw();
  requestAnimationFrame(frame);
}

// --- screenshot staging ------------------------------------------------------
// Each stage builds a real mid-game state through the same startEncounter
// path a player reaches, then arranges the board. No mock rendering.

function place(u, x, y, hp) {
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  u.moved = false; u.acted = false; u.guard = 0; u.counter = 0;
  return u;
}

function setQueue(units) {
  G.queue = units.map((u) => u.id);
  G.activeId = units[0].id;
  G.inspectId = (units.find((u) => u.side === 'warden') || units[0]).id;
  G.timeline = [];
  G.busy = units[0].side === 'sprite';
  const u = units[0];
  G.reachable = u.side === 'warden' ? reachable(u.x, u.y, u.move, u) : new Map();
  refreshIntents();
}

function stageCover() {
  startRun();
  startEncounter(1, wardens()); // The Spitter's Perch
  const [bram, sera, wren] = wardens();
  const foes = sprites();
  place(bram, 3, 3, 11);
  place(sera, 2, 2, 11);
  place(wren, 3, 5, 8);
  place(foes[0], 4, 3, 5); // skitter on the lit high ground, in Bram's reach
  place(foes[1], 6, 3, 7); // spitter
  place(foes[2], 5, 5, 3); // skitter, wounded
  place(foes[3], 4, 1, 4); // skitter
  // Sera's last burst still burns on the high ground.
  for (const [x, y] of [[4, 3], [5, 3], [4, 2], [4, 4]]) G.lit.set(key(x, y), 2);
  G.gateHp = 10;
  G.round = 3;
  G.totalRounds = 6;
  G.banner = null;
  G.log = [
    'Sera\'s lantern bursts — 2 sprites caught in the light.',
    'Skitter hits Bram for 2.',
    'Wren hits Skitter for 3.',
    'Round 3.',
  ];
  setQueue([bram, foes[0], wren, foes[1], sera, foes[2], foes[3]]);
  G.mode2 = 'strike';
  G.cursor = { x: 4, y: 3 };
  floatText(5, 5, '-3', '#f2c879');
  G.floats[0].t = 0.25;
}

function stageIntent() {
  startRun();
  startEncounter(2, wardens()); // Brute at the Stones
  const [bram, sera, wren] = wardens();
  const foes = sprites();
  const brute = foes[0];
  place(bram, 2, 3, 9);
  bram.guard = 2; bram.counter = 2;
  place(sera, 1, 2, 11);
  place(wren, 2, 5, 10);
  place(brute, 4, 3, 12);
  place(foes[1], 5, 1, 5);
  place(foes[2], 5, 5, 2);
  place(foes[3], 4, 0, 7);
  for (const [x, y] of [[3, 3], [2, 3]]) if (!G.lit.has(key(x, y))) G.lit.set(key(x, y), 2);
  G.gateHp = 8;
  G.round = 4;
  G.totalRounds = 13;
  G.banner = { text: 'The shadow moves', sub: 'Brute is coming through the gap', t: 99 };
  G.log = [
    'Bram guards (+2 armour, counters).',
    'Spitter hits Bram for 0.',
    'Sera lights the stones.',
  ];
  setQueue([brute, sera, foes[1], wren, foes[3], bram, foes[2]]);
  G.inspectId = bram.id;
  G.cursor = { x: 4, y: 3 };
}

function stageDraft() {
  startRun();
  startEncounter(0, wardens());
  const [bram, sera, wren] = wardens();
  place(bram, 3, 3, 12);
  place(sera, 2, 4, 9);
  place(wren, 4, 5, 10);
  G.units = wardens(); // wave cleared
  G.gateHp = 11;
  G.round = 4;
  G.totalRounds = 4;
  G.banner = null;
  G.draftChoices = ['wide', 'vigor', 'edge']
    .map((id) => UPGRADES.find((u) => u.id === id));
  G.mode = 'draft';
  G.queue = wardens().map((u) => u.id);
  G.activeId = bram.id;
  G.inspectId = bram.id;
  G.reachable = new Map();
  G.log = ['Skitter banished by Bram.', 'Encounter 1 cleared.'];
}

function stageLate() {
  startRun();
  startEncounter(4, wardens()); // The Long Night
  const [bram, sera, wren] = wardens();
  const foes = sprites();
  bram.maxHp += 3; bram.hp = 13; bram.strike += 1;
  sera.maxHp += 3; sera.hp = 12; sera.burstRadius += 1;
  wren.maxHp += 3; wren.hp = 9; wren.strikeRange += 1;
  G.upgradesTaken = ['wide', 'vigor', 'edge', 'longbow'];
  place(bram, 2, 3, 13);
  place(sera, 2, 4, 12);
  place(wren, 1, 2, 9);
  place(foes[0], 5, 2, 15); // brute
  place(foes[1], 5, 4, 9); // brute, wounded
  place(foes[2], 6, 0, 7); // spitter
  place(foes[3], 6, 6, 4); // spitter
  place(foes[4], 4, 3, 5); // skitter in the light
  place(foes[5], 4, 1, 3); // skitter
  for (const [x, y] of [[4, 3], [3, 3], [4, 2], [4, 4], [5, 3]]) G.lit.set(key(x, y), 2);
  G.gateHp = 7;
  G.round = 5;
  G.totalRounds = 24;
  G.banner = null;
  G.log = [
    'Brute tears at the gate (7/12).',
    'Wren hits Spitter for 4.',
    'Round 5 — hold.',
  ];
  setQueue([sera, foes[4], wren, foes[0], bram, foes[2], foes[1], foes[5], foes[3]]);
  G.mode2 = 'burst';
  G.cursor = { x: 4, y: 3 };
  G.hover = { x: 4, y: 3 };
  floatText(0.55, 3, '-3 gate', '#e08a84');
  G.floats[0].t = 0.3;
}

// End-screen staging for visual QA (not part of the submitted shots):
// the same overlays checkEnd() raises, reached through a staged board.
function stageVictory() {
  stageLate();
  G.units = wardens();
  G.mode = 'victory';
  G.score = computeScore();
  G.reachable = new Map();
  G.queue = wardens().map((u) => u.id);
}
function stageDefeat() {
  stageIntent();
  G.banner = null;
  G.gateHp = 0;
  G.mode = 'defeat';
  G.score = computeScore();
  G.reachable = new Map();
}

const STAGES = {
  cover: stageCover, intent: stageIntent, draft: stageDraft, late: stageLate,
  victory: stageVictory, defeat: stageDefeat,
};

if (G.shot && STAGES[G.shot]) {
  STAGES[G.shot]();
  // Freeze the staged instant: no banner decay, no timeline surprises.
  G.timeline = [];
  if (G.banner) G.banner.t = 99;
} else {
  // Title screen over a real, staged first encounter board.
  startRun();
  G.mode = 'title';
  G.banner = null;
  G.timeline = [];
  G.busy = false;
  const squad = wardens();
  G.queue = [...squad, ...sprites()].map((u) => u.id);
  G.activeId = squad[0].id;
  G.inspectId = squad[0].id;
  G.reachable = new Map();
  refreshIntents();
}

// --- test hooks ---------------------------------------------------------------

window.render_game_to_text = () => {
  const u = active();
  return JSON.stringify({
    mode: G.mode,
    encounter: G.encounter + 1,
    encounterName: ENCOUNTERS[G.encounter].name,
    round: G.round,
    gateHp: G.gateHp,
    gateMax: G.gateMax,
    score: computeScore(),
    active: u ? { name: u.name, side: u.side, x: u.x, y: u.y, hp: u.hp } : null,
    queue: G.queue.map((id) => { const q = byId(id); return q ? q.name : '?'; }),
    wardens: wardens().map((w) => ({ name: w.name, x: w.x, y: w.y, hp: w.hp, maxHp: w.maxHp })),
    sprites: sprites().map((s) => ({
      name: s.name, x: s.x, y: s.y, hp: s.hp,
      intent: s.intent ? { target: s.intent.targetName, dmg: s.intent.dmg, willAttack: s.intent.willAttack } : null,
    })),
    reachable: [...G.reachable.keys()],
    mode2: G.mode2,
    log: G.log,
  }, null, 2);
};

window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / 16.7));
  for (let i = 0; i < steps; i++) update(1 / 60);
  draw();
  return window.render_game_to_text();
};

draw();
requestAnimationFrame(frame);
