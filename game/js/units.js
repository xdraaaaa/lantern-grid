// Lantern Grid — unit silhouettes, drawn entirely in code.
//
// Wardens are warm parchment-and-amber figures with a job you can read
// from the silhouette alone: Bram's diagonal sword, Sera's lantern on a
// staff, Wren's drawn bow. Sprites are charcoal masses with muted-red
// eyes: the skitter low on six legs, the brute horned and huge, the
// spitter a bulging sac with a snout. A soft ellipse grounds each unit;
// HP is drawn by the renderer as a bar plus pips above the head.

import { C } from './state.js';

function shadow(ctx, cx, cy, rx) {
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, rx * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

function cloak(ctx, cx, baseY, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.quadraticCurveTo(cx + w, baseY - h * 0.55, cx + w * 0.82, baseY);
  ctx.lineTo(cx - w * 0.82, baseY);
  ctx.quadraticCurveTo(cx - w, baseY - h * 0.55, cx, baseY - h);
  ctx.fill();
}

function head(ctx, cx, cy, r, skin) {
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlade(ctx, cx, cy, s, flash) {
  shadow(ctx, cx, cy + 26 * s, 20 * s);
  cloak(ctx, cx, cy + 26 * s, 19 * s, 46 * s, flash ? '#f4e3c2' : '#7a4a2b');
  // amber scarf
  ctx.fillStyle = C.amber;
  ctx.beginPath();
  ctx.moveTo(cx - 9 * s, cy - 12 * s);
  ctx.lineTo(cx + 10 * s, cy - 12 * s);
  ctx.lineTo(cx + 4 * s, cy - 2 * s);
  ctx.lineTo(cx - 5 * s, cy - 2 * s);
  ctx.closePath();
  ctx.fill();
  head(ctx, cx, cy - 20 * s, 9.5 * s, flash ? '#fff' : '#e6c39a');
  // hood rim
  ctx.strokeStyle = '#5d3820';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.arc(cx, cy - 20 * s, 10.5 * s, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  // sword, diagonal, point up-right
  ctx.strokeStyle = flash ? '#fff' : '#cfd8e4';
  ctx.lineWidth = 4.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 12 * s, cy + 8 * s);
  ctx.lineTo(cx + 30 * s, cy - 22 * s);
  ctx.stroke();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(cx + 8 * s, cy + 2 * s);
  ctx.lineTo(cx + 16 * s, cy + 12 * s);
  ctx.stroke();
  // belt
  ctx.fillStyle = '#4a2d18';
  ctx.fillRect(cx - 13 * s, cy + 10 * s, 26 * s, 4.5 * s);
}

function drawKeeper(ctx, cx, cy, s, flash, time) {
  shadow(ctx, cx, cy + 26 * s, 19 * s);
  cloak(ctx, cx, cy + 26 * s, 18 * s, 48 * s, flash ? '#f4e3c2' : '#8a5a24');
  // robe trim
  ctx.strokeStyle = C.amberSoft;
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8 * s);
  ctx.lineTo(cx, cy + 24 * s);
  ctx.stroke();
  head(ctx, cx, cy - 21 * s, 9 * s, flash ? '#fff' : '#eecfa8');
  // hair bun
  ctx.fillStyle = '#3c2a1a';
  ctx.beginPath();
  ctx.arc(cx, cy - 30 * s, 5.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - 23 * s, 9.5 * s, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineWidth = 5 * s;
  ctx.strokeStyle = '#3c2a1a';
  ctx.stroke();
  // staff with the lantern — the one warm glow a unit may carry
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 3.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 17 * s, cy + 26 * s);
  ctx.lineTo(cx + 17 * s, cy - 26 * s);
  ctx.stroke();
  const flick = 0.85 + Math.sin(time * 7 + cx) * 0.15;
  const glow = ctx.createRadialGradient(cx + 17 * s, cy - 18 * s, 2, cx + 17 * s, cy - 18 * s, 26 * s * flick);
  glow.addColorStop(0, 'rgba(242,200,121,0.55)');
  glow.addColorStop(1, 'rgba(242,200,121,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx + 17 * s, cy - 18 * s, 26 * s * flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2114';
  ctx.fillRect(cx + 11 * s, cy - 27 * s, 12 * s, 3.5 * s);
  ctx.fillRect(cx + 11 * s, cy - 10 * s, 12 * s, 3.5 * s);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(cx + 12.5 * s, cy - 23.5 * s, 9 * s, 13.5 * s);
  ctx.fillStyle = '#fff3d0';
  ctx.fillRect(cx + 15 * s, cy - 20 * s, 4 * s, 7 * s);
}

function drawArcher(ctx, cx, cy, s, flash) {
  shadow(ctx, cx, cy + 26 * s, 18 * s);
  cloak(ctx, cx, cy + 26 * s, 16 * s, 44 * s, flash ? '#f4e3c2' : '#4f5d3a');
  ctx.fillStyle = C.amber;
  ctx.fillRect(cx - 10 * s, cy - 13 * s, 20 * s, 4 * s); // headband
  head(ctx, cx, cy - 19 * s, 9 * s, flash ? '#fff' : '#dfb98e');
  // hood point
  ctx.fillStyle = '#3d4a2c';
  ctx.beginPath();
  ctx.moveTo(cx - 10 * s, cy - 24 * s);
  ctx.quadraticCurveTo(cx, cy - 38 * s, cx + 12 * s, cy - 26 * s);
  ctx.quadraticCurveTo(cx, cy - 20 * s, cx - 10 * s, cy - 24 * s);
  ctx.fill();
  // quiver
  ctx.save();
  ctx.translate(cx - 13 * s, cy + 2 * s);
  ctx.rotate(0.5);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(-3.5 * s, -12 * s, 7 * s, 22 * s);
  ctx.strokeStyle = '#cfd8e4';
  ctx.lineWidth = 2 * s;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 2.4 * s, -12 * s);
    ctx.lineTo(i * 3.4 * s, -20 * s);
    ctx.stroke();
  }
  ctx.restore();
  // bow, drawn, aimed east
  ctx.strokeStyle = '#8a6238';
  ctx.lineWidth = 3.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx + 6 * s, cy - 2 * s, 21 * s, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();
  const bx = cx + 6 * s + Math.cos(Math.PI * 0.42) * 21 * s;
  const by = Math.sin(Math.PI * 0.42) * 21 * s;
  ctx.strokeStyle = 'rgba(233,223,201,0.85)';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(bx, cy - 2 * s - by);
  ctx.lineTo(cx + 10 * s, cy - 2 * s);
  ctx.lineTo(bx, cy - 2 * s + by);
  ctx.stroke();
  ctx.strokeStyle = '#e9dfc9';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx + 10 * s, cy - 2 * s);
  ctx.lineTo(cx + 32 * s, cy - 2 * s);
  ctx.stroke();
  ctx.fillStyle = '#cfd8e4';
  ctx.beginPath();
  ctx.moveTo(cx + 36 * s, cy - 2 * s);
  ctx.lineTo(cx + 30 * s, cy - 5 * s);
  ctx.lineTo(cx + 30 * s, cy + 1 * s);
  ctx.closePath();
  ctx.fill();
}

