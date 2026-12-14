// unit-classes.js — the eight named classes of Highground Rout.
// Every class has a distinct silhouette (drawn as inline SVG by the renderer),
// a passive trait, and one signature ability. Six fight for the player;
// the Ash Brute and the Hex Caller only march with the enemy host.

export const CLASSES = {
  lancer: {
    name: 'Ridge Lancer', glyph: 'L', hp: 30, guard: 6, move: 5, speed: 7,
    rangeMin: 1, rangeMax: 2, damage: 11, hit: 82, morale: 80,
    weapon: 'long spear (reach 2)',
    passive: 'High Lance: +3 damage when striking downhill',
    ability: { id: 'skewer', name: 'Skewer', target: 'enemy', cooldown: 3,
      text: 'Spear through the target into the foe directly behind it' },
    silhouette: 'M32 4 L40 34 L32 28 L24 34 Z M30 30 L34 30 L34 58 L30 58 Z',
  },
  bulwark: {
    name: 'Gate Bulwark', glyph: 'B', hp: 42, guard: 14, move: 4, speed: 4,
    rangeMin: 1, rangeMax: 1, damage: 9, hit: 84, morale: 95,
    weapon: 'tower shield and mace',
    passive: 'Shieldwall: adjacent allies take -3 damage from the front',
    ability: { id: 'brace', name: 'Brace the Line', target: 'self', cooldown: 3,
      text: '+7 guard and +12 morale to self and adjacent allies' },
    silhouette: 'M14 8 L50 8 L50 34 Q50 52 32 60 Q14 52 14 34 Z M26 20 L38 20 L38 40 L26 40 Z',
  },
  longshot: {
    name: 'Longshot', glyph: 'A', hp: 22, guard: 2, move: 5, speed: 8,
    rangeMin: 2, rangeMax: 4, damage: 10, hit: 76, morale: 70,
    weapon: 'ash longbow (range 2-4)',
    passive: 'Eagle Eye: height adds +2 range instead of +1',
    ability: { id: 'volley', name: 'Piercing Volley', target: 'enemy', cooldown: 3,
      text: 'Range +2 shot that ignores forest and ruin cover' },
    silhouette: 'M44 6 Q14 32 44 58 L38 58 Q12 32 38 6 Z M20 32 L52 32 L44 25 M52 32 L44 39',
  },
  alchemist: {
    name: 'Ember Alchemist', glyph: 'E', hp: 24, guard: 3, move: 4, speed: 6,
    rangeMin: 1, rangeMax: 3, damage: 8, hit: 78, morale: 72,
    weapon: 'ember flasks (splash)',
    passive: 'Volatile: basic attacks splash 3 damage to neighbours',
    ability: { id: 'firepot', name: 'Firepot', target: 'enemy', cooldown: 3,
      text: 'Lobbed pot: 9 damage to the target tile and all around it' },
    silhouette: 'M27 6 L37 6 L37 18 Q50 26 50 42 Q50 58 32 58 Q14 58 14 42 Q14 26 27 18 Z M22 44 Q32 36 42 44',
  },
  medic: {
    name: 'Mist Medic', glyph: 'M', hp: 26, guard: 4, move: 5, speed: 7,
    rangeMin: 1, rangeMax: 2, damage: 6, hit: 80, morale: 85,
    weapon: 'mist staff (reach 2)',
    passive: 'Calm Presence: adjacent allies regain +6 morale each round',
    ability: { id: 'dressing', name: 'Field Dressing', target: 'ally', cooldown: 2,
      text: 'Heal an ally 12 HP and restore 25 morale' },
    silhouette: 'M26 8 L38 8 L38 24 L54 24 L54 36 L38 36 L38 56 L26 56 L26 36 L10 36 L10 24 L26 24 Z',
  },
  scout: {
    name: 'Thorn Scout', glyph: 'S', hp: 24, guard: 3, move: 7, speed: 10,
    rangeMin: 1, rangeMax: 1, damage: 9, hit: 88, morale: 75,
    weapon: 'thorn knives',
    passive: 'Backstab: attacks from behind deal +6 damage',
    ability: { id: 'smoke', name: 'Smoke Step', target: 'self', cooldown: 3,
      text: 'Vanish and move again up to 5 tiles, then still act' },
    silhouette: 'M32 4 L52 32 L32 60 L12 32 Z M32 18 L42 32 L32 46 L22 32 Z',
  },
  brute: {
    name: 'Ash Brute', glyph: 'X', hp: 48, guard: 10, move: 4, speed: 3,
    rangeMin: 1, rangeMax: 1, damage: 14, hit: 74, morale: 90,
    weapon: 'cinder maul',
    passive: 'Terrifying: enemies it wounds lose 10 extra morale',
    ability: { id: 'slam', name: 'Seismic Slam', target: 'self', cooldown: 3,
      text: '8 damage and -18 morale to every adjacent enemy' },
    silhouette: 'M10 16 L22 6 L32 14 L42 6 L54 16 L50 58 L14 58 Z M22 30 L28 30 M36 30 L42 30',
  },
  hexer: {
    name: 'Hex Caller', glyph: 'H', hp: 22, guard: 2, move: 4, speed: 6,
    rangeMin: 2, rangeMax: 4, damage: 7, hit: 80, morale: 68,
    weapon: 'dread hex (range 2-4)',
    passive: 'Dread Aura: foes within 3 tiles lose 5 morale each round',
    ability: { id: 'dread', name: 'Dread Hex', target: 'enemy', cooldown: 3,
      text: 'Range 4: -38 morale and cracks the target guard in half' },
    silhouette: 'M32 4 L38 24 L58 24 L42 36 L48 58 L32 44 L16 58 L22 36 L6 24 L26 24 Z',
  },
};

export const PLAYER_SQUAD = ['lancer', 'bulwark', 'longshot', 'alchemist', 'medic', 'scout'];

export function classOf(unit) {
  return CLASSES[unit.cls];
}

export function abilityReady(unit) {
  return unit.cooldown <= 0;
}
