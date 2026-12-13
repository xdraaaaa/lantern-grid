// Lantern Grid — game flow: run, encounters, activation order, endings.
//
// Activations interleave by initiative (speed): Wren and the skitters
// move early, brutes lumber last. The turn rail renders G.queue exactly
// as built here, current unit first. A warden activation is move-then-
// act with undo until the act; a sprite activation runs its telegraphed
// plan. Clearing an encounter opens the upgrade draft; clearing the
// fifth wins the night. Gate at 0 or a wiped squad loses it.

import {
  G, WARDENS, SPRITES, makeUnit, key, active, byId, wardens, sprites,
  logLine, shuffle, saveBest, after,
} from './state.js';
import { ENCOUNTERS, UPGRADES, applyUpgrade } from './encounters.js';
import { reachable, decayLight } from './board.js';
import { strikeUnit, burstAt, applyGuard } from './actions.js';
import { refreshIntents, runSprite } from './ai.js';
import { sfx } from './audio.js';

export function computeScore() {
  const cleared = G.encounter + (G.mode === 'victory' ? 1 : 0);
  const parTotal = ENCOUNTERS.slice(0, Math.max(cleared, 1))
    .reduce((sum, e) => sum + e.par, 0);
  const pace = Math.max(0, parTotal - G.totalRounds) * 25;
  return cleared * 1000 + G.gateHp * 50 + pace +
    wardens().reduce((sum, u) => sum + u.hp, 0) * 10;
}

export function startRun() {
  G.encounter = 0;
  G.totalRounds = 0;
  G.gateHp = 12;
  G.gateMax = 12;
  G.upgradesTaken = [];
  G.counterBonus = 0;
  G.log = [];
  G.score = 0;
  const squad = WARDENS.map((def) => makeUnit(def, 'warden', 1, 3));
  startEncounter(0, squad);
  logLine('The sprites come for the gate. Hold the light.');
}

export function startEncounter(index, squad) {
  const enc = ENCOUNTERS[index];
  G.encounter = index;
  G.round = 1;
  G.totalRounds++; // round 1 counts toward the pace bonus
  G.obstacles = new Set();
  G.high = new Set();
  G.lit = new Map();
  enc.map.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '#') G.obstacles.add(key(x, y));
      if (ch === 'H') G.high.add(key(x, y));
      if (ch === 'L') G.lit.set(key(x, y), 99); // shrine lanterns never die
    });
  });
  // The gate tile itself burns bright, and so does the stone before it.
  G.lit.set(key(0, 3), 99);
  if (!G.lit.has(key(1, 3))) G.lit.set(key(1, 3), 99);

  const keep = squad || wardens();
  keep.forEach((u, i) => {
    const [x, y] = enc.wardens[i];
    u.x = x; u.y = y; u.px = x; u.py = y;
    u.guard = 0; u.counter = 0; u.burstCd = 0; u.dying = 0; u.flash = 0;
  });
  const foes = enc.sprites.map(([kind, x, y]) => makeUnit(SPRITES[kind], 'sprite', x, y));
  G.units = [...keep, ...foes];
  G.floats = [];
  G.particles = [];
  G.timeline = [];
  G.mode = 'play';
  G.banner = { text: `Encounter ${index + 1} — ${enc.name}`, sub: enc.sub, t: 2.2 };
  logLine(`Encounter ${index + 1}: ${enc.name}.`);
  buildQueue();
  nextActivation();
}

function buildQueue() {
  const order = G.units
    .filter((u) => u.hp > 0)
    .sort((a, b) => (b.speed - a.speed) ||
      (a.side === b.side ? a.id - b.id : a.side === 'warden' ? -1 : 1));
  G.queue = order.map((u) => u.id);
}

function refreshReachable() {
  const u = active();
  G.reachable = u && u.side === 'warden' && !u.moved
    ? reachable(u.x, u.y, u.move, u)
    : new Map();
}

