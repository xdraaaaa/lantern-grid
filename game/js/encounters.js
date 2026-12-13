// Lantern Grid — five hand-made encounters and the upgrade draft pool.
//
// Every layout is authored, not generated: the gate always sits on the
// west edge at (0,3), wardens deploy beside it, sprites pour in from the
// dark east. Terrain teaches one idea at a time — light first, then
// high ground, then chokepoints — before the last stand combines them.
//
// Legend: G gate · . floor · L lit floor · H high ground · # obstacle

export const ENCOUNTERS = [
  {
    name: 'First Embers',
    sub: 'Skitters test the light',
    par: 4,
    map: [
      '.......',
      '.....#.',
      '.L.....',
      'GL.....',
      '.L...#.',
      '.......',
      '....H..',
    ],
    wardens: [[1, 2], [1, 3], [1, 4]],
    sprites: [
      ['skitter', 6, 1], ['skitter', 6, 3], ['skitter', 6, 5],
    ],
  },
  {
    name: 'The Spitter\'s Perch',
    sub: 'Hold the high ground',
    par: 5,
    map: [
      '....#..',
      '..H....',
      '.L...#.',
      'GL..H..',
      '.L.....',
      '..#....',
      '....H..',
    ],
    wardens: [[1, 2], [1, 3], [2, 4]],
    sprites: [
      ['skitter', 6, 0], ['spitter', 6, 3], ['skitter', 5, 5], ['skitter', 6, 6],
    ],
  },
  {
    name: 'Brute at the Stones',
    sub: 'A wall of shadow, one gap',
    par: 6,
    map: [
      '...#...',
      '.L.#.H.',
      '...#...',
      'GL.....',
      '...#...',
      '.L.#...',
      '...#.H.',
    ],
    wardens: [[1, 2], [1, 3], [1, 4]],
    sprites: [
      ['brute', 6, 3], ['skitter', 6, 1], ['skitter', 6, 5], ['spitter', 5, 0],
    ],
  },
  {
    name: 'Crossfire Dusk',
    sub: 'Spitters on both flanks',
    par: 6,
    map: [
      '..H..#.',
      '.L.....',
      '....#..',
      'GL..H..',
      '....#..',
      '.L.....',
      '..H..#.',
    ],
    wardens: [[1, 1], [1, 3], [1, 5]],
    sprites: [
      ['spitter', 6, 0], ['spitter', 6, 6], ['skitter', 5, 2],
      ['skitter', 5, 4], ['brute', 6, 3],
    ],
  },
  {
    name: 'The Long Night',
    sub: 'Everything the dark has left',
    par: 8,
    map: [
      '.L.#.H.',
      '...#...',
      '.H...#.',
      'GL.....',
      '.H...#.',
      '...#...',
      '.L.#.H.',
    ],
    wardens: [[1, 2], [1, 3], [1, 4]],
    sprites: [
      ['brute', 6, 2], ['brute', 6, 4], ['spitter', 6, 0],
      ['spitter', 6, 6], ['skitter', 5, 3], ['skitter', 5, 1],
    ],
  },
];

// Between encounters the player drafts 1 of 3. Each upgrade names the
// exact number it changes — no vague "+power" — and stacks if taken
// again in a later draft.
export const UPGRADES = [
  { id: 'boots', title: 'Swift Boots', tag: 'MOVE +1',
    text: 'Every warden moves 1 tile further each activation.' },
  { id: 'vigor', title: 'Ember Vigor', tag: 'MAX HP +3',
    text: 'Every warden gains +3 max HP and heals 3 now.' },
  { id: 'wide', title: 'Wide Lantern', tag: 'BURST RADIUS +1',
    text: 'Lantern Burst lights and burns one tile wider.' },
  { id: 'bright', title: 'Bright Oil', tag: 'BURST DMG +1',
    text: 'Lantern Burst deals +1 damage to every sprite caught.' },
  { id: 'edge', title: 'Honed Edges', tag: 'STRIKE +1',
    text: 'Every warden\'s Strike deals +1 damage.' },
  { id: 'longbow', title: 'Longbow', tag: 'WREN RANGE +1',
    text: 'Wren strikes from 1 tile further away.' },
  { id: 'mend', title: 'Gatewright', tag: 'GATE +5 HP',
    text: 'Repair the shrine gate for 5 HP, above its old maximum.' },
  { id: 'riposte', title: 'Riposte Drill', tag: 'COUNTER +2',
    text: 'Guarding wardens counter adjacent attackers for +2.' },
  { id: 'haste', title: 'First Light', tag: 'SPEED +2',
    text: 'Wardens act earlier: +2 initiative for the whole squad.' },
];

export function applyUpgrade(id, G, wardensFn) {
  const ws = wardensFn();
  switch (id) {
    case 'boots': ws.forEach((u) => { u.move += 1; }); break;
    case 'vigor': ws.forEach((u) => { u.maxHp += 3; u.hp += 3; }); break;
    case 'wide': ws.forEach((u) => { u.burstRadius += 1; }); break;
    case 'bright': ws.forEach((u) => { u.burst += 1; }); break;
    case 'edge': ws.forEach((u) => { u.strike += 1; }); break;
    case 'longbow': ws.forEach((u) => { if (u.kind === 'archer') u.strikeRange += 1; }); break;
    case 'mend': G.gateMax += 5; G.gateHp += 5; break;
    case 'riposte': G.counterBonus = (G.counterBonus || 0) + 2; break;
    case 'haste': ws.forEach((u) => { u.speed += 2; }); break;
    default: break;
  }
  G.upgradesTaken.push(id);
}
