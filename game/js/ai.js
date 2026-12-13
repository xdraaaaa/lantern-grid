// Lantern Grid — shadow sprite AI and its telegraphed intent.
//
// The intent shown on the board is not a hint, it is the plan: the same
// chooseTarget + pathToward code computes the red telegraph before the
// sprite acts and then executes it step by step. If the board changes
// (a warden moves, a sprite dies) intents are recomputed, so what the
// player reads is always what will happen next.

import { G, dist, wardens, sprites, after, logLine } from './state.js';
import { GATE, pathToward, isLit } from './board.js';
import { strikeUnit, damageGate, spriteDamage } from './actions.js';
import { sfx } from './audio.js';

// Sprites hunt the nearest warden, but the gate pulls hard: a brute
// will walk past a warden to tear at it, a skitter mostly will not.
export function chooseTarget(sprite) {
  let best = null;
  let bestScore = Infinity;
  for (const w of wardens()) {
    const d = dist(sprite.x, sprite.y, w.x, w.y);
    if (d < bestScore) { bestScore = d; best = { unit: w, x: w.x, y: w.y, name: w.name }; }
  }
  const gatePull = sprite.kind === 'brute' ? 2.5 : sprite.kind === 'spitter' ? 0.5 : 1;
  const gateScore = dist(sprite.x, sprite.y, GATE.x, GATE.y) - gatePull;
  if (gateScore < bestScore) {
    return { unit: null, x: GATE.x, y: GATE.y, name: 'the Gate' };
  }
  return best;
}

// Plan one activation: where it will end up, and what it will hit.
export function planSprite(sprite) {
  const target = chooseTarget(sprite);
  if (!target) return null;
  const path = pathToward(sprite, target.x, target.y, sprite.strikeRange);
  const dest = path.length ? path[path.length - 1] : [sprite.x, sprite.y];
  const inRange = dist(dest[0], dest[1], target.x, target.y) <= sprite.strikeRange;
  return {
    target,
    path,
    destX: dest[0],
    destY: dest[1],
    willAttack: inRange,
    dmg: inRange
      ? (target.unit ? spriteDamage(sprite, target.unit)
          : Math.max(0, sprite.strike - (isLit(dest[0], dest[1]) ? 1 : 0)))
      : 0,
  };
}

export function refreshIntents() {
  for (const s of sprites()) {
    const plan = planSprite(s);
    s.intent = plan
      ? {
          tx: plan.target.x,
          ty: plan.target.y,
          targetName: plan.target.name,
          destX: plan.destX,
          destY: plan.destY,
          willAttack: plan.willAttack,
          dmg: plan.dmg,
        }
      : null;
  }
}

// Execute the plan tile by tile so the player can follow the move, then
// strike. `done` hands control back to the activation flow.
export function runSprite(sprite, done) {
  const plan = planSprite(sprite);
  if (!plan) { done(); return; }
  sprite.intent = null;
  let step = 0;
  const walk = () => {
    if (sprite.hp <= 0) { done(); return; }
    if (step < plan.path.length) {
      const [nx, ny] = plan.path[step++];
      sprite.x = nx;
      sprite.y = ny;
      sfx.move();
      after(0.24, walk);
      return;
    }
    // Re-check range at arrival: the target may have been banished or
    // the gate may already be rubble.
    const t = plan.target;
    const stillThere = t.unit ? t.unit.hp > 0 : G.gateHp > 0;
    if (plan.willAttack && stillThere &&
        dist(sprite.x, sprite.y, t.x, t.y) <= sprite.strikeRange) {
      after(0.18, () => {
        if (t.unit) strikeUnit(sprite, t.unit);
        else damageGate(Math.max(0, sprite.strike - (isLit(sprite.x, sprite.y) ? 1 : 0)), sprite);
        after(0.42, done);
      });
    } else {
      if (plan.path.length) logLine(`${sprite.name} closes in on ${t.name}.`);
      after(0.25, done);
    }
  };
  after(0.3, walk);
}
