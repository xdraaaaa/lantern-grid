// Lantern Grid — input: mouse/touch click-to-move-and-act, WASD cursor,
// 1-4 actions, Tab inspect, Space end turn, Esc pause, M mute, F full.
//
// Clicking is forgiving on purpose: click a lit tile to move, click a
// sprite in strike range to strike it, click Burst then a tile to light
// it. The keyboard mirrors the same verbs so the whole game is playable
// without a mouse.

import { G, active, wardens, unitAt, COLS, ROWS } from './state.js';
import { tileAtPixel } from './render.js';
import {
  startRun, playerMove, playerUndoMove, playerStrike, playerBurst,
  playerGuard, playerWait, chooseDraft,
} from './flow.js';
import { ensureAudio, sfx } from './audio.js';

function pressButton(id) {
  switch (id) {
    case 'begin':
    case 'again':
    case 'restart':
      startRun();
      sfx.draft();
      return true;
    case 'resume':
      G.mode = G.prevMode === 'pause' ? 'play' : G.prevMode;
      return true;
    case 'strike':
      G.mode2 = G.mode2 === 'strike' ? 'move' : 'strike';
      sfx.select();
      return true;
    case 'burst':
      G.mode2 = G.mode2 === 'burst' ? 'move' : 'burst';
      sfx.select();
      return true;
    case 'guard':
      return playerGuard();
    case 'wait':
    case 'endturn':
      return playerWait();
    case 'undo':
      return playerUndoMove();
    default:
      if (id.startsWith('draft')) return chooseDraft(Number(id.slice(5)));
      return false;
  }
}

function clickTile(x, y) {
  if (G.mode !== 'play' || G.busy) return;
  const u = active();
  if (!u || u.side !== 'warden') return;
  G.cursor = { x, y };
  const target = unitAt(x, y);
  if (G.mode2 === 'burst') {
    if (playerBurst(x, y)) return;
    // A sprite in strike range is still strikeable from burst mode:
    // never trap the player in a mode that refuses every click.
    if (target && target.side === 'sprite' && playerStrike(target)) return;
    sfx.denied();
    return;
  }
  if (target && target.side === 'sprite') {
    if (playerStrike(target)) return;
    // Out of strike range: if Burst can reach the tile, offer it.
    G.mode2 = 'burst';
    sfx.denied();
    return;
  }
  if (target && target.side === 'warden') {
    G.inspectId = target.id;
    sfx.select();
    return;
  }
  if (playerMove(x, y)) return;
  sfx.denied();
}

export function initInput(canvas) {
  const toGame = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * 1280;
    const py = ((ev.clientY - rect.top) / rect.height) * 720;
    return { x: px, y: py };
  };

  canvas.addEventListener('pointermove', (ev) => {
    const p = toGame(ev);
    G.mouse = p;
    G.hover = tileAtPixel(p.x, p.y);
  });
  canvas.addEventListener('pointerleave', () => {
    G.mouse = null;
    G.hover = null;
  });
  canvas.addEventListener('pointerdown', (ev) => {
    ensureAudio();
    const p = toGame(ev);
    G.mouse = p;
    const btn = (G.buttons || []).find((b) => b.enabled &&
      p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (btn) {
      pressButton(btn.id);
      return;
    }
    const tile = tileAtPixel(p.x, p.y);
    if (tile) clickTile(tile.x, tile.y);
  });

  window.addEventListener('keydown', (ev) => {
    ensureAudio();
    const k = ev.key;
    if (k === 'm' || k === 'M') {
      G.muted = !G.muted;
      return;
    }
    if (k === 'f' || k === 'F') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen().catch(() => {});
      return;
    }
    if (G.mode === 'title' || G.mode === 'victory' || G.mode === 'defeat') {
      if (k === 'Enter' || k === ' ') {
        ev.preventDefault();
        pressButton('begin');
      }
      return;
    }
    if (G.mode === 'draft') {
      if (k >= '1' && k <= '3') chooseDraft(Number(k) - 1);
      return;
    }
    if (k === 'Escape' || k === 'h' || k === 'H') {
      if (G.mode === 'pause') G.mode = 'play';
      else if (G.mode2 !== 'move') G.mode2 = 'move';
      else {
        G.prevMode = G.mode;
        G.mode = 'pause';
      }
      return;
    }
    if (G.mode !== 'play') return;

    const moves = {
      w: [0, -1], W: [0, -1], ArrowUp: [0, -1],
      s: [0, 1], S: [0, 1], ArrowDown: [0, 1],
      a: [-1, 0], A: [-1, 0], ArrowLeft: [-1, 0],
      d: [1, 0], D: [1, 0], ArrowRight: [1, 0],
    };
    if (moves[k]) {
      ev.preventDefault();
      const [dx, dy] = moves[k];
      G.cursor = {
        x: Math.max(0, Math.min(COLS - 1, G.cursor.x + dx)),
        y: Math.max(0, Math.min(ROWS - 1, G.cursor.y + dy)),
      };
      G.hover = null;
      return;
    }
    switch (k) {
      case 'Enter':
        clickTile(G.cursor.x, G.cursor.y);
        break;
      case ' ':
        ev.preventDefault();
        playerWait();
        break;
      case '1': pressButton('strike'); break;
      case '2': pressButton('burst'); break;
      case '3': case 'g': case 'G': pressButton('guard'); break;
      case '4': pressButton('wait'); break;
      case 'u': case 'U': playerUndoMove(); break;
      case 'Tab': {
        ev.preventDefault();
        const ws = wardens();
        if (!ws.length) break;
        const idx = ws.findIndex((u) => u.id === G.inspectId);
        const next = ws[(idx + 1) % ws.length];
        G.inspectId = next.id;
        G.cursor = { x: next.x, y: next.y };
        sfx.select();
        break;
      }
      default:
        break;
    }
  });
}
