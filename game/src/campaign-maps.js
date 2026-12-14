// campaign-maps.js — six named campaign maps, each with its own terrain
// problem: a river to cross, a ridge to hold, a marsh that eats morale.
// Terrain letters: . plain  = road  ^ highground  T forest  R ruins
//                  M marsh  ~ river  # crag (impassable)

export const MAPS = [
  {
    name: '1 · Ember Ford',
    brief: 'Cross the river at the ford. Take the ridge before their longbows do.',
    rows: [
      '..TT....^^..',
      '.T...~~.^^T.',
      '....T~~..^..',
      '..R..~~.T...',
      '.....==.....',
      '..T..~~..R..',
      '....T~~.....',
      '.^^..~~.TT..',
      '..^^....T...',
    ],
    player: [[1, 4], [1, 3], [0, 5], [1, 6], [0, 3], [2, 5]],
    enemy: [
      ['bulwark', 8, 4], ['lancer', 9, 3], ['longshot', 10, 2],
      ['scout', 9, 6], ['alchemist', 10, 5], ['medic', 11, 4],
    ],
  },
  {
    name: '2 · The Sunken Causeway',
    brief: 'One road through the marsh. Marsh drains morale — keep moving.',
    rows: [
      'MM..T....TT.',
      'M.MM...R....',
      '..MM..T..^^.',
      'T..MMMM..^..',
      '===========.',
      '..MMMM..T...',
      '.MM..R....T.',
      'MM.T...^^...',
      '....T..^^.T.',
    ],
    player: [[0, 4], [1, 3], [0, 6], [1, 5], [0, 2], [2, 4]],
    enemy: [
      ['bulwark', 8, 4], ['brute', 9, 4], ['longshot', 10, 3],
      ['hexer', 11, 5], ['scout', 9, 6], ['lancer', 10, 6],
    ],
  },
  {
    name: '3 · Ruins of the Ninth Bell',
    brief: 'Ruins give cover but break your line. Flank through the broken walls.',
    rows: [
      '.RR..T...RR.',
      '.R....^^..R.',
      '..T..^^^^...',
      '...R.^^..T..',
      '.T...==...T.',
      '....R..R....',
      '..^^....^^..',
      '.^^.T..T.^^.',
      '....R....R..',
    ],
    player: [[1, 8], [2, 7], [0, 7], [1, 6], [3, 8], [0, 5]],
    enemy: [
      ['lancer', 9, 1], ['bulwark', 8, 2], ['longshot', 10, 0],
      ['alchemist', 9, 4], ['hexer', 11, 2], ['scout', 8, 5], ['medic', 10, 3],
    ],
  },
  {
    name: '4 · Thornwood Ambush',
    brief: 'Forest everywhere: cover for them, cover for you. Scouts rule here.',
    rows: [
      'TT.T..T..TT.',
      'T...TT...T..',
      '..T....T..T.',
      '.T..RR...TT.',
      '....R..^....',
      'TT....^^.T..',
      '.T..T....T..',
      '..TT...T....',
      'T....T...TT.',
    ],
    player: [[0, 4], [1, 5], [0, 3], [1, 6], [0, 6], [2, 4]],
    enemy: [
      ['scout', 9, 3], ['scout', 10, 5], ['longshot', 11, 4],
      ['lancer', 9, 6], ['hexer', 10, 2], ['bulwark', 8, 4],
    ],
  },
  {
    name: '5 · The Crag Stair',
    brief: 'A stair of highground and crags. Whoever holds the top shoots furthest.',
    rows: [
      '^^^##....TT.',
      '^^..#..R....',
      '^...##...^^.',
      '....#..^^^^.',
      '.T......^^..',
      '...##.......',
      '..#..T..RR..',
      '.#....R.....',
      '....T....^^.',
    ],
    player: [[8, 8], [7, 7], [9, 7], [8, 6], [10, 8], [6, 8]],
    enemy: [
      ['longshot', 1, 0], ['lancer', 2, 1], ['bulwark', 3, 2],
      ['hexer', 0, 2], ['brute', 4, 4], ['alchemist', 2, 3], ['scout', 5, 5],
    ],
  },
  {
    name: '6 · Rout at Dawnfall',
    brief: 'Their whole host on one ridge. Crack the guard, break the morale, rout them.',
    rows: [
      '..T..^^^^.T.',
      '....^^^^^^..',
      '.R..^^^^..R.',
      '.....==.....',
      '..T..==..T..',
      '....MMMM....',
      '.^^.MMMM.^^.',
      '.^^......^^.',
      '....T..T....',
    ],
    player: [[1, 7], [2, 6], [0, 6], [1, 8], [3, 7], [0, 4]],
    enemy: [
      ['brute', 6, 1], ['bulwark', 5, 2], ['lancer', 7, 2], ['longshot', 8, 1],
      ['hexer', 6, 0], ['alchemist', 4, 1], ['scout', 8, 3], ['medic', 5, 0],
    ],
  },
];

export const CAMPAIGN_SIZE = MAPS.length;