export function nextActivation() {
  if (checkEnd()) return;
  // Drop the dead and anyone already removed.
  G.queue = G.queue.filter((id) => {
    const u = byId(id);
    return u && u.hp > 0;
  });
  if (!G.queue.length) {
    // New round: light decays, cooldowns tick, initiative rebuilds.
    G.round++;
    G.totalRounds++;
    decayLight();
    for (const u of G.units) if (u.burstCd > 0) u.burstCd--;
    buildQueue();
    logLine(`Round ${G.round}.`);
  }
  G.activeId = G.queue[0];
  const u = active();
  u.moved = false;
  u.acted = false;
  if (u.side === 'warden') {
    u.guard = 0; // guard lasts until your next activation begins
    u.counter = 0;
    G.inspectId = u.id;
    G.cursor = { x: u.x, y: u.y };
  }
  G.mode2 = 'move';
  G.undo = null;
  refreshReachable();
  refreshIntents();
  G.busy = u.side === 'sprite';
  if (u.side === 'sprite') {
    runSprite(u, () => {
      G.busy = false;
      endActivation();
    });
  }
}

export function endActivation() {
  const u = active();
  if (u) u.acted = true;
  G.queue.shift();
  G.activeId = null;
  G.reachable = new Map();
  after(0.12, nextActivation);
}

// --- warden verbs (called by input) --------------------------------------

export function playerMove(x, y) {
  const u = active();
  if (!u || u.side !== 'warden' || u.moved || G.busy) return false;
  const path = G.reachable.get(key(x, y));
  if (!path) return false;
  G.undo = { x: u.x, y: u.y };
  u.x = x;
  u.y = y;
  u.moved = true;
  G.cursor = { x, y };
  G.reachable = new Map();
  sfx.move();
  refreshIntents(); // telegraphs must stay true after every move
  return true;
}

export function playerUndoMove() {
  const u = active();
  if (!u || !G.undo || u.acted || G.busy) return false;
  u.x = G.undo.x;
  u.y = G.undo.y;
  u.moved = false;
  G.undo = null;
  G.cursor = { x: u.x, y: u.y };
  refreshReachable();
  refreshIntents();
  sfx.select();
  return true;
}

export function playerStrike(target) {
  const u = active();
  if (!u || u.side !== 'warden' || G.busy || !target || target.side !== 'sprite') return false;
  if (Math.abs(u.x - target.x) + Math.abs(u.y - target.y) > u.strikeRange) return false;
  strikeUnit(u, target);
  G.busy = true;
  after(0.45, () => { G.busy = false; endActivation(); });
  return true;
}

export function playerBurst(cx, cy) {
  const u = active();
  if (!u || u.side !== 'warden' || G.busy || u.burstCd > 0) return false;
  if (Math.abs(u.x - cx) + Math.abs(u.y - cy) > u.burstRange) return false;
  burstAt(u, cx, cy);
  G.busy = true;
  after(0.55, () => { G.busy = false; endActivation(); });
  return true;
}

export function playerGuard() {
  const u = active();
  if (!u || u.side !== 'warden' || G.busy) return false;
  applyGuard(u);
  G.busy = true;
  after(0.35, () => { G.busy = false; endActivation(); });
  return true;
}

export function playerWait() {
  const u = active();
  if (!u || u.side !== 'warden' || G.busy) return false;
  logLine(`${u.name} waits, watching the dark.`);
  endActivation();
  return true;
}

// --- endings and the draft ------------------------------------------------

export function checkEnd() {
  if (G.mode !== 'play') return true;
  if (G.gateHp <= 0 || wardens().length === 0) {
    G.mode = 'defeat';
    G.score = computeScore();
    saveBest();
    G.banner = null;
    sfx.defeat();
    return true;
  }
  if (sprites().length === 0) {
    if (G.encounter >= ENCOUNTERS.length - 1) {
      G.mode = 'victory';
      G.score = computeScore();
      saveBest();
      sfx.victory();
    } else {
      // A breath between waves: light wounds mend, then draft 1 of 3.
      wardens().forEach((u) => { u.hp = Math.min(u.maxHp, u.hp + 2); });
      G.draftChoices = shuffle(UPGRADES).slice(0, 3);
      G.mode = 'draft';
      sfx.draft();
    }
    return true;
  }
  return false;
}

export function chooseDraft(index) {
  if (G.mode !== 'draft') return false;
  const choice = G.draftChoices[index];
  if (!choice) return false;
  applyUpgrade(choice.id, G, wardens);
  logLine(`Drafted: ${choice.title} (${choice.tag}).`);
  sfx.draft();
  startEncounter(G.encounter + 1, wardens());
  return true;
}
