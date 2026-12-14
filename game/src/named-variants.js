// named-variants.js — generated named scale that is real in the data:
// 16 enemy affixes (class x affix = the foe you actually face, stats and
// all), and a battlefield generator: 8 named templates x 6 named terrain
// themes = 48 generated skirmish fields, each playable from the menu.

export const AFFIXES = [
  { id: 'ironhide', name: 'Ironhide', hp: 10, guard: 6, text: '+10 HP, +6 guard' },
  { id: 'swift', name: 'Swiftfoot', move: 2, speed: 3, text: '+2 move, acts early' },
  { id: 'veteran', name: 'Veteran', damage: 3, hit: 8, morale: 25, text: '+3 damage, +8 hit, brave' },
  { id: 'fanatic', name: 'Fanatic', morale: 60, damage: 2, text: 'morale 60 higher — hard to rout' },
  { id: 'coward', name: 'Skittish', morale: -30, move: 1, text: 'morale -30 — routs if flanked' },
  { id: 'bulky', name: 'Bulky', hp: 16, move: -1, text: '+16 HP, -1 move' },
  { id: 'deadeye', name: 'Deadeye', hit: 14, text: '+14 hit chance' },
  { id: 'brutal', name: 'Brutal', damage: 5, hit: -6, text: '+5 damage, -6 hit' },
  { id: 'warded', name: 'Warded', guard: 10, text: '+10 guard — flank it or waste shots' },
  { id: 'zealot', name: 'Zealot', morale: 35, damage: 2, hp: 4, text: 'brave and hits harder' },
  { id: 'lurking', name: 'Lurking', hit: 6, move: 1, text: 'patient ambusher, +6 hit' },
  { id: 'scarred', name: 'Scarred', hp: 8, morale: 15, text: 'survived worse than you' },
  { id: 'gilded', name: 'Gilded', guard: 5, hp: 6, score: 150, text: 'worth +150 score' },
  { id: 'feral', name: 'Feral', damage: 3, speed: 2, morale: -15, text: 'fast, savage, shaky' },
  { id: 'stoic', name: 'Stoic', morale: 45, guard: 3, text: 'nearly unroutable' },
  { id: 'cracked', name: 'Cracked', guard: -4, morale: -20, text: 'guard already splintered' },
];

export function affixById(id) {
  return AFFIXES.find((a) => a.id === id) || null;
}

// Deterministic pick so a map always fields the same named foes.
export function affixFor(mapIndex, enemyIndex, cls) {
  if (mapIndex === 0 && enemyIndex < 2) return null; // gentle first map
  const pool = AFFIXES;
  return pool[(mapIndex * 5 + enemyIndex * 3 + cls.length) % pool.length];
}

export const FIELD_TEMPLATES = [
  'Twin Ridges', 'Broken Ford', 'Causeway Cross', 'Ruined Bowl',
  'Thorn Maze', 'Crag Stair', 'Marsh Ring', 'Dawnfall Slope',
];
export const FIELD_THEMES = [
  { name: 'Ember', forest: 0.10, ruin: 0.05, marsh: 0.04 },
  { name: 'Thorn', forest: 0.22, ruin: 0.02, marsh: 0.02 },
  { name: 'Sunken', forest: 0.05, ruin: 0.04, marsh: 0.20 },
  { name: 'Ninth Bell', forest: 0.06, ruin: 0.18, marsh: 0.02 },
  { name: 'Ashen', forest: 0.03, ruin: 0.08, marsh: 0.03 },
  { name: 'Mist', forest: 0.14, ruin: 0.03, marsh: 0.12 },
];
export const GENERATED_FIELD_COUNT = FIELD_TEMPLATES.length * FIELD_THEMES.length;

function seededRandom(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Builds one of the 48 named fields: template shapes the landform
// (ridges, river, causeway...), theme scatters forest/ruin/marsh over it.
export function generateField(templateIndex, themeIndex) {
  const theme = FIELD_THEMES[themeIndex];
  const rand = seededRandom(templateIndex * 31 + themeIndex * 7 + 11);
  const rows = [];
  for (let y = 0; y < 9; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      let ch = '.';
      if (templateIndex === 0 && (y <= 1 || y >= 7) && x >= 4 && x <= 7) ch = '^';
      if (templateIndex === 1 && x === 6 && y !== 4) ch = '~';
      if (templateIndex === 1 && y === 4) ch = '=';
      if (templateIndex === 2 && (x === 5 || y === 4)) ch = '=';
      if (templateIndex === 2 && Math.abs(x - 5) + Math.abs(y - 4) === 3) ch = 'M';
      if (templateIndex === 3 && Math.abs(x - 6) + Math.abs(y - 4) <= 2) ch = 'R';
      if (templateIndex === 3 && Math.abs(x - 6) + Math.abs(y - 4) === 3) ch = '^';
      if (templateIndex === 4 && (x + y) % 3 === 0) ch = 'T';
      if (templateIndex === 5 && x + y <= 4) ch = '^';
      if (templateIndex === 5 && x + y === 5 && y % 2 === 0) ch = '#';
      if (templateIndex === 6 && Math.abs(x - 6) + Math.abs(y - 4) === 3) ch = 'M';
      if (templateIndex === 7 && y <= 2 && x >= 3 && x <= 8) ch = '^';
      if (templateIndex === 7 && y === 3) ch = '=';
      if (ch === '.') {
        const r = rand();
        if (r < theme.forest) ch = 'T';
        else if (r < theme.forest + theme.ruin) ch = 'R';
        else if (r < theme.forest + theme.ruin + theme.marsh) ch = 'M';
      }
      row += ch;
    }
    rows.push(row);
  }
  // Keep spawn corners walkable.
  const clear = (x, y) => {
    rows[y] = rows[y].substring(0, x) + '.' + rows[y].substring(x + 1);
  };
  [[0, 3], [0, 4], [0, 5], [1, 4], [1, 6], [2, 5],
   [11, 3], [11, 4], [11, 5], [10, 4], [10, 2], [9, 5]].forEach(([x, y]) => clear(x, y));
  return {
    name: theme.name + ' ' + FIELD_TEMPLATES[templateIndex],
    brief: 'Generated field ' + (templateIndex * FIELD_THEMES.length + themeIndex + 1) +
      ' of ' + GENERATED_FIELD_COUNT + ' — ' + FIELD_TEMPLATES[templateIndex] +
      ' landform, ' + theme.name + ' theme.',
    rows,
    player: [[0, 4], [1, 4], [0, 3], [1, 6], [0, 5], [2, 5]],
    enemy: [
      ['bulwark', 10, 4], ['lancer', 9, 5], ['longshot', 11, 3],
      ['alchemist', 10, 2], ['hexer', 11, 5], ['scout', 9, 3],
    ],
  };
}
