// Lantern Grid — HUD and overlays: top bar, turn-order rail, side
// panel (unit card, actions, enemy intent, battle log), and the title,
// draft, victory, defeat and pause screens.
//
// Buttons are registered into G.buttons as they are drawn, so input hit
// -testing always matches what is on screen this frame. One accent
// (amber), solid panels, tabular numbers, no pills: actions are squared
// slabs with a key number, the way a tactics board should feel.

import {
  G, C, W, H, SERIF, SANS, active, byId, wardens, sprites,
} from './state.js';
import { ENCOUNTERS, UPGRADES } from './encounters.js';
import { drawUnit } from './units.js';
import { computeScore } from './flow.js';

const PANEL_X = 652;
const PANEL_W = 572;

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = C.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function button(ctx, id, x, y, w, h, label, sub, opts) {
  const o = opts || {};
  const enabled = o.enabled !== false;
  const hovered = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w &&
    G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = o.selected ? '#3d2c12' : hovered && enabled ? '#1b2940' : '#16233a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = o.selected ? C.amber : enabled ? '#33496e' : '#22304a';
  ctx.lineWidth = o.selected ? 2.2 : 1.4;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textAlign = o.center ? 'center' : 'left';
  if (o.key) {
    ctx.fillStyle = enabled ? C.amber : C.faint;
    ctx.font = '800 13px ' + SANS;
    ctx.fillText(o.key, x + 12, y + 22);
  }
  ctx.fillStyle = enabled ? C.parchment : C.faint;
  ctx.font = '700 16px ' + SANS;
  ctx.fillText(label, o.center ? x + w / 2 : x + (o.key ? 34 : 14), y + 23);
  if (sub) {
    ctx.fillStyle = enabled ? C.muted : C.faint;
    ctx.font = '500 12.5px ' + SANS;
    ctx.fillText(sub, o.center ? x + w / 2 : x + (o.key ? 34 : 14), y + h - 11);
  }
  ctx.textAlign = 'left';
  G.buttons.push({ id, x, y, w, h, enabled });
}

