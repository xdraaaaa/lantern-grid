// Lantern Grid — WebAudio blips, synthesized, no assets.
//
// The AudioContext is created lazily on the first user gesture (click or
// key), never at page load, so the console stays clean and no autoplay
// policy warning appears. M toggles mute; the state lives in G.muted.

import { G } from './state.js';

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx || G.muted || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.5, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq, delay) {
  if (!ctx || G.muted || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  const gain = ctx.createGain();
  gain.gain.value = vol || 0.4;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.35); },
  move() { noise(0.09, 0.18, 500); tone(220, 0.08, 'sine', 0.15, 180); },
  strike() { noise(0.12, 0.5, 2400); tone(180, 0.14, 'square', 0.22, 70); },
  arrow() { noise(0.16, 0.3, 3200); tone(900, 0.12, 'sine', 0.12, 420); },
  burst() {
    tone(320, 0.35, 'sine', 0.5, 880);
    tone(640, 0.3, 'triangle', 0.3, 1320, 0.04);
    noise(0.25, 0.22, 1400);
  },
  hurt() { tone(140, 0.16, 'sawtooth', 0.28, 80); },
  gateHit() { tone(90, 0.3, 'sine', 0.7, 55); noise(0.2, 0.3, 300); },
  die() { tone(420, 0.4, 'triangle', 0.35, 60); noise(0.3, 0.2, 700); },
  guard() { tone(392, 0.12, 'triangle', 0.3); tone(523, 0.16, 'triangle', 0.3, null, 0.07); },
  spit() { tone(500, 0.18, 'sine', 0.25, 160); noise(0.12, 0.2, 1800); },
  draft() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.3, null, i * 0.09)); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.34, null, i * 0.13)); },
  defeat() { [330, 262, 196, 131].forEach((f, i) => tone(f, 0.42, 'triangle', 0.34, null, i * 0.17)); },
  denied() { tone(160, 0.12, 'square', 0.18, 120); },
};
