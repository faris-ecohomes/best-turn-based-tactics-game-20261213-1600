// turn-engine.js — battle state, activation order, moving, attacking,
// signature abilities, routing flight, and win / lose / score.

import { CLASSES, PLAYER_SQUAD } from './unit-classes.js';
import { MAPS } from './campaign-maps.js';
import { affixFor, generateField } from './named-variants.js';
import {
  terrainAt, unitAt, manhattan, reachableTiles, inWeaponRange, BOARD_W, BOARD_H,
} from './terrain-and-cover.js';
import { previewAttack, applyHit, checkRouts, facingToward } from './flank-and-morale.js';

let nextId = 1;

export function makeRng(seed) {
  let s = (seed || 1234567) % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function spawnUnit(side, cls, x, y, affix) {
  const base = CLASSES[cls];
  const unit = {
    id: nextId++, side, cls, x, y,
    name: (affix ? affix.name + ' ' : '') + base.name,
    affix: affix ? affix.name : null,
    hp: base.hp + (affix?.hp || 0),
    maxHp: base.hp + (affix?.hp || 0),
    guard: Math.max(0, base.guard + (affix?.guard || 0)),
    maxGuard: Math.max(0, base.guard + (affix?.guard || 0)),
    morale: base.morale + (affix?.morale || 0),
    maxMorale: base.morale + Math.max(0, affix?.morale || 0),
    move: Math.max(2, base.move + (affix?.move || 0)),
    speed: base.speed + (affix?.speed || 0),
    damageBonus: affix?.damage || 0,
    hitBonus: affix?.hit || 0,
    scoreValue: 100 + (affix?.score || 0),
    facing: side === 'P' ? 'E' : 'W',
    alive: true, fled: false, routed: false, cooldown: 0,
  };
  return unit;
}

export function newBattle(mapIndex, options = {}) {
  const map = options.field || MAPS[mapIndex];
  nextId = 1;
  const units = [];
  PLAYER_SQUAD.forEach((cls, i) => {
    const [x, y] = map.player[i];
    const u = spawnUnit('P', cls, x, y, null);
    if (options.carryHp && options.carryHp[i] != null) {
      u.hp = Math.min(u.maxHp, options.carryHp[i] + 8); // camp rest between maps
    }
    units.push(u);
  });
  map.enemy.forEach(([cls, x, y], i) => {
    units.push(spawnUnit('E', cls, x, y, affixFor(mapIndex, i, cls)));
  });
  const state = {
    mapIndex, mapName: map.name, brief: map.brief, rows: map.rows,
    units, round: 1, turnIdx: 0, order: [],
    moved: false, acted: false, mode: 'move', bonusMove: 0,
    log: ['Objective: defeat or rout every enemy on ' + map.name + '.'],
    score: options.score || 0, kills: 0, routs: 0,
    cursor: { x: map.player[0][0], y: map.player[0][1] },
    hoverId: null, floaters: [], over: false, won: false,
    rng: makeRng(987654 + mapIndex * 131),
    skirmish: Boolean(options.field),
  };
  rollInitiative(state);
  state.log.push('Turn order set by speed. ' + activeUnit(state).name + ' acts first.');
  return state;
}

export function rollInitiative(state) {
  state.order = state.units
    .filter((u) => u.alive && !u.fled)
    .sort((a, b) => (b.speed + (b.id % 3) * 0.1) - (a.speed + (a.id % 3) * 0.1))
    .map((u) => u.id);
  state.turnIdx = 0;
}

export function activeUnit(state) {
  const id = state.order[state.turnIdx];
  return state.units.find((u) => u.id === id) || null;
}

export function livingSide(state, side) {
  return state.units.filter((u) => u.side === side && u.alive && !u.fled);
}

export function moveActiveTo(state, x, y) {
  const unit = activeUnit(state);
  const reach = reachableTiles(state, unit, state.bonusMove);
  if (!reach.has(x + ',' + y)) return false;
  const from = { x: unit.x, y: unit.y };
  unit.x = x;
  unit.y = y;
  unit.facing = facingToward(from, unit);
  state.moved = true;
  state.bonusMove = 0;
  const t = terrainAt(state, x, y);
  state.log.push(unit.name + ' moves to ' + t.name.toLowerCase() +
    (t.height ? ' — range stretched, +15 hit downhill' : '') + '.');
  if (t.moraleDrain) {
    unit.morale -= t.moraleDrain;
    state.log.push('Marsh saps ' + unit.name + ' morale -' + t.moraleDrain + '.');
    state.log.push(...checkRouts(state));
  }
  return true;
}

export function attackTarget(state, defender, options = {}) {
  const attacker = activeUnit(state);
  const preview = previewAttack(state, attacker, defender, options);
  const result = applyHit(state, preview, state.rng);
  state.log.push(...result.lines);
  state.floaters.push({ x: defender.x, y: defender.y, text: result.floater, kind: result.hit ? 'hit' : 'miss' });
  if (result.killed && defender.side === 'E') {
    state.kills++;
    state.score += defender.scoreValue;
  }
  // Ember Alchemist splash passive.
  if (result.hit && attacker.cls === 'alchemist' && !options.noSplash) {
    for (const u of state.units) {
      if (u.alive && !u.fled && u.id !== defender.id && u.side !== attacker.side &&
          manhattan(u.x, u.y, defender.x, defender.y) === 1) {
        u.hp -= 3;
        u.morale -= 6;
        state.log.push('Ember splash scorches ' + u.name + ' for 3.');
        if (u.hp <= 0) { u.alive = false; u.hp = 0; state.log.push(u.name + ' is DOWN.'); }
      }
    }
  }
  state.log.push(...checkRouts(state));
  state.acted = true;
  return result;
}

export function useAbility(state, target) {
  const unit = activeUnit(state);
  const ability = CLASSES[unit.cls].ability;
  if (unit.cooldown > 0) return false;
  unit.cooldown = ability.cooldown;
  const lines = [];
  if (ability.id === 'brace') {
    for (const u of state.units) {
      if (u.alive && u.side === unit.side && manhattan(u.x, u.y, unit.x, unit.y) <= 1) {
        u.guard = Math.min(u.maxGuard + 4, u.guard + 7);
        u.morale = Math.min(u.maxMorale, u.morale + 12);
      }
    }
    lines.push(unit.name + ' braces the line: +7 guard, +12 morale nearby.');
    state.floaters.push({ x: unit.x, y: unit.y, text: 'BRACED +7 GUARD', kind: 'buff' });
  } else if (ability.id === 'smoke') {
    state.moved = false;
    state.bonusMove = 5;
    lines.push(unit.name + ' vanishes in smoke — move again, then act.');
    state.floaters.push({ x: unit.x, y: unit.y, text: 'SMOKE STEP', kind: 'buff' });
    state.log.push(...lines);
    return true; // does not end the activation
  } else if (ability.id === 'slam') {
    for (const u of state.units) {
      if (u.alive && !u.fled && u.side !== unit.side &&
          manhattan(u.x, u.y, unit.x, unit.y) === 1) {
        u.hp -= 8;
        u.morale -= 18;
        lines.push('Seismic Slam rocks ' + u.name + ' for 8, morale -18.');
        if (u.hp <= 0) { u.alive = false; u.hp = 0; lines.push(u.name + ' is DOWN.'); }
      }
    }
    state.floaters.push({ x: unit.x, y: unit.y, text: 'SEISMIC SLAM', kind: 'hit' });
  } else if (ability.id === 'dressing' && target) {
    target.hp = Math.min(target.maxHp, target.hp + 12);
    target.morale = Math.min(target.maxMorale, target.morale + 25);
    target.routed = target.morale <= 0;
    lines.push(unit.name + ' dresses ' + target.name + ': +12 HP, +25 morale.');
    state.floaters.push({ x: target.x, y: target.y, text: '+12 HP +25 MORALE', kind: 'buff' });
  } else if (ability.id === 'dread' && target) {
    target.morale -= 38;
    target.guard = Math.floor(target.guard / 2);
    lines.push('Dread Hex: ' + target.name + ' morale -38, guard cracked to ' + target.guard + '.');
    state.floaters.push({ x: target.x, y: target.y, text: 'DREAD -38 MORALE', kind: 'hit' });
  } else if (ability.id === 'volley' && target) {
    state.log.push(unit.name + ' looses a Piercing Volley!');
    attackTarget(state, target, { ignoreCover: true, damageBonus: 2 });
    return true;
  } else if (ability.id === 'firepot' && target) {
    lines.push(unit.name + ' lobs a Firepot at ' + target.name + '!');
    for (const u of state.units) {
      if (u.alive && !u.fled && u.side !== unit.side &&
          manhattan(u.x, u.y, target.x, target.y) <= 1) {
        const dmg = u.id === target.id ? 9 : 5;
        u.hp -= dmg;
        u.morale -= 12;
        lines.push('Firepot burns ' + u.name + ' for ' + dmg + ', morale -12.');
        if (u.hp <= 0) { u.alive = false; u.hp = 0; lines.push(u.name + ' is DOWN.'); }
      }
    }
    state.floaters.push({ x: target.x, y: target.y, text: 'FIREPOT', kind: 'hit' });
  } else if (ability.id === 'skewer' && target) {
    const dx = Math.sign(target.x - unit.x);
    const dy = Math.sign(target.y - unit.y);
    const behind = unitAt(state, target.x + dx, target.y + dy);
    state.log.push(unit.name + ' skewers through ' + target.name + '!');
    attackTarget(state, target, { noSplash: true });
    if (behind && behind.side !== unit.side && behind.alive) {
      behind.hp -= 7;
      behind.morale -= 14;
      lines.push('The spear point finds ' + behind.name + ' behind: 7 HP, morale -14.');
      if (behind.hp <= 0) { behind.alive = false; behind.hp = 0; lines.push(behind.name + ' is DOWN.'); }
    }
    state.log.push(...lines, ...checkRouts(state));
    return true;
  } else {
    return false;
  }
  state.log.push(...lines, ...checkRouts(state));
  state.acted = true;
  return true;
}

// Turning to face a threat is free once per activation: guard only holds
// against the front, so facing is a real defensive decision.
export function faceActiveToward(state, x, y) {
  const unit = activeUnit(state);
  if (!unit || state.facedThisActivation) return false;
  const next = facingToward(unit, { x, y });
  if (next === unit.facing) return false;
  unit.facing = next;
  state.facedThisActivation = true;
  state.log.push(unit.name + ' turns to face the threat — guard now holds that way.');
  return true;
}

export function waitActive(state) {
  const unit = activeUnit(state);
  unit.morale = Math.min(unit.maxMorale, unit.morale + 8);
  unit.guard = Math.min(unit.maxGuard, unit.guard + 2);
  state.log.push(unit.name + ' waits, steadies: +8 morale, +2 guard.');
  state.acted = true;
}

// A routed unit spends its activation fleeing to the nearest map edge;
// reaching the edge removes it — defeated without a kill.
export function fleeRouted(state, unit) {
  const edges = [
    { x: 0, y: unit.y }, { x: BOARD_W - 1, y: unit.y },
    { x: unit.x, y: 0 }, { x: unit.x, y: BOARD_H - 1 },
  ].sort((a, b) => manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y));
  const goal = edges[0];
  let steps = unit.move + 2;
  while (steps > 0 && (unit.x !== goal.x || unit.y !== goal.y)) {
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
      .filter((p) => {
        const t = terrainAt(state, p.x, p.y);
        return t && t.passable && !unitAt(state, p.x, p.y);
      })
      .sort((a, b) => manhattan(a.x, a.y, goal.x, goal.y) - manhattan(b.x, b.y, goal.x, goal.y));
    if (!options.length) break;
    unit.facing = facingToward(unit, options[0]);
    unit.x = options[0].x;
    unit.y = options[0].y;
    steps--;
  }
  if (unit.x === 0 || unit.x === BOARD_W - 1 || unit.y === 0 || unit.y === BOARD_H - 1) {
    unit.fled = true;
    if (unit.side === 'E') { state.routs++; state.score += 75; }
    state.log.push(unit.name + ' flees off the map — routed, +75 score.');
    state.floaters.push({ x: unit.x, y: unit.y, text: 'ROUTED OFF MAP', kind: 'rout' });
  } else {
    state.log.push(unit.name + ' is routing toward the edge!');
  }
}