export function drawBackground(ctx) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, H);
  // sparse stars + drifting fireflies, deterministic positions
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 137.5) % W);
    const sy = ((i * 89.3) % 300);
    ctx.globalAlpha = 0.16 + ((i * 7) % 10) / 34;
    ctx.fillStyle = C.parchment;
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 16; i++) {
    const fx = (i * 211 + Math.sin(G.time * 0.4 + i * 2.4) * 26) % W;
    const fy = 90 + ((i * 67) % 560) + Math.cos(G.time * 0.55 + i) * 12;
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(G.time * 2 + i * 1.9);
    ctx.fillStyle = C.amberSoft;
    ctx.beginPath();
    ctx.arc(fx, fy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx) {
  ctx.fillStyle = '#0a101c';
  ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = C.panelEdge;
  ctx.fillRect(0, 58, W, 1.4);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.amber;
  ctx.font = '700 25px ' + SERIF;
  ctx.fillText('Lantern Grid', 28, 38);
  ctx.fillStyle = C.muted;
  ctx.font = '500 13px ' + SANS;
  ctx.fillText('hold the shrine gate', 196, 38);

  const enc = ENCOUNTERS[G.encounter];
  ctx.textAlign = 'center';
  ctx.fillStyle = C.parchment;
  ctx.font = '700 16px ' + SANS;
  ctx.fillText(`Encounter ${G.encounter + 1}/5 · ${enc.name}`, 560, 27);
  ctx.fillStyle = C.muted;
  ctx.font = '500 12.5px ' + SANS;
  ctx.fillText(`Round ${G.round} · par ${enc.par} · ${sprites().length} sprites left`, 560, 47);

  // gate HP, always visible: it is a lose condition
  const gx = 800;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.muted;
  ctx.font = '700 11px ' + SANS;
  ctx.fillText('SHRINE GATE', gx, 22);
  ctx.fillStyle = '#2a3448';
  ctx.fillRect(gx, 28, 150, 12);
  const frac = Math.max(0, G.gateHp / G.gateMax);
  ctx.fillStyle = frac > 0.35 ? C.amber : C.danger;
  ctx.fillRect(gx, 28, 150 * frac, 12);
  ctx.strokeStyle = C.panelEdge;
  ctx.strokeRect(gx + 0.5, 28.5, 149, 11);
  ctx.fillStyle = C.parchment;
  ctx.font = '800 15px ' + SANS;
  ctx.fillText(`${G.gateHp}/${G.gateMax}`, gx + 158, 39);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.muted;
  ctx.font = '700 11px ' + SANS;
  ctx.fillText('SCORE', 1112, 22);
  ctx.fillStyle = C.parchment;
  ctx.font = '800 17px ' + SANS;
  ctx.fillText(String(computeScore()), 1112, 42);
  ctx.fillStyle = C.muted;
  ctx.font = '700 11px ' + SANS;
  ctx.fillText(G.muted ? 'MUTED · M' : 'SOUND · M', 1248, 22);
  ctx.fillText('HELP · H', 1248, 42);
}

// The initiative rail: every living unit in activation order, current
// first and ringed, wardens warm, sprites dark with red eyes.
function drawRail(ctx) {
  const y = 70;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.faint;
  ctx.font = '800 11px ' + SANS;
  ctx.fillText('TURN ORDER', 28, y + 30);
  const order = G.queue.map(byId).filter(Boolean);
  const done = G.units.filter((u) => u.hp > 0 && !G.queue.includes(u.id));
  const all = [...order, ...done];
  let x = 118;
  all.forEach((u, i) => {
    const isActive = u.id === G.activeId;
    const isDone = i >= order.length;
    const w = 86;
    ctx.globalAlpha = isDone ? 0.42 : 1;
    ctx.fillStyle = isActive ? '#3d2c12' : '#131e2f';
    ctx.fillRect(x, y, w, 46);
    ctx.strokeStyle = isActive ? C.amber : u.side === 'warden' ? '#33496e' : '#3b3650';
    ctx.lineWidth = isActive ? 2.4 : 1.4;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 45);
    drawUnit(ctx, u.kind, x + 24, y + 24, 0.52, false, G.time);
    ctx.fillStyle = C.parchment;
    ctx.font = '700 12px ' + SANS;
    ctx.fillText(u.name, x + 44, y + 20);
    ctx.fillStyle = u.hp / u.maxHp > 0.35 ? C.muted : C.dangerSoft;
    ctx.font = '600 11.5px ' + SANS;
    ctx.fillText(`${u.hp}/${u.maxHp} HP`, x + 44, y + 36);
    if (i < all.length - 1) {
      ctx.fillStyle = C.faint;
      ctx.font = '700 14px ' + SANS;
      ctx.fillText('›', x + w + 3, y + 29);
    }
    ctx.globalAlpha = 1;
    x += w + 16;
  });
}

