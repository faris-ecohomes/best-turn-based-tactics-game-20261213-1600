// main.js — input (mouse + keyboard), the enemy-turn driver, demo states
// for screenshots (?shot=cover|flank|rout|victory, real engine states),
// and wiring the PLAN / INTENT / FIX HUD into every render.

import { CLASSES } from './unit-classes.js';
import { reachableTiles, attackRingTiles, pathTo, unitAt, manhattan, inWeaponRange } from './terrain-and-cover.js';
import { previewAttack } from './flank-and-morale.js';
import {
  newBattle, activeUnit, moveActiveTo, attackTarget, useAbility, waitActive,
  endActivation, fleeRouted, checkBattleEnd, generateField, faceActiveToward,
} from './turn-engine.js';
import { enemyIntent, suggestFix, runEnemyActivation } from './enemy-commander.js';
import { renderBattle } from './board-renderer.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = newBattle(0);
let intentCache = { key: '', intent: null, fix: '' };
let busy = false;

function currentPreview() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'P' || state.acted || state.over) return null;
  const target = state.units.find((u) => u.id === state.hoverId);
  if (!target || target.side !== 'E' || !target.alive || target.fled) return null;
  const ability = CLASSES[unit.cls].ability;
  const extra = state.mode === 'ability' && ability.id === 'volley' ? 2 : 0;
  if (!inWeaponRange(state, unit, target, CLASSES[unit.cls], extra) &&
      !(state.mode === 'ability' && manhattan(unit.x, unit.y, target.x, target.y) <= 4)) {
    return null;
  }
  return previewAttack(state, unit, target, {
    ignoreCover: state.mode === 'ability' && ability.id === 'volley',
  });
}

function hudLines(preview) {
  const key = state.round + ':' + state.turnIdx + ':' + state.log.length + ':' +
    state.units.map((u) => u.hp + ',' + u.x + ',' + u.y).join('|');
  if (intentCache.key !== key) {
    const intent = enemyIntent(state);
    intentCache = { key, intent, fix: suggestFix(state, intent) };
  }
  return {
    planText: preview ? preview.chain
      : 'PLAN: pick a target — the full chain (guard → morale → rout) previews here.',
    intentText: intentCache.intent.text,
    fixText: intentCache.fix,
  };
}

function render() {
  const unit = activeUnit(state);
  const ui = { reachable: null, ring: null, path: null, preview: currentPreview() };
  if (unit && unit.side === 'P' && !state.over && !unit.routed) {
    if (!state.moved) ui.reachable = reachableTiles(state, unit, state.bonusMove);
    ui.ring = new Map(attackRingTiles(state, unit, CLASSES[unit.cls])
      .map((t) => [t.x + ',' + t.y, t.stretched]));
    if (ui.reachable) {
      ui.path = new Set(pathTo(ui.reachable, state.cursor.x, state.cursor.y)
        .map((p) => p.x + ',' + p.y));
    }
  }
  Object.assign(ui, hudLines(ui.preview));
  root.innerHTML = renderBattle(state, ui);
}

function clearFloatersSoon() {
  setTimeout(() => { state.floaters = []; render(); }, 1600);
}

function finishActivation() {
  endActivation(state);
  render();
  driveEnemyTurns();
}

function driveEnemyTurns() {
  if (shot || state.over || busy) return;
  const unit = activeUnit(state);
  if (!unit) return;
  if (unit.routed) {
    busy = true;
    setTimeout(() => {
      fleeRouted(state, unit);
      busy = false;
      clearFloatersSoon();
      finishActivation();
    }, 650);
    return;
  }
  if (unit.side === 'E') {
    busy = true;
    setTimeout(() => {
      runEnemyActivation(state, unit);
      busy = false;
      clearFloatersSoon();
      finishActivation();
    }, 750);
  }
}

function afterActing() {
  render();
  clearFloatersSoon();
  if (checkBattleEnd(state)) { render(); return; }
  setTimeout(finishActivation, 700);
}

function tryAbilityOn(target) {
  const unit = activeUnit(state);
  const ability = CLASSES[unit.cls].ability;
  const d = manhattan(unit.x, unit.y, target.x, target.y);
  if (ability.target === 'enemy' && target.side === 'E') {
    const maxD = ability.id === 'dread' ? 4 : ability.id === 'firepot' ? 3
      : ability.id === 'volley' ? 6 : CLASSES[unit.cls].rangeMax + 1;
    if (d <= maxD && d >= 1) {
      state.mode = 'move';
      if (useAbility(state, target)) afterActing();
      return true;
    }
  }
  if (ability.target === 'ally' && target.side === 'P' && d <= 3) {
    state.mode = 'move';
    if (useAbility(state, target)) afterActing();
    return true;
  }
  return false;
}

