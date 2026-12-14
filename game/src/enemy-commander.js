// enemy-commander.js — the enemy AI. It hunts flanks, takes highground,
// finishes the wounded, and deliberately targets your support and your
// guard-breakers. enemyIntent() exposes its next plan so the HUD can warn
// the player; suggestFix() turns that warning into one concrete answer.

import { CLASSES } from './unit-classes.js';
import { reachableTiles, terrainAt, heightAt, manhattan, inWeaponRange } from './terrain-and-cover.js';
import { previewAttack } from './flank-and-morale.js';
import { moveActiveTo, attackTarget, useAbility, waitActive, livingSide } from './turn-engine.js';

function targetValue(state, attacker, defender, preview) {
  let value = preview.hpDamage * 3 + preview.moraleLoss;
  value += (preview.hit - 50) * 0.4;
  if (preview.kills) value += 220;
  if (preview.routs) value += 180;
  if (preview.angle === 'flank') value += 45;
  if (preview.angle === 'back') value += 70;
  // The commander hunts support first, then the flankers who crack guard.
  if (defender.cls === 'medic') value += 90;
  if (defender.cls === 'longshot' || defender.cls === 'alchemist') value += 55;
  if (defender.cls === 'scout') value += 40;
  if (defender.hp <= 12) value += 60;
  if (defender.morale <= 30) value += 50;
  return value;
}

// Best (tile, target) the unit could reach this activation, by simulation:
// temporarily stand on each reachable tile and preview every shot.
export function bestPlanFor(state, unit) {
  const foes = livingSide(state, unit.side === 'E' ? 'P' : 'E')
    .filter((u) => !u.routed);
  if (!foes.length) return null;
  const cls = CLASSES[unit.cls];
  const reach = reachableTiles(state, unit);
  const spots = [{ x: unit.x, y: unit.y }, ...reach.values()];
  const home = { x: unit.x, y: unit.y };
  let best = null;
  for (const spot of spots) {
    unit.x = spot.x;
    unit.y = spot.y;
    const t = terrainAt(state, spot.x, spot.y);
    let spotBonus = (t && t.height ? 26 : 0) + (t ? t.cover * 0.5 : 0);
    for (const foe of foes) {
      if (!inWeaponRange(state, unit, foe, cls)) continue;
      const preview = previewAttack(state, unit, foe);
      const value = targetValue(state, unit, foe, preview) + spotBonus;
      if (!best || value > best.value) {
        best = { unit, tile: { x: spot.x, y: spot.y }, target: foe, preview, value };
      }
    }
  }
  unit.x = home.x;
  unit.y = home.y;
  return best;
}

// What the enemy will do to you next, in one HUD line.
export function enemyIntent(state) {
  let best = null;
  for (const foe of livingSide(state, 'E')) {
    if (foe.routed) continue;
    const plan = bestPlanFor(state, foe);
    if (plan && (!best || plan.value > best.value)) best = plan;
  }
  if (!best) return { text: 'ENEMY INTENT: no foe can reach you next activation — advance and take the highground.', plan: null };
  const p = best.preview;
  const verb = p.kills ? 'KILL' : p.routs ? 'ROUT' : 'hit';
  return {
    plan: best,
    text: 'ENEMY INTENT: ' + best.unit.name + ' will ' + verb + ' your ' +
      best.target.name + ' (' + p.angle + ', ' + p.hit + '% for ' + p.hpDamage +
      ' HP, morale -' + p.moraleLoss + ')' +
      (best.target.cls === 'medic' ? ' — it hunts your healer first' : ''),
  };
}