function drawUnitCard(ctx) {
  const u = byId(G.inspectId) || active() || wardens()[0];
  const x = PANEL_X;
  const y = 128;
  panel(ctx, x, y, PANEL_W, 118);
  if (!u) return;
  const isActive = u.id === G.activeId;
  // portrait well
  ctx.fillStyle = '#0d1626';
  ctx.fillRect(x + 14, y + 14, 90, 90);
  ctx.strokeStyle = isActive ? C.amber : C.panelEdge;
  ctx.lineWidth = isActive ? 2.2 : 1.4;
  ctx.strokeRect(x + 14.5, y + 14.5, 89, 89);
  drawUnit(ctx, u.kind, x + 59, y + 60, 1.05, false, G.time);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.parchment;
  ctx.font = '700 24px ' + SERIF;
  ctx.fillText(u.name, x + 122, y + 40);
  ctx.fillStyle = C.amber;
  ctx.font = '700 12px ' + SANS;
  ctx.fillText(u.role.toUpperCase() + (isActive ? ' · ACTING NOW' : ''), x + 122, y + 60);
  // HP bar with numbers
  const bx = x + 122;
  const bw = 250;
  ctx.fillStyle = '#2a3448';
  ctx.fillRect(bx, y + 72, bw, 13);
  ctx.fillStyle = u.hp / u.maxHp > 0.35 ? C.amber : C.danger;
  ctx.fillRect(bx, y + 72, bw * Math.max(0, u.hp / u.maxHp), 13);
  ctx.strokeStyle = C.panelEdge;
  ctx.strokeRect(bx + 0.5, y + 72.5, bw - 1, 12);
  ctx.fillStyle = C.parchment;
  ctx.font = '800 14px ' + SANS;
  ctx.fillText(`HP ${u.hp}/${u.maxHp}`, bx + bw + 12, y + 84);
  // stat line, tabular and complete: nothing hidden behind hover
  ctx.fillStyle = C.muted;
  ctx.font = '600 13.5px ' + SANS;
  const stats = `Move ${u.move} · Strike ${u.strike} (range ${u.strikeRange}) · ` +
    `Burst ${u.burst} (range ${u.burstRange}, radius ${u.burstRadius})` +
    (u.burstCd > 0 ? ` · burst in ${u.burstCd}` : '') +
    (u.guard ? ' · GUARDING +2' : '');
  ctx.fillText(stats, x + 122, y + 106);
  if (G.upgradesTaken.length) {
    ctx.textAlign = 'right';
    ctx.fillStyle = C.faint;
    ctx.font = '600 11.5px ' + SANS;
    const names = G.upgradesTaken.map((id) => {
      const up = UPGRADES.find((o) => o.id === id);
      return up ? up.title : id;
    });
    ctx.fillText('Drafted: ' + names.join(' · '), x + PANEL_W - 14, y + 24);
    ctx.textAlign = 'left';
  }
}

function drawActions(ctx) {
  const u = active();
  const mine = u && u.side === 'warden' && G.mode === 'play' && !G.busy;
  const x = PANEL_X;
  const y = 258;
  const bw = (PANEL_W - 12) / 2;
  const bh = 62;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.faint;
  ctx.font = '800 11px ' + SANS;
  ctx.fillText(mine
    ? (u.moved ? 'MOVED — NOW ACT, OR UNDO THE MOVE' : 'CLICK A LIT TILE TO MOVE, THEN ACT')
    : 'THE SHADOW MOVES — WATCH THE RED TELEGRAPHS', x, y - 8);
  button(ctx, 'strike', x, y, bw, bh, 'Strike',
    u ? `${u.strike} dmg · range ${u.strikeRange}${u.kind === 'archer' ? ' · arrows fly far' : ''}` : '',
    { key: '1', enabled: mine, selected: G.mode2 === 'strike' });
  button(ctx, 'burst', x + bw + 12, y, bw, bh, 'Lantern Burst',
    u ? (u.burstCd > 0 ? `cooling down · ${u.burstCd} rounds` : `${u.burst} dmg · lights tiles · +2 in light`) : '',
    { key: '2', enabled: mine && u.burstCd === 0, selected: G.mode2 === 'burst' });
  button(ctx, 'guard', x, y + bh + 10, bw, bh, 'Guard',
    '+2 armour · counter 2 adjacent', { key: '3', enabled: mine });
  button(ctx, 'wait', x + bw + 12, y + bh + 10, bw, bh, 'Wait',
    'end this warden\'s turn', { key: '4', enabled: mine });
  const uy = y + (bh + 10) * 2;
  button(ctx, 'undo', x, uy, bw, 44, 'Undo move', null,
    { key: 'U', enabled: mine && !!G.undo });
  button(ctx, 'endturn', x + bw + 12, uy, bw, 44, 'End turn', null,
    { key: '␣', enabled: mine });
}