function clickTile(x, y) {
  if (busy || state.over) return;
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'P' || unit.routed) return;
  state.cursor = { x, y };
  const target = unitAt(state, x, y);
  if (target && state.mode === 'ability' && tryAbilityOn(target)) return;
  if (target && target.side === 'E' && !state.acted &&
      inWeaponRange(state, unit, target, CLASSES[unit.cls])) {
    state.hoverId = target.id;
    attackTarget(state, target);
    afterActing();
    return;
  }
  if (!state.moved && moveActiveTo(state, x, y)) {
    render();
    return;
  }
  render();
}

root.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (button) {
    const action = button.dataset.action;
    const unit = activeUnit(state);
    if (action === 'ability' && unit) {
      const ability = CLASSES[unit.cls].ability;
      if (ability.target === 'self') {
        if (useAbility(state, null)) {
          if (ability.id === 'smoke') render(); else afterActing();
        }
      } else {
        state.mode = state.mode === 'ability' ? 'move' : 'ability';
        state.log.push('Aim ' + ability.name + ': click a ' + ability.target + '.');
        render();
      }
    } else if (action === 'wait') {
      waitActive(state);
      afterActing();
    } else if (action === 'end') {
      finishActivation();
    } else if (action === 'next-map') {
      const carry = state.units.filter((u) => u.side === 'P').map((u) => u.hp);
      state = newBattle(state.mapIndex + 1, { score: state.score, carryHp: carry });
      intentCache.key = '';
      render();
      driveEnemyTurns();
    } else if (action === 'restart') {
      state = newBattle(0);
      intentCache.key = '';
      render();
      driveEnemyTurns();
    } else if (action === 'skirmish') {
      const field = generateField(Math.floor(Math.random() * 8), Math.floor(Math.random() * 6));
      state = newBattle(0, { field, score: state.score });
      intentCache.key = '';
      render();
      driveEnemyTurns();
    }
    return;
  }
  const tile = event.target.closest('.tile');
  if (tile) clickTile(Number(tile.dataset.x), Number(tile.dataset.y));
});

root.addEventListener('mousemove', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile) return;
  const x = Number(tile.dataset.x);
  const y = Number(tile.dataset.y);
  if (state.cursor.x === x && state.cursor.y === y) return;
  state.cursor = { x, y };
  const target = unitAt(state, x, y);
  state.hoverId = target ? target.id : null;
  render();
});

document.addEventListener('keydown', (event) => {
  const unit = activeUnit(state);
  const key = event.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[key]) {
    state.cursor.x = Math.max(0, Math.min(11, state.cursor.x + moves[key][0]));
    state.cursor.y = Math.max(0, Math.min(8, state.cursor.y + moves[key][1]));
    const target = unitAt(state, state.cursor.x, state.cursor.y);
    state.hoverId = target ? target.id : null;
    render();
    event.preventDefault();
  } else if (key === 'enter') {
    clickTile(state.cursor.x, state.cursor.y);
  } else if (key === ' ' && unit && unit.side === 'P' && !state.acted) {
    waitActive(state);
    afterActing();
    event.preventDefault();
  } else if (key === 'e' && unit && unit.side === 'P') {
    finishActivation();
  } else if (key === 'tab') {
    event.preventDefault();
    if (!unit) return;
    const foes = state.units.filter((u) => u.side === 'E' && u.alive && !u.fled &&
      inWeaponRange(state, unit, u, CLASSES[unit.cls]));
    if (!foes.length) return;
    const idx = foes.findIndex((u) => u.id === state.hoverId);
    const next = foes[(idx + 1) % foes.length];
    state.hoverId = next.id;
    state.cursor = { x: next.x, y: next.y };
    render();
  } else if (key === 'f' && unit && unit.side === 'P') {
    if (faceActiveToward(state, state.cursor.x, state.cursor.y)) render();
  } else if (key === 'escape') {
    state.mode = 'move';
    render();
  }
});

// --- Screenshot demo states: real battles, mid-action, set up through the
// same engine data the game plays with. ---
function place(cls, side, x, y, patch = {}) {
  const u = state.units.find((v) => v.cls === cls && v.side === side && !v.placed);
  Object.assign(u, { x, y, placed: true }, patch);
  return u;
}

function setActive(unit, hover) {
  state.order = [unit.id, ...state.order.filter((id) => id !== unit.id)];
  state.turnIdx = 0;
  state.moved = false;
  state.acted = false;
  state.cursor = hover ? { x: hover.x, y: hover.y } : { x: unit.x, y: unit.y };
  state.hoverId = hover ? hover.id : null;
}

