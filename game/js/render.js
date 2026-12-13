// Lantern Grid — board renderer: stone grid, shrine gate, terrain,
// telegraphs, units, and effects. The HUD (top bar, turn rail, side
// panel, overlays) lives in hud.js; this file owns the 7x7 itself.
//
// Readability contract: reachable tiles, strike/burst targets, enemy
// intent and HP are all visible without hovering. Hover only adds a
// preview (burst diamond, path dots), never reveals hidden rules.

import {
  G, C, COLS, ROWS, TILE, BOARD_X, BOARD_Y, active, key,
} from './state.js';
import { GATE, isObstacle, isHigh, isLit, burstTiles } from './board.js';
import { drawUnit } from './units.js';

export const tileCX = (x) => BOARD_X + x * TILE + TILE / 2;
export const tileCY = (y) => BOARD_Y + y * TILE + TILE / 2;

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

// Deterministic per-tile speckle so the stonework is stable frame to
// frame (and identical in every screenshot of the same state).
function speckle(x, y, i) {
  let h = (x * 374761393 + y * 668265263 + i * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawTile(ctx, x, y) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const lit = isLit(x, y);
  const high = isHigh(x, y);
  ctx.fillStyle = (x + y) % 2 === 0 ? C.tileA : C.tileB;
  ctx.fillRect(px, py, TILE, TILE);
  // stone speckle + a hairline crack on some slabs
  ctx.fillStyle = 'rgba(233,223,201,0.05)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(px + 8 + speckle(x, y, i) * 60, py + 8 + speckle(y, x, i + 9) * 60, 2.4, 2.4);
  }
  if (speckle(x, y, 31) > 0.62) {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const cx = px + 16 + speckle(x, y, 32) * 40;
    ctx.moveTo(cx, py + 10);
    ctx.lineTo(cx + 9, py + 34);
    ctx.lineTo(cx + 2, py + 58);
    ctx.stroke();
  }
  if (high) {
    // raised plinth: lighter top, stepped south edge, corner studs
    ctx.fillStyle = '#22334e';
    ctx.fillRect(px + 5, py + 5, TILE - 10, TILE - 14);
    ctx.fillStyle = '#16233a';
    ctx.fillRect(px + 5, py + TILE - 9, TILE - 10, 5);
    ctx.strokeStyle = '#33496e';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 5.5, py + 5.5, TILE - 11, TILE - 15);
    ctx.fillStyle = C.amber;
    ctx.font = '700 11px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('+1', px + 9, py + 18);
  }
  if (lit) {
    // lantern light: warm wash, brightest at the centre — the only
    // glow on the board besides the active unit's ring
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, TILE * 0.72);
    g.addColorStop(0, 'rgba(232,163,61,0.42)');
    g.addColorStop(0.65, 'rgba(201,138,46,0.24)');
    g.addColorStop(1, 'rgba(201,138,46,0.05)');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(242,200,121,0.35)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  }
  ctx.strokeStyle = C.tileEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
}

