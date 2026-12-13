// Lantern Grid — combat resolution: strike, lantern burst, guard, gate.
//
// Every number the player sees comes from here, and the terrain rules
// are applied in exactly one place: high ground +1 damage dealt, a
// sprite standing in lantern light takes +1 and deals -1, guard armour
// soaks before HP and counters adjacent attackers.

import { G, C, key, floatText, burstParticles, logLine, after } from './state.js';
import { isHigh, isLit, isObstacle, burstTiles } from './board.js';
import { sfx } from './audio.js';

// Damage a warden's strike deals to a sprite, terrain included.
export function strikeDamage(attacker, target) {
  let dmg = attacker.strike;
  if (isHigh(attacker.x, attacker.y)) dmg += 1;
  if (target.side === 'sprite' && isLit(target.x, target.y)) dmg += 1;
  return dmg;
}

// Damage a sprite deals, weakened by light, soaked by guard armour.
export function spriteDamage(sprite, target) {
  let dmg = sprite.strike;
  if (isHigh(sprite.x, sprite.y)) dmg += 1;
  if (isLit(sprite.x, sprite.y)) dmg -= 1;
  if (target && target.guard) dmg -= target.guard;
  return Math.max(0, dmg);
}

export function dealDamage(target, amount, source) {
  if (target.hp <= 0) return;
  target.hp -= amount;
  target.flash = 0.28;
  floatText(target.x, target.y, '-' + amount,
    target.side === 'sprite' ? C.amberSoft : C.dangerSoft);
  burstParticles(target.x, target.y,
    target.side === 'sprite' ? '#8d86a8' : '#e08a84', 10);
  if (target.hp <= 0) {
    target.hp = 0;
    target.dying = 0.7;
    floatText(target.x, target.y - 0.4, target.side === 'sprite' ? 'banished' : 'fallen',
      target.side === 'sprite' ? C.amber : C.danger);
    burstParticles(target.x, target.y,
      target.side === 'sprite' ? C.amber : C.danger, 26);
    logLine(target.side === 'sprite'
      ? `${target.name} banished${source ? ' by ' + source.name : ''}.`
      : `${target.name} has fallen.`);
    sfx.die();
    // Remove the body once the fade finishes; until then it still
    // occupies its tile so nothing walks through a corpse mid-fade.
    after(0.72, () => {
      G.units = G.units.filter((u) => u !== target);
      G.queue = G.queue.filter((id) => id !== target.id);
    });
  } else if (target.side === 'warden') {
    sfx.hurt();
  }
}

export function strikeUnit(attacker, target) {
  const dmg = attacker.side === 'warden'
    ? strikeDamage(attacker, target)
    : spriteDamage(attacker, target);
  if (attacker.kind === 'archer') sfx.arrow();
  else if (attacker.kind === 'spitter') sfx.spit();
  else sfx.strike();
  // A short lunge toward the target sells the hit without moving tiles.
  attacker.lunge = { dx: Math.sign(target.x - attacker.x), dy: Math.sign(target.y - attacker.y), t: 0.22 };
  logLine(`${attacker.name} hits ${target.name} for ${dmg}.`);
  dealDamage(target, dmg, attacker);
  // Guard counter: only against an adjacent attacker, only if the
  // warden survived the blow.
  if (target.side === 'warden' && target.hp > 0 && target.counter > 0 &&
      Math.abs(target.x - attacker.x) + Math.abs(target.y - attacker.y) <= 1) {
    const counter = target.counter + (G.counterBonus || 0);
    after(0.28, () => {
      if (attacker.hp > 0) {
        logLine(`${target.name} counters for ${counter}.`);
        dealDamage(attacker, counter, target);
      }
    });
  }
  return dmg;
}

// Lantern Burst: burn every sprite in the diamond, light every tile in
// it for two rounds. Sprites already standing in light take +2 — the
// bonus the whole squad is built around.
export function burstAt(unit, cx, cy) {
  const tiles = burstTiles(cx, cy, unit.burstRadius);
  for (const [x, y] of tiles) {
    if (isObstacle(x, y)) continue; // light pools on stone, not through it
    const k = key(x, y);
    if ((G.lit.get(k) || 0) < 90) G.lit.set(k, 3); // decays at round end
    burstParticles(x, y, C.amber, 7);
  }
  sfx.burst();
  G.burstFx = { x: cx, y: cy, radius: unit.burstRadius, t: 0.55 };
  let hit = 0;
  for (const u of G.units.slice()) {
    if (u.side !== 'sprite' || u.hp <= 0) continue;
    if (Math.abs(u.x - cx) + Math.abs(u.y - cy) > unit.burstRadius) continue;
    let dmg = unit.burst;
    if (isHigh(unit.x, unit.y)) dmg += 1;
    if (isLit(u.x, u.y)) dmg += 2;
    hit++;
    dealDamage(u, dmg, unit);
  }
  logLine(hit
    ? `${unit.name}'s lantern bursts — ${hit} sprite${hit > 1 ? 's' : ''} caught in the light.`
    : `${unit.name} lights the stones.`);
  unit.burstCd = 2;
  return hit;
}

export function applyGuard(unit) {
  unit.guard = 2;
  unit.counter = 2;
  floatText(unit.x, unit.y, 'guard', C.parchment);
  burstParticles(unit.x, unit.y, C.parchment, 8);
  logLine(`${unit.name} guards (+2 armour, counters).`);
  sfx.guard();
}

export function damageGate(amount, source) {
  G.gateHp = Math.max(0, G.gateHp - amount);
  G.shake = 0.35;
  floatText(0.55, 3, '-' + amount + ' gate', C.dangerSoft);
  burstParticles(0, 3, C.danger, 18);
  logLine(`${source.name} tears at the gate (${G.gateHp}/${G.gateMax}).`);
  sfx.gateHit();
}