function setupShot(name) {
  if (name === 'cover') {
    state = newBattle(0);
    const longshot = place('longshot', 'P', 8, 1);
    place('lancer', 'P', 7, 4, { hp: 24, facing: 'E' });
    place('bulwark', 'P', 6, 4, { facing: 'E' });
    place('scout', 'P', 9, 5, { facing: 'N' });
    place('alchemist', 'P', 4, 5);
    place('medic', 'P', 5, 6);
    const foeLancer = place('lancer', 'E', 9, 3, { hp: 19, guard: 3, morale: 41, facing: 'S' });
    place('bulwark', 'E', 8, 4, { hp: 31, facing: 'W' });
    place('longshot', 'E', 10, 2, { facing: 'W' });
    place('scout', 'E', 10, 7, { hp: 11, morale: 0, routed: true, facing: 'E' });
    place('alchemist', 'E', 10, 5, { hp: 17 });
    place('medic', 'E', 11, 4);
    state.round = 3;
    state.score = 350;
    state.routs = 1;
    state.log = [
      'Thorn Scout flanks their Lancer: guard cracked 6→3, morale -18.',
      'Ember Alchemist splashes the ford — their Scout ROUTS toward the edge!',
      'Longshot takes the HIGHGROUND: range stretched 4→6, +15 hit downhill.',
      'Objective: defeat or rout every enemy on Ember Ford.',
    ];
    setActive(longshot, foeLancer);
  } else if (name === 'flank') {
    state = newBattle(2);
    const scout = place('scout', 'P', 8, 3, { facing: 'E' });
    place('lancer', 'P', 6, 5, { facing: 'E' });
    place('bulwark', 'P', 5, 4, { facing: 'E' });
    place('longshot', 'P', 4, 6);
    place('alchemist', 'P', 5, 6);
    place('medic', 'P', 4, 4);
    const bruteTarget = place('bulwark', 'E', 9, 3, { hp: 26, guard: 11, morale: 34, facing: 'E' });
    place('lancer', 'E', 9, 1, { hp: 22 });
    place('longshot', 'E', 10, 0);
    place('alchemist', 'E', 9, 5, { hp: 15, morale: 28 });
    place('hexer', 'E', 11, 2);
    place('scout', 'E', 10, 6, { hp: 9, morale: 0, routed: true, facing: 'E' });
    place('medic', 'E', 10, 3);
    state.round = 4;
    state.score = 725;
    state.routs = 2;
    state.log = [
      'Gate Bulwark braces the line: +7 guard, +12 morale nearby.',
      'Their Scout ROUTS through the ruins!',
      'Thorn Scout slips behind their Bulwark — guard means nothing from behind.',
    ];
    setActive(scout, bruteTarget);
  } else if (name === 'rout') {
    state = newBattle(5);
    const alchemist = place('alchemist', 'P', 6, 4, { facing: 'N' });
    place('lancer', 'P', 6, 3, { hp: 21, facing: 'N' });
    place('bulwark', 'P', 4, 3, { facing: 'N' });
    place('longshot', 'P', 3, 6);
    place('medic', 'P', 5, 6);
    place('scout', 'P', 8, 3, { facing: 'W' });
    const hexer = place('hexer', 'E', 6, 1, { hp: 13, morale: 22, facing: 'S' });
    place('brute', 'E', 6, 2, { hp: 29, guard: 4, morale: 31, facing: 'S' });
    place('bulwark', 'E', 5, 2, { hp: 24, morale: 18, facing: 'S' });
    place('lancer', 'E', 7, 2, { hp: 16, morale: 0, routed: true, facing: 'E' });
    place('longshot', 'E', 8, 1, { hp: 12, morale: 9 });
    place('alchemist', 'E', 4, 1, { hp: 10, morale: 0, routed: true, facing: 'W' });
    place('scout', 'E', 9, 4, { hp: 8, morale: 14 });
    place('medic', 'E', 5, 0, { hp: 15, morale: 26 });
    state.round = 5;
    state.score = 1400;
    state.routs = 3;
    state.kills = 4;
    state.log = [
      'Dread Hex answered: their Lancer morale collapses — ROUT!',
      'Firepot splashes the ridge: two foes burning, morale crumbling.',
      'Their Alchemist flees west. The host is breaking!',
    ];
    setActive(alchemist, hexer);
  } else if (name === 'victory') {
    state = newBattle(1);
    place('lancer', 'P', 8, 4, { hp: 22, facing: 'E' });
    place('bulwark', 'P', 7, 4, { hp: 35, facing: 'E' });
    place('longshot', 'P', 9, 3);
    place('alchemist', 'P', 7, 5);
    place('medic', 'P', 6, 4);
    place('scout', 'P', 10, 5, { hp: 18 });
    state.units.filter((u) => u.side === 'E').forEach((u, i) => {
      if (i % 2 === 0) { u.alive = false; u.hp = 0; } else { u.fled = true; u.routed = true; }
    });
    state.round = 6;
    state.kills = 3;
    state.routs = 3;
    state.score = 950;
    state.log = [
      'Their Hex Caller ROUTS off the causeway — +75 score.',
      'Ash Brute is DOWN. Allies nearby lose 12 morale.',
      'The marsh road is yours.',
    ];
    checkBattleEnd(state);
    setActive(state.units[0], null);
  }
}

if (shot) setupShot(shot);
render();
driveEnemyTurns();