function drawObstacle(ctx, x, y) {
  const cx = tileCX(x);
  const cy = tileCY(y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const rocks = [
    [-16, 14, 20, 26, '#2a3a55'],
    [14, 16, 18, 22, '#23334c'],
    [0, -2, 24, 38, '#31445f'],
  ];
  for (const [dx, dy, w, h, color] of rocks) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx + dx - w / 2, cy + dy + h / 2);
    ctx.lineTo(cx + dx - w / 4, cy + dy - h / 2);
    ctx.lineTo(cx + dx + w / 3, cy + dy - h / 3);
    ctx.lineTo(cx + dx + w / 2, cy + dy + h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(147,163,186,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // mossy cap
  ctx.fillStyle = 'rgba(127,174,109,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx - 2, cy - 19, 9, 4, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

// The shrine gate: two vermilion-dark posts, double lintel, hanging
// lanterns, and its HP carved into a plaque beneath.
function drawGate(ctx) {
  const cx = tileCX(GATE.x);
  const cy = tileCY(GATE.y);
  const flick = 0.9 + Math.sin(G.time * 6) * 0.1;
  const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 92 * flick);
  glow.addColorStop(0, 'rgba(242,200,121,0.34)');
  glow.addColorStop(1, 'rgba(242,200,121,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 92 * flick, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 34, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const post = '#7c3b2e';
  const postDark = '#5f2c21';
  ctx.fillStyle = post;
  ctx.fillRect(cx - 27, cy - 22, 9, 56);
  ctx.fillRect(cx + 18, cy - 22, 9, 56);
  ctx.fillStyle = postDark;
  ctx.fillRect(cx - 27, cy - 22, 3, 56);
  ctx.fillRect(cx + 18, cy - 22, 3, 56);
  // lintels, slight upward sweep
  ctx.fillStyle = post;
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy - 30);
  ctx.quadraticCurveTo(cx, cy - 38, cx + 38, cy - 30);
  ctx.lineTo(cx + 38, cy - 21);
  ctx.quadraticCurveTo(cx, cy - 28, cx - 38, cy - 21);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 30, cy - 12, 60, 6);
  // centre plaque + hanging lanterns
  ctx.fillStyle = '#2c2114';
  ctx.fillRect(cx - 8, cy - 20, 16, 12);
  ctx.fillStyle = C.amberSoft;
  ctx.font = '700 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('守', cx, cy - 10.5);
  for (const side of [-1, 1]) {
    const lx = cx + side * 22;
    ctx.strokeStyle = '#2c2114';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lx, cy - 6);
    ctx.lineTo(lx, cy + 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx - 4.5, cy + 2, 9, 12);
    ctx.fillStyle = '#2c2114';
    ctx.fillRect(lx - 5.5, cy + 0.5, 11, 2.6);
    ctx.fillRect(lx - 5.5, cy + 13.5, 11, 2.6);
  }
  // shrine steps + offering stones
  ctx.fillStyle = '#22334e';
  ctx.fillRect(cx - 30, cy + 34, 60, 6);
  ctx.fillStyle = '#2a3a55';
  ctx.fillRect(cx - 22, cy + 28, 44, 6);
}