function eyes(ctx, cx, cy, s, gap, r) {
  ctx.fillStyle = '#e0574f';
  ctx.beginPath();
  ctx.arc(cx - gap * s, cy, r * s, 0, Math.PI * 2);
  ctx.arc(cx + gap * s, cy, r * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(224,87,79,0.25)';
  ctx.beginPath();
  ctx.arc(cx - gap * s, cy, r * 2.4 * s, 0, Math.PI * 2);
  ctx.arc(cx + gap * s, cy, r * 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawSkitter(ctx, cx, cy, s, flash, time) {
  shadow(ctx, cx, cy + 22 * s, 22 * s);
  // six legs, mid-scuttle
  ctx.strokeStyle = flash ? '#8d86a8' : '#17141f';
  ctx.lineWidth = 3.4 * s;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const wob = Math.sin(time * 9 + i * 2.1 + cx) * 2.4 * s;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 8 * s, cy + (2 + i * 6) * s);
      ctx.lineTo(cx + side * 20 * s, cy + (-4 + i * 7) * s + wob);
      ctx.lineTo(cx + side * 25 * s, cy + (10 + i * 6) * s);
      ctx.stroke();
    }
  }
  // low body
  ctx.fillStyle = flash ? '#6d6690' : C.shadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6 * s, 17 * s, 12.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.shadowEdge;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  // back spines
  ctx.fillStyle = flash ? '#8d86a8' : '#322c46';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 8 * s - 3.5 * s, cy - 3 * s);
    ctx.lineTo(cx + i * 8 * s, cy - 13 * s);
    ctx.lineTo(cx + i * 8 * s + 3.5 * s, cy - 3 * s);
    ctx.closePath();
    ctx.fill();
  }
  eyes(ctx, cx - 3 * s, cy + 3 * s, s, 5, 2.4);
}