function drawIntentPanel(ctx) {
  const x = PANEL_X;
  const y = 462;
  panel(ctx, x, y, PANEL_W, 122);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.dangerSoft;
  ctx.font = '800 11px ' + SANS;
  ctx.fillText('ENEMY INTENT — WHAT THE SPRITES WILL DO', x + 16, y + 24);
  const foes = sprites();
  ctx.font = '600 14px ' + SANS;
  if (!foes.length) {
    ctx.fillStyle = C.muted;
    ctx.fillText('The dark is quiet. For now.', x + 16, y + 52);
    return;
  }
  foes.slice(0, 3).forEach((s, i) => {
    const ly = y + 52 + i * 23;
    drawUnit(ctx, s.kind, x + 30, ly - 4, 0.4, false, G.time);
    ctx.fillStyle = C.parchment;
    const it = s.intent;
    const text = !it
      ? `${s.name} (${s.hp} HP) — acting now`
      : it.willAttack
        ? `${s.name} (${s.hp} HP)  →  hits ${it.targetName} for ${it.dmg}`
        : `${s.name} (${s.hp} HP)  →  closes on ${it.targetName}`;
    ctx.fillText(text, x + 56, ly);
    if (it && it.willAttack) {
      ctx.fillStyle = C.danger;
      ctx.font = '800 13px ' + SANS;
      ctx.textAlign = 'right';
      ctx.fillText('TELEGRAPHED', x + PANEL_W - 16, ly);
      ctx.textAlign = 'left';
      ctx.font = '600 14px ' + SANS;
    }
  });
  if (foes.length > 3) {
    ctx.fillStyle = C.faint;
    ctx.font = '600 12px ' + SANS;
    ctx.fillText(`+ ${foes.length - 3} more on the board — follow the red lines`, x + 56, y + 52 + 3 * 23);
  }
}

function drawLog(ctx) {
  const x = PANEL_X;
  const y = 602;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.faint;
  ctx.font = '800 11px ' + SANS;
  ctx.fillText('BATTLE LOG', x, y);
  ctx.font = '500 13.5px ' + SANS;
  G.log.slice(0, 4).forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.2;
    ctx.fillStyle = i === 0 ? C.parchment : C.muted;
    ctx.fillText('· ' + line, x, y + 21 + i * 18);
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.faint;
  ctx.font = '500 12px ' + SANS;
  ctx.fillText('Click / WASD+Enter move · 1–4 act · Tab inspect · Space end · Esc pause · M mute · F full', x, H - 14);
}

function drawBanner(ctx) {
  if (!G.banner || G.banner.t <= 0) return;
  const a = Math.min(1, G.banner.t / 0.5);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,13,22,0.82)';
  ctx.fillRect(0, 292, 640, 92);
  ctx.fillStyle = C.amber;
  ctx.fillRect(0, 292, 640, 2.4);
  ctx.fillRect(0, 381.6, 640, 2.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.parchment;
  ctx.font = '700 31px ' + SERIF;
  ctx.fillText(G.banner.text, 320, 336);
  ctx.fillStyle = C.amberSoft;
  ctx.font = '600 15px ' + SANS;
  ctx.fillText(G.banner.sub || '', 320, 362);
  ctx.globalAlpha = 1;
}