function drawReachable(ctx) {
  const u = active();
  if (!u || u.side !== 'warden' || G.mode !== 'play') return;
  for (const k of G.reachable.keys()) {
    const [x, y] = k.split(',').map(Number);
    const px = BOARD_X + x * TILE;
    const py = BOARD_Y + y * TILE;
    // Outline + centre dot only: the warm wash belongs to lit tiles,
    // so "can move here" and "standing in light" never look alike.
    ctx.fillStyle = 'rgba(232,163,61,0.07)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(232,163,61,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // path dots to the hovered / cursor tile
  const focus = G.hover || G.cursor;
  const path = focus && G.reachable.get(key(focus.x, focus.y));
  if (path) {
    ctx.fillStyle = C.amberSoft;
    let prev = [u.x, u.y];
    for (const [x, y] of path) {
      for (let i = 1; i <= 3; i++) {
        const t = i / 4;
        ctx.beginPath();
        ctx.arc(
          tileCX(prev[0]) + (tileCX(x) - tileCX(prev[0])) * t,
          tileCY(prev[1]) + (tileCY(y) - tileCY(prev[1])) * t,
          2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      prev = [x, y];
    }
  }
}

// Strike targets get red corner brackets; burst mode previews the
// diamond at the cursor and marks every tile it would light.
function drawTargeting(ctx) {
  const u = active();
  if (!u || u.side !== 'warden' || G.mode !== 'play' || G.busy) return;
  if (G.mode2 === 'strike') {
    for (const t of G.units) {
      if (t.side !== 'sprite' || t.hp <= 0) continue;
      if (Math.abs(u.x - t.x) + Math.abs(u.y - t.y) > u.strikeRange) continue;
      brackets(ctx, t.x, t.y, C.danger, 4);
    }
  }
  if (G.mode2 === 'burst') {
    const focus = G.hover || G.cursor;
    if (!focus) return;
    const inRange = Math.abs(u.x - focus.x) + Math.abs(u.y - focus.y) <= u.burstRange;
    for (const [x, y] of burstTiles(focus.x, focus.y, u.burstRadius)) {
      const px = BOARD_X + x * TILE;
      const py = BOARD_Y + y * TILE;
      ctx.fillStyle = inRange ? 'rgba(232,163,61,0.30)' : 'rgba(147,163,186,0.14)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = inRange ? C.amber : C.faint;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
    }
  }
}

export function brackets(ctx, x, y, color, inset) {
  const px = BOARD_X + x * TILE + (inset || 5);
  const py = BOARD_Y + y * TILE + (inset || 5);
  const s = TILE - (inset || 5) * 2;
  const len = 15;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  const corners = [
    [px, py, 1, 1], [px + s, py, -1, 1],
    [px, py + s, 1, -1], [px + s, py + s, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * len);
    ctx.stroke();
  }
}

// Enemy intent: dashed red line from sprite to its target, brackets on
// the target tile, a small flag where it will end its move, and the
// damage it will deal — all before it moves.
function drawIntents(ctx) {
  if (G.mode !== 'play' && G.mode !== 'draft') return;
  for (const s of G.units) {
    if (s.side !== 'sprite' || s.hp <= 0 || !s.intent) continue;
    const it = s.intent;
    const sx = tileCX(s.x);
    const sy = tileCY(s.y) - 14;
    const tx = tileCX(it.tx);
    const ty = tileCY(it.ty) - 14;
    ctx.strokeStyle = 'rgba(192,80,74,0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -G.time * 26;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + tx) / 2, Math.min(sy, ty) - 26, tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead at the target
    const ang = Math.atan2(ty - (Math.min(sy, ty) - 26), tx - (sx + tx) / 2);
    ctx.fillStyle = C.danger;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (it.willAttack) {
      brackets(ctx, it.tx, it.ty, C.danger, 6);
      // damage chip
      ctx.font = '700 13px "Avenir Next", system-ui, sans-serif';
      const label = '-' + it.dmg;
      const w = ctx.measureText(label).width + 12;
      ctx.fillStyle = '#3a1d1b';
      ctx.strokeStyle = C.danger;
      ctx.lineWidth = 1.4;
      const chipX = tx - w / 2;
      const chipY = BOARD_Y + it.ty * TILE + 4;
      ctx.beginPath();
      ctx.roundRect(chipX, chipY, w, 19, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.dangerSoft;
      ctx.textAlign = 'center';
      ctx.fillText(label, tx, chipY + 14);
    }
    // destination flag when it will move
    if (it.destX !== s.x || it.destY !== s.y) {
      const dx = BOARD_X + it.destX * TILE + TILE - 16;
      const dy = BOARD_Y + it.destY * TILE + 8;
      ctx.strokeStyle = 'rgba(224,138,132,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dx, dy + 14);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.fillStyle = C.danger;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + 10, dy + 3.5);
      ctx.lineTo(dx, dy + 7);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawHpBar(ctx, u, cx, topY) {
  const w = 52;
  const h = 7;
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(8,13,22,0.85)';
  ctx.fillRect(x - 1.5, topY - 1.5, w + 3, h + 3);
  ctx.fillStyle = '#2a3448';
  ctx.fillRect(x, topY, w, h);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'warden'
    ? (frac > 0.35 ? C.amber : C.danger)
    : (frac > 0.35 ? '#8d86a8' : C.danger);
  ctx.fillRect(x, topY, w * frac, h);
  // pip ticks, one per 5 HP, so big bars stay countable
  ctx.fillStyle = 'rgba(8,13,22,0.7)';
  for (let hp = 5; hp < u.maxHp; hp += 5) {
    ctx.fillRect(x + (w * hp) / u.maxHp - 0.75, topY, 1.5, h);
  }
  ctx.fillStyle = C.parchment;
  ctx.font = '700 12px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, topY - 5);
}

function drawUnits(ctx) {
  const sorted = G.units.slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    if (u.hp <= 0 && u.dying <= 0) continue;
    // smooth slide toward the logical tile
    u.px += (u.x - u.px) * 0.32;
    u.py += (u.y - u.py) * 0.32;
    if (Math.abs(u.x - u.px) < 0.01) u.px = u.x;
    if (Math.abs(u.y - u.py) < 0.01) u.py = u.y;
    let cx = tileCX(u.px);
    let cy = tileCY(u.py);
    if (u.lunge && u.lunge.t > 0) {
      const k = Math.sin((0.22 - u.lunge.t) / 0.22 * Math.PI) * 13;
      cx += u.lunge.dx * k;
      cy += u.lunge.dy * k;
    }
    const bob = u.side === 'sprite' ? Math.sin(G.time * 3.4 + u.id * 1.7) * 2 : 0;
    ctx.save();
    if (u.dying > 0) ctx.globalAlpha = Math.max(0, u.dying / 0.7);
    // active ring — with lit tiles, the only glow allowed
    if (G.activeId === u.id && G.mode === 'play') {
      const pulse = 1 + Math.sin(G.time * 5) * 0.05;
      ctx.strokeStyle = u.side === 'warden' ? C.amber : C.danger;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 27, 30 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = u.side === 'warden' ? C.amber : C.danger;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 58 + Math.sin(G.time * 5) * 2.5);
      ctx.lineTo(cx + 7, cy - 58 + Math.sin(G.time * 5) * 2.5);
      ctx.lineTo(cx, cy - 48 + Math.sin(G.time * 5) * 2.5);
      ctx.closePath();
      ctx.fill();
    }
    if (u.guard > 0 && u.hp > 0) {
      ctx.strokeStyle = 'rgba(233,223,201,0.75)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 31, Math.PI * 0.85, Math.PI * 2.15);
      ctx.stroke();
      ctx.fillStyle = C.parchment;
      ctx.font = '700 11px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GUARD', cx, cy + 42);
    }
    drawUnit(ctx, u.kind, cx, cy + bob, 1, u.flash > 0, G.time);
    if (u.hp > 0) {
      drawHpBar(ctx, u, cx, cy - 46);
      // name under the bar for wardens, species for sprites
      ctx.fillStyle = u.side === 'warden' ? C.parchment : C.muted;
      ctx.font = '600 11px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const nameY = u.y >= ROWS - 1 ? cy + 36 : cy + 42;
      ctx.fillText(u.side === 'warden' ? u.name : u.name.toUpperCase(), cx, nameY);
      if (u.side === 'sprite' && isLit(u.x, u.y)) {
        // Chip in the tile's top-left corner: never collides with the
        // unit below or its name.
        ctx.fillStyle = 'rgba(61,44,18,0.92)';
        ctx.fillRect(BOARD_X + u.x * TILE + 4, BOARD_Y + u.y * TILE + 4, 46, 15);
        ctx.fillStyle = C.amberSoft;
        ctx.font = '700 9.5px "Avenir Next", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('LIT −1 ATK', BOARD_X + u.x * TILE + 8, BOARD_Y + u.y * TILE + 15);
        ctx.textAlign = 'center';
      }
    }
    ctx.restore();
  }
}

function drawFx(ctx) {
  if (G.burstFx && G.burstFx.t > 0) {
    const { x, y, radius, t } = G.burstFx;
    const k = 1 - t / 0.55;
    ctx.strokeStyle = `rgba(242,200,121,${0.85 * (1 - k)})`;
    ctx.lineWidth = 4 - k * 2;
    ctx.beginPath();
    ctx.arc(tileCX(x), tileCY(y), (radius * TILE + 30) * (0.35 + k * 0.75), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of G.particles) {
    const a = Math.max(0, 1 - p.t / p.life);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(tileCX(p.x), tileCY(p.y) - 8, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of G.floats) {
    const rise = f.t * 46;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = '800 21px "Avenir Next", system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8,13,22,0.9)';
    const fx = tileCX(f.x);
    const fy = tileCY(f.y) - 34 - rise;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}

export function drawBoard(ctx) {
  // board frame + coordinate letters for callouts in the log
  ctx.fillStyle = '#0a101c';
  ctx.fillRect(BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20);
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(BOARD_X - 10.5, BOARD_Y - 10.5, COLS * TILE + 21, ROWS * TILE + 21);
  ctx.fillStyle = C.faint;
  ctx.font = '600 11px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let x = 0; x < COLS; x++) ctx.fillText('ABCDEFG'[x], tileCX(x), BOARD_Y + ROWS * TILE + 19);
  for (let y = 0; y < ROWS; y++) ctx.fillText(String(y + 1), BOARD_X - 18, tileCY(y) + 4);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTile(ctx, x, y);
  }
  drawReachable(ctx);
  drawTargeting(ctx);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) if (isObstacle(x, y)) drawObstacle(ctx, x, y);
  }
  drawGate(ctx);
  drawIntents(ctx);
  drawUnits(ctx);
  drawFx(ctx);

  // keyboard cursor
  if (G.mode === 'play' && G.cursor) {
    brackets(ctx, G.cursor.x, G.cursor.y, 'rgba(233,223,201,0.85)', 2);
  }
}