function drawBrute(ctx, cx, cy, s, flash) {
  shadow(ctx, cx, cy + 28 * s, 26 * s);
  // massive torso
  ctx.fillStyle = flash ? '#6d6690' : '#1d1a29';
  ctx.beginPath();
  ctx.moveTo(cx - 24 * s, cy + 28 * s);
  ctx.quadraticCurveTo(cx - 27 * s, cy - 12 * s, cx - 13 * s, cy - 22 * s);
  ctx.lineTo(cx + 13 * s, cy - 22 * s);
  ctx.quadraticCurveTo(cx + 27 * s, cy - 12 * s, cx + 24 * s, cy + 28 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.shadowEdge;
  ctx.lineWidth = 2.2 * s;
  ctx.stroke();
  // arms like tree trunks
  ctx.fillStyle = flash ? '#5d5680' : '#17141f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 25 * s, cy + 10 * s, 7.5 * s, 17 * s, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
    // claws
    ctx.strokeStyle = '#9a93b8';
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 25 * s + i * 4 * s, cy + 25 * s);
      ctx.lineTo(cx + side * 25 * s + i * 5.5 * s, cy + 31 * s);
      ctx.stroke();
    }
  }
  // head sunk between shoulders, horns
  ctx.fillStyle = flash ? '#7d76a0' : '#262136';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 18 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8b0d0';
  ctx.lineWidth = 4 * s;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 10 * s, cy - 24 * s);
    ctx.quadraticCurveTo(cx + side * 22 * s, cy - 30 * s, cx + side * 20 * s, cy - 40 * s);
    ctx.stroke();
  }
  eyes(ctx, cx, cy - 18 * s, s, 4.6, 2.6);
  // chest cracks, faint ember
  ctx.strokeStyle = 'rgba(224,87,79,0.5)';
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, cy - 2 * s);
  ctx.lineTo(cx, cy + 6 * s);
  ctx.lineTo(cx + 5 * s, cy + 1 * s);
  ctx.moveTo(cx, cy + 6 * s);
  ctx.lineTo(cx - 2 * s, cy + 14 * s);
  ctx.stroke();
}

function drawSpitter(ctx, cx, cy, s, flash, time) {
  shadow(ctx, cx, cy + 24 * s, 20 * s);
  // squat legs
  ctx.fillStyle = flash ? '#5d5680' : '#17141f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 12 * s, cy + 20 * s, 7 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // bulging sac body
  const pulse = 1 + Math.sin(time * 3.2 + cx) * 0.03;
  ctx.fillStyle = flash ? '#6d6690' : '#221e31';
  ctx.beginPath();
  ctx.ellipse(cx - 2 * s, cy + 2 * s, 17 * s * pulse, 20 * s * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.shadowEdge;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  // glowing throat sac
  ctx.fillStyle = 'rgba(127,174,109,0.75)';
  ctx.beginPath();
  ctx.ellipse(cx - 4 * s, cy + 8 * s, 8.5 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,230,160,0.8)';
  ctx.beginPath();
  ctx.ellipse(cx - 6 * s, cy + 4 * s, 3.6 * s, 4.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // snout aimed west, toward the gate
  ctx.fillStyle = flash ? '#7d76a0' : '#2c2742';
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, cy - 12 * s);
  ctx.lineTo(cx - 27 * s, cy - 7 * s);
  ctx.lineTo(cx - 12 * s, cy - 1 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8d68f';
  ctx.beginPath();
  ctx.arc(cx - 26 * s, cy - 7 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  eyes(ctx, cx - 2 * s, cy - 15 * s, s, 5, 2.5);
  // dorsal nubs
  ctx.fillStyle = '#322c46';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx + (8 - i * 2) * s, cy + (-14 + i * 9) * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

const DRAWERS = {
  blade: drawBlade,
  keeper: drawKeeper,
  archer: drawArcher,
  skitter: drawSkitter,
  brute: drawBrute,
  spitter: drawSpitter,
};

// Draw a unit centred on (cx, cy); s=1 fits an 80px tile.
export function drawUnit(ctx, kind, cx, cy, s, flash, time) {
  const fn = DRAWERS[kind];
  if (fn) fn(ctx, cx, cy, s, flash, time || 0);
}