// --- overlays --------------------------------------------------------------

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(6,10,17,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx) {
  dim(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.amber;
  ctx.font = '700 84px ' + SERIF;
  ctx.fillText('Lantern Grid', W / 2, 168);
  ctx.fillStyle = C.parchment;
  ctx.font = '500 19px ' + SANS;
  ctx.fillText('Three wardens. One shrine gate. Five waves of shadow sprites.', W / 2, 206);
  ctx.fillStyle = C.muted;
  ctx.font = '500 15px ' + SANS;
  ctx.fillText('Every enemy move is telegraphed in red before it happens — out-think the dark, tile by tile.', W / 2, 234);

  // the squad, introduced by silhouette and job
  const cards = [
    ['blade', 'Bram — Blade', 'Strike 4 · holds the front'],
    ['keeper', 'Sera — Keeper', 'Burst 4 · paints light'],
    ['archer', 'Wren — Archer', 'Strike 3 · range 3'],
  ];
  cards.forEach(([kind, name, line], i) => {
    const x = W / 2 - 330 + i * 228;
    panel(ctx, x, 268, 204, 168);
    drawUnit(ctx, kind, x + 102, 330, 1.25, false, G.time);
    ctx.fillStyle = C.parchment;
    ctx.font = '700 17px ' + SERIF;
    ctx.fillText(name, x + 102, 398);
    ctx.fillStyle = C.muted;
    ctx.font = '500 13px ' + SANS;
    ctx.fillText(line, x + 102, 420);
  });

  ctx.fillStyle = C.parchment;
  ctx.font = '500 15.5px ' + SANS;
  ctx.fillText('Move on lit tiles, then Strike, Lantern Burst, Guard or Wait. Sprites in lantern light hit softer', W / 2, 486);
  ctx.fillText('and burn brighter. High ground deals +1. If the gate falls or the squad wipes, the night wins.', W / 2, 510);

  const bx = W / 2 - 150;
  button(ctx, 'begin', bx, 544, 300, 64, 'Begin the watch', 'click or press Enter', { center: true });
  // centre the begin label (button() left-aligns)
  ctx.fillStyle = C.faint;
  ctx.font = '500 13px ' + SANS;
  ctx.fillText(G.best > 0 ? `Best run: ${G.best} · WASD + mouse · 1–4 actions · Tab inspect · M mute` :
    'WASD + mouse · 1–4 actions · Tab inspect · Space end turn · M mute · F fullscreen', W / 2, 646);
}

function drawDraft(ctx) {
  dim(ctx, 0.66);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.amber;
  ctx.font = '700 44px ' + SERIF;
  ctx.fillText('The wave breaks. Choose one boon.', W / 2, 150);
  ctx.fillStyle = C.muted;
  ctx.font = '500 16px ' + SANS;
  const next = ENCOUNTERS[G.encounter + 1];
  ctx.fillText(`Wardens mend +2 HP · next: Encounter ${G.encounter + 2} — ${next ? next.name : ''} · gate ${G.gateHp}/${G.gateMax}`, W / 2, 182);
  G.draftChoices.forEach((choice, i) => {
    const x = W / 2 - 402 + i * 276;
    const y = 224;
    const hovered = G.mouse && G.mouse.x >= x && G.mouse.x <= x + 252 &&
      G.mouse.y >= y && G.mouse.y <= y + 300;
    ctx.fillStyle = hovered ? '#1b2940' : C.panel;
    ctx.fillRect(x, y, 252, 300);
    ctx.strokeStyle = hovered ? C.amber : C.panelEdge;
    ctx.lineWidth = hovered ? 2.4 : 1.4;
    ctx.strokeRect(x + 0.5, y + 0.5, 251, 299);
    ctx.fillStyle = C.amber;
    ctx.font = '800 13px ' + SANS;
    ctx.fillText(choice.tag, x + 126, y + 44);
    ctx.fillStyle = C.parchment;
    ctx.font = '700 25px ' + SERIF;
    ctx.fillText(choice.title, x + 126, y + 82);
    // lantern glyph
    const ly = y + 140;
    const glow = ctx.createRadialGradient(x + 126, ly, 3, x + 126, ly, 44);
    glow.addColorStop(0, 'rgba(242,200,121,0.5)');
    glow.addColorStop(1, 'rgba(242,200,121,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x + 126, ly, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x + 114, ly - 17, 24, 34);
    ctx.fillStyle = '#2c2114';
    ctx.fillRect(x + 110, ly - 22, 32, 6);
    ctx.fillRect(x + 110, ly + 16, 32, 6);
    ctx.fillStyle = C.muted;
    ctx.font = '500 14.5px ' + SANS;
    wrapText(ctx, choice.text, x + 126, y + 208, 208, 20);
    ctx.fillStyle = C.faint;
    ctx.font = '700 13px ' + SANS;
    ctx.fillText('press ' + (i + 1), x + 126, y + 276);
    G.buttons.push({ id: 'draft' + i, x, y, w: 252, h: 300, enabled: true });
  });
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, ly);
      line = word;
      ly += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, ly);
}

