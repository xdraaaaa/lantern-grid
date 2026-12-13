// Lantern Grid — board rules: terrain, BFS movement, pathfinding.
//
// Movement is honest BFS over the 7x7: obstacles, the gate tile and any
// living unit block a tile completely (no passing through friends), so
// the lit reachable set the player sees is exactly where the warden can
// end up. Sprites path with the same BFS toward their target.

import { G, COLS, ROWS, key, inBoard, unitAt, dist } from './state.js';

export const GATE = { x: 0, y: 3 };

export function isObstacle(x, y) {
  return G.obstacles.has(key(x, y));
}
export function isHigh(x, y) {
  return G.high.has(key(x, y));
}
export function isLit(x, y) {
  return (G.lit.get(key(x, y)) || 0) > 0;
}
export function isGate(x, y) {
  return x === GATE.x && y === GATE.y;
}

// A tile a unit may stand on / pass through. `self` ignores its own body.
export function passable(x, y, self) {
  if (!inBoard(x, y)) return false;
  if (isObstacle(x, y) || isGate(x, y)) return false;
  const u = unitAt(x, y);
  return !u || u === self;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// BFS from (sx,sy) up to `budget` steps. Returns Map "x,y" -> path array
// of [x,y] steps (excluding the start, including the destination).
export function reachable(sx, sy, budget, self) {
  const seen = new Map();
  const queue = [[sx, sy, []]];
  const visited = new Set([key(sx, sy)]);
  while (queue.length) {
    const [x, y, path] = queue.shift();
    if (path.length >= budget) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (visited.has(k) || !passable(nx, ny, self)) continue;
      visited.add(k);
      const npath = [...path, [nx, ny]];
      seen.set(k, npath);
      queue.push([nx, ny, npath]);
    }
  }
  return seen;
}

// Shortest path (any length) from a unit toward a goal tile, stopping
// when within `stopRange` Manhattan of the goal. Returns the step list,
// trimmed to the unit's movement budget. Used by sprite AI both for the
// telegraphed intent and for the move itself, so the telegraph is true.
export function pathToward(unit, gx, gy, stopRange) {
  if (dist(unit.x, unit.y, gx, gy) <= stopRange) return [];
  const prev = new Map();
  const queue = [[unit.x, unit.y]];
  const visited = new Set([key(unit.x, unit.y)]);
  let found = null;
  while (queue.length && !found) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (visited.has(k) || !passable(nx, ny, unit)) continue;
      visited.add(k);
      prev.set(k, [x, y]);
      if (dist(nx, ny, gx, gy) <= stopRange) {
        found = [nx, ny];
        break;
      }
      queue.push([nx, ny]);
    }
  }
  if (!found) {
    // No tile in range is reachable (boxed in): advance as close as the
    // BFS got, so the sprite still pressures instead of freezing.
    let best = null;
    let bestD = Infinity;
    for (const k of visited) {
      const [x, y] = k.split(',').map(Number);
      // Sprites shy from lantern light when two tiles are equally close.
      const d = dist(x, y, gx, gy) + (isLit(x, y) ? 0.4 : 0);
      if (d < bestD) { bestD = d; best = [x, y]; }
    }
    if (!best || (best[0] === unit.x && best[1] === unit.y)) return [];
    found = best;
  }
  const path = [];
  let cur = found;
  while (!(cur[0] === unit.x && cur[1] === unit.y)) {
    path.unshift(cur);
    cur = prev.get(key(cur[0], cur[1]));
    if (!cur) break;
  }
  return path.slice(0, unit.move);
}

// Tiles caught by a Lantern Burst centred on (cx,cy): a diamond of the
// given radius, clipped to the board. Obstacles still catch light on
// their faces, so they are included for the lighting effect.
export function burstTiles(cx, cy, radius) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (dist(x, y, cx, cy) <= radius) tiles.push([x, y]);
    }
  }
  return tiles;
}

// End-of-round light decay: burst light lasts two full rounds, the
// shrine's own lantern tiles (seeded with 99) never go out.
export function decayLight() {
  for (const [k, v] of G.lit) {
    if (v >= 90) continue;
    if (v <= 1) G.lit.delete(k);
    else G.lit.set(k, v - 1);
  }
}