export function endActivation(state) {
  state.moved = false;
  state.acted = false;
  state.facedThisActivation = false;
  state.mode = 'move';
  state.bonusMove = 0;
  state.hoverId = null;
  if (checkBattleEnd(state)) return;
  let guard = 0;
  do {
    state.turnIdx++;
    if (state.turnIdx >= state.order.length) {
      state.round++;
      startOfRound(state);
      rollInitiative(state);
    }
    guard++;
  } while (guard < 40 && (!activeUnit(state) || !activeUnit(state).alive || activeUnit(state).fled));
  const unit = activeUnit(state);
  if (unit) {
    unit.cooldown = Math.max(0, unit.cooldown - 1);
    state.cursor = { x: unit.x, y: unit.y };
  }
}

function startOfRound(state) {
  state.log.push('— Round ' + state.round + ' —');
  for (const u of state.units) {
    if (!u.alive || u.fled) continue;
    const t = terrainAt(state, u.x, u.y);
    if (t && t.moraleDrain) u.morale -= t.moraleDrain;
    // Mist Medic calm, Hex Caller dread.
    for (const other of state.units) {
      if (!other.alive || other.fled) continue;
      const d = manhattan(u.x, u.y, other.x, other.y);
      if (other.cls === 'medic' && other.side === u.side && d === 1) u.morale += 6;
      if (other.cls === 'hexer' && other.side !== u.side && d <= 3) u.morale -= 5;
    }
    u.morale = Math.min(u.maxMorale, u.morale);
  }
  state.log.push(...checkRouts(state));
}

export function checkBattleEnd(state) {
  if (state.over) return true;
  if (livingSide(state, 'E').length === 0) {
    state.over = true;
    state.won = true;
    const survivorBonus = livingSide(state, 'P').length * 50;
    const speedBonus = Math.max(0, 300 - state.round * 25);
    state.score += survivorBonus + speedBonus;
    state.log.push('VICTORY on ' + state.mapName + '! Survivor bonus +' + survivorBonus +
      ', speed bonus +' + speedBonus + '.');
    return true;
  }
  if (livingSide(state, 'P').length === 0) {
    state.over = true;
    state.won = false;
    state.log.push('DEFEAT — the squad is down or routed. Retry the map.');
    return true;
  }
  return false;
}

export function canAttack(state, attacker, defender) {
  return defender.alive && !defender.fled && defender.side !== attacker.side &&
    inWeaponRange(state, attacker, defender, CLASSES[attacker.cls]);
}

export { generateField };