export function suggestFix(state, intent) {
  const plan = intent && intent.plan;
  if (!plan) return 'FIX: move a ranged unit onto highground now — range stretches before they close in.';
  const victim = plan.target;
  const bulwark = livingSide(state, 'P').find((u) => u.cls === 'bulwark');
  if (victim.cls === 'medic' && bulwark) {
    return 'FIX: tuck the Mist Medic beside the Gate Bulwark (Shieldwall -3) or behind forest cover before ending the round.';
  }
  if (plan.preview.angle !== 'front') {
    return 'FIX: turn ' + victim.name + ' to face ' + plan.unit.name +
      ' (move or attack toward it) so guard absorbs in full, or flank the attacker first.';
  }
  if (victim.morale <= 35) {
    return 'FIX: ' + victim.name + ' morale is ' + victim.morale +
      ' — Field Dressing (+25) or Brace the Line (+12) before it routs.';
  }
  if (heightAt(state, plan.tile.x, plan.tile.y) > heightAt(state, victim.x, victim.y)) {
    return 'FIX: they shoot downhill from highground — contest that tile or break line by moving ' +
      victim.name + ' into forest (-25 hit).';
  }
  return 'FIX: crack ' + plan.unit.name + ' guard with a flank now — a routed attacker never takes its shot.';
}

// Executes one enemy activation for real: heal, hex, slam, brace, or the
// best move-and-attack plan; otherwise advance toward the nearest foe.
export function runEnemyActivation(state, unit) {
  const cls = CLASSES[unit.cls];
  const ability = cls.ability;
  if (unit.cooldown <= 0) {
    if (ability.id === 'dressing') {
      const hurt = livingSide(state, 'E')
        .filter((u) => u.hp < u.maxHp - 6 || u.morale < 30)
        .sort((a, b) => a.hp - b.hp)[0];
      if (hurt && manhattan(unit.x, unit.y, hurt.x, hurt.y) <= 6) {
        moveToward(state, unit, hurt.x, hurt.y);
        if (manhattan(unit.x, unit.y, hurt.x, hurt.y) <= 3) {
          useAbility(state, hurt);
          return;
        }
      }
    }
    if (ability.id === 'dread') {
      const shaky = livingSide(state, 'P')
        .filter((u) => !u.routed && manhattan(unit.x, unit.y, u.x, u.y) <= 4)
        .sort((a, b) => a.morale - b.morale)[0];
      if (shaky && shaky.morale <= 55) { useAbility(state, shaky); return; }
    }
    if (ability.id === 'slam') {
      const adjacent = livingSide(state, 'P')
        .filter((u) => manhattan(unit.x, unit.y, u.x, u.y) === 1);
      if (adjacent.length >= 2) { useAbility(state, null); return; }
    }
    if (ability.id === 'brace' && unit.guard <= 4) { useAbility(state, null); return; }
  }
  const plan = bestPlanFor(state, unit);
  if (plan) {
    if (plan.tile.x !== unit.x || plan.tile.y !== unit.y) {
      moveActiveTo(state, plan.tile.x, plan.tile.y);
    }
    if (unit.cooldown <= 0 && ability.id === 'volley' &&
        manhattan(unit.x, unit.y, plan.target.x, plan.target.y) <= 6) {
      useAbility(state, plan.target);
      return;
    }
    if (unit.cooldown <= 0 && (ability.id === 'firepot' || ability.id === 'skewer')) {
      useAbility(state, plan.target);
      return;
    }
    attackTarget(state, plan.target);
    return;
  }
  const nearest = livingSide(state, 'P')
    .sort((a, b) => manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
  if (nearest) moveToward(state, unit, nearest.x, nearest.y);
  const after = bestPlanFor(state, unit);
  if (after && after.tile.x === unit.x && after.tile.y === unit.y) {
    attackTarget(state, after.target);
  } else {
    waitActive(state);
  }
}

function moveToward(state, unit, tx, ty) {
  const reach = reachableTiles(state, unit);
  let bestTile = null;
  let bestScore = Infinity;
  for (const node of reach.values()) {
    const t = terrainAt(state, node.x, node.y);
    const score = manhattan(node.x, node.y, tx, ty) * 10 -
      (t && t.height ? 14 : 0) - (t ? t.cover * 0.3 : 0);
    if (score < bestScore) { bestScore = score; bestTile = node; }
  }
  if (bestTile) moveActiveTo(state, bestTile.x, bestTile.y);
}