function drawEnd(ctx, won) {
  dim(ctx, 0.7);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? C.amber : C.dangerSoft;
  ctx.font = '700 64px ' + SERIF;
  ctx.fillText(won ? 'Dawn holds.' : 'The light goes out.', W / 2, 196);
  ctx.fillStyle = C.parchment;
  ctx.font = '500 18px ' + SANS;
  ctx.fillText(won
    ? 'All five waves broken. The gate still stands, and the lanterns still burn.'
    : G.gateHp <= 0
      ? 'The shrine gate fell to the sprites.'
      : 'The wardens fell, and the dark took the grid.', W / 2, 236);
  // score ledger, ruled rows
  const rows = [
    ['Encounters cleared', `${G.encounter + (won ? 1 : 0)} / 5`],
    ['Gate HP remaining', `${G.gateHp} / ${G.gateMax}`],
    ['Rounds taken', String(G.totalRounds)],
    ['Wardens standing', wardens().map((u) => `${u.name} ${u.hp}`).join(' · ') || 'none'],
    ['Boons drafted', G.upgradesTaken.length
      ? G.upgradesTaken.map((id) => (UPGRADES.find((u) => u.id === id) || {}).title || id).join(' · ')
      : 'none'],
    ['Score', String(G.score)],
    ['Best run', String(Math.max(G.best, G.score))],
  ];
  const x = W / 2 - 260;
  let y = 282;
  rows.forEach(([label, value], i) => {
    const last = i >= rows.length - 2;
    ctx.fillStyle = last ? '#1b2940' : 'rgba(19,30,47,0.85)';
    ctx.fillRect(x, y, 520, 36);
    ctx.strokeStyle = C.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, 519, 35);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.muted;
    ctx.font = '600 14px ' + SANS;
    ctx.fillText(label, x + 18, y + 23);
    ctx.textAlign = 'right';
    ctx.fillStyle = last ? C.amberSoft : C.parchment;
    ctx.font = '800 16px ' + SANS;
    ctx.fillText(value, x + 502, y + 23);
    y += 40;
  });
  button(ctx, 'again', W / 2 - 150, y + 18, 300, 58, 'Stand watch again', 'click or press Enter', { center: true });
}

function drawPause(ctx) {
  dim(ctx, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.parchment;
  ctx.font = '700 44px ' + SERIF;
  ctx.fillText('Paused — the lanterns wait', W / 2, 210);
  ctx.fillStyle = C.muted;
  ctx.font = '500 16px ' + SANS;
  const lines = [
    'Click a lit tile to move the acting warden, then choose an action.',
    '1 Strike · 2 Lantern Burst (lights tiles, +2 vs sprites in light) · 3 Guard · 4 Wait',
    'Red lines are enemy intent: exactly who each sprite will hit, and for how much.',
    'Sprites standing in light deal −1 and take +1. High ground (+1) deals +1 damage.',
    'WASD/arrows move the cursor, Enter confirms, Tab inspects wardens, U undoes a move,',
    'Space ends the turn, Esc pauses, M mutes, F toggles fullscreen.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 262 + i * 30));
  button(ctx, 'resume', W / 2 - 130, 478, 260, 56, 'Resume', 'Esc', { center: true });
  button(ctx, 'restart', W / 2 - 130, 548, 260, 56, 'Restart the night', 'fresh squad, encounter 1', { center: true });
}

export function drawHud(ctx) {
  G.buttons = [];
  drawTopBar(ctx);
  drawRail(ctx);
  drawUnitCard(ctx);
  drawActions(ctx);
  drawIntentPanel(ctx);
  drawLog(ctx);
  drawBanner(ctx);
  if (G.mode === 'title') drawTitle(ctx);
  else if (G.mode === 'draft') drawDraft(ctx);
  else if (G.mode === 'victory') drawEnd(ctx, true);
  else if (G.mode === 'defeat') drawEnd(ctx, false);
  else if (G.mode === 'pause') drawPause(ctx);
}
