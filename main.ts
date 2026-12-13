// Lantern Grid — entry program (Node 22, standard library only).
//
// The game is the static site in game/: index.html plus plain ES modules,
// no libraries, no network requests, every unit and sound generated in
// code. This program hands it in: it copies game/ and screenshots/ beside
// this file into the output directory (MAKEFUN_OUTPUT_DIR, else /output)
// and writes dossier.json there with the vendored make.fun library, so the
// judge reads the same summary the site will. Output is deterministic —
// two runs produce identical bytes — because nothing here reads a clock
// or a random source, and /output itself is never removed.
//
// Screenshots are named so the cover sorts first: 01-cover (mid-battle,
// reachable tiles and telegraphs lit), 02-intent (the shadow moves),
// 03-draft (choose one boon), 04-late (the final encounter, burst aimed).
//
// Try it locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        # then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for a game entry: at most four screenshots of at most
// 256 KiB each, a bounded game/ tree, and a text budget for the dossier.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
} else {
  console.error('lantern-grid: no screenshots/ beside main.ts — the dossier will be refused');
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`lantern-grid: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from us, so say plainly, here, why the
  // dossier was refused; a local run is where this gets read and fixed.
  console.error(`lantern-grid: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
