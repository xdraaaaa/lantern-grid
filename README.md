# lantern-grid

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xdraaaaa/lantern-grid/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xdraaaaa/lantern-grid/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Lantern Grid** — a turn-based squad tactics game on a lantern-lit 7x7
grid. Three wardens hold a shrine gate against five waves of shadow
sprites: Bram the blade, Sera the lantern-keeper, Wren the archer.
Activations interleave by initiative on a turn-order rail, and every
enemy move is telegraphed before it happens — a red dashed line to its
target, brackets on the tile it will hit, the exact damage it will deal.
Move on lit reachable tiles (honest BFS, blocked by units and stone),
then Strike, Lantern Burst (lights tiles for two rounds, +2 against
sprites standing in light), Guard (+2 armour, counters adjacent
attackers) or Wait — with undo until you act. Sprites in lantern light
hit softer and burn brighter; high ground deals +1. Skitters are fast
and frail, brutes slow and tanky and hungry for the gate, spitters
snipe from range 3. Between encounters, draft 1 of 3 boons with exact
numbers. If the gate falls or the squad wipes, the night wins. Score
counts encounters, gate HP, pace against par, and wardens standing;
your best run persists.

- **Click / tap** — move on a lit tile, click a sprite to strike it,
  Burst then a tile to light it
- **WASD / arrows + Enter** — keyboard cursor · **1–4** Strike / Burst /
  Guard / Wait · **U** undo move · **Tab** inspect wardens
- **Space** end turn · **Esc / H** pause & help · **M** mute · **F** fullscreen

Everything is generated in code: wardens, sprites, gate and stonework
drawn on canvas; every sound synthesized with WebAudio. No libraries,
no assets, no network requests.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080 — or open `game/index.html` in desktop
Chrome. Add `?seed=42` for a reproducible draft, or
`?shot=cover|intent|draft|late` to stage the four screenshot states.
The entry program is `main.ts` (Node 22, standard library only): it
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## Files

- `game/index.html` + `game/styles.css` — page shell, full-bleed canvas
- `game/js/main.js` — boot, frame loop, screenshot staging, test hooks
- `game/js/state.js` — shared state, seeded random, unit definitions
- `game/js/encounters.js` — five hand-made encounters, upgrade draft pool
- `game/js/board.js` — terrain, BFS movement, sprite pathfinding
- `game/js/units.js` — warden and sprite silhouettes, drawn in code
- `game/js/ai.js` — sprite targeting and the telegraphed intent plan
- `game/js/actions.js` — strike, lantern burst, guard, gate damage
- `game/js/flow.js` — run/encounter flow, initiative queue, endings, draft
- `game/js/render.js` — board, gate, telegraphs, units, effects
- `game/js/hud.js` — top bar, turn rail, side panel, overlays
- `game/js/input.js` — mouse, touch and keyboard verbs
- `game/js/audio.js` — WebAudio blips, gesture-guarded
- `screenshots/` — four real renders: mid-battle cover, enemy intent,
  upgrade draft, final encounter
- `vendor/makefun-game.ts` — copied from the kit unchanged

---

