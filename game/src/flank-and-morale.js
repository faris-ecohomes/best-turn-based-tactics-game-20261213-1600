// flank-and-morale.js — the heart of Highground Rout, one chain:
// height stretches range -> a flank cracks guard -> cracked guard breaks
// morale -> broken morale routs the unit off the map.
// previewAttack() explains every number before you commit, including
// exactly why a shot is likely to miss.

import { CLASSES } from './unit-classes.js';
import { terrainAt, heightAt, manhattan } from './terrain-and-cover.js';

export const FACING_ARROW = { N: '▲', E: '▶', S: '▼', W: '◀' };
const FACING_VECTOR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

export function facingToward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'E' : 'W';
  return dy >= 0 ? 'S' : 'N';
}

// 'front' | 'flank' | 'back' — where the attacker stands relative to the
// defender's facing. Guard only truly holds against the front.
export function attackAngle(attacker, defender) {
  const [fx, fy] = FACING_VECTOR[defender.facing];
  const dx = Math.sign(attacker.x - defender.x);
  const dy = Math.sign(attacker.y - defender.y);
  const dot = dx * fx + dy * fy;
  if (dot > 0 && Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 0 &&
      (dx === fx || dy === fy)) {
    const aligned = (fx !== 0 && dy === 0) || (fy !== 0 && dx === 0);
    if (aligned) return 'front';
    return 'flank';
  }
  if (dot < 0) {
    const aligned = (fx !== 0 && dy === 0) || (fy !== 0 && dx === 0);
    return aligned ? 'back' : 'flank';
  }
  return 'flank';
}

export function previewAttack(state, attacker, defender, options = {}) {
  const cls = CLASSES[attacker.cls];
  const reasons = [];
  let hit = cls.hit + (attacker.hitBonus || 0);
  let damage = cls.damage + (attacker.damageBonus || 0) + (options.damageBonus || 0);
  const angle = attackAngle(attacker, defender);
  const heightDiff = heightAt(state, attacker.x, attacker.y) -
    heightAt(state, defender.x, defender.y);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);

  if (heightDiff > 0) {
    hit += 15;
    damage += 2;
    reasons.push(['HIGHGROUND +15 hit, +2 dmg, range stretched', 'good']);
    if (attacker.cls === 'lancer') {
      damage += 3;
      reasons.push(['High Lance passive +3 dmg downhill', 'good']);
    }
  } else if (heightDiff < 0) {
    hit -= 12;
    reasons.push(['shooting uphill -12 hit', 'bad']);
  }

  const coverTerrain = terrainAt(state, defender.x, defender.y);
  if (!options.ignoreCover && coverTerrain && coverTerrain.cover > 0 && dist > 1) {
    if (angle === 'front') {
      hit -= coverTerrain.cover;
      reasons.push([coverTerrain.name + ' cover -' + coverTerrain.cover + ' hit', 'bad']);
    } else {
      reasons.push([angle + ' shot slips past ' + coverTerrain.name + ' cover', 'good']);
    }
  }
  if (options.ignoreCover) reasons.push(['Piercing Volley ignores cover', 'good']);

  let guardAfterCrack = defender.guard;
  let moraleLoss = 0;
  if (angle === 'flank') {
    hit += 10;
    guardAfterCrack = Math.floor(defender.guard / 2);
    moraleLoss += 18;
    reasons.push(['FLANK +10 hit, guard cracked ' + defender.guard + '→' + guardAfterCrack +
      ', morale -18', 'good']);
  } else if (angle === 'back') {
    hit += 16;
    guardAfterCrack = Math.floor(defender.guard / 3);
    moraleLoss += 28;
    reasons.push(['BACK ATTACK +16 hit, guard shattered ' + defender.guard + '→' +
      guardAfterCrack + ', morale -28', 'good']);
    if (attacker.cls === 'scout') {
      damage += 6;
      reasons.push(['Backstab passive +6 dmg', 'good']);
    }
  } else {
    reasons.push(['frontal: guard absorbs in full', 'bad']);
  }

  // Shieldwall: a friendly bulwark beside the defender blunts frontal hits.
  const shieldwall = angle === 'front' && state.units.some((u) =>
    u.alive && !u.fled && u.side === defender.side && u.cls === 'bulwark' &&
    u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1);
  if (shieldwall) {
    damage = Math.max(1, damage - 3);
    reasons.push(['Shieldwall beside target -3 dmg', 'bad']);
  }

  hit = Math.max(5, Math.min(97, hit));
  const guardAbsorbed = Math.min(guardAfterCrack, damage);
  const hpDamage = damage - guardAbsorbed;
  moraleLoss += hpDamage * 2;
  if (attacker.cls === 'brute' && hpDamage > 0) moraleLoss += 10;
  const moraleAfter = defender.morale - moraleLoss;
  const kills = hpDamage >= defender.hp;
  const routs = !kills && moraleAfter <= 0;

  return {
    attacker, defender, angle, hit, damage, guardAbsorbed, hpDamage,
    guardAfterCrack, moraleLoss, moraleAfter, kills, routs, reasons,
    chain: buildChainText(angle, guardAfterCrack, defender, moraleAfter, kills, routs),
  };
}

function buildChainText(angle, guardAfterCrack, defender, moraleAfter, kills, routs) {
  if (kills) return 'PLAN: hit → guard ' + guardAfterCrack + ' → HP gone → KILL, ' +
    'neighbours lose morale';
  if (routs) return 'PLAN: ' + angle + ' cracks guard to ' + guardAfterCrack +
    ' → morale ' + defender.morale + '→' + moraleAfter + ' → ROUT: it flees off the map';
  return 'PLAN: ' + angle + ' → guard left ' + Math.max(0, guardAfterCrack) +
    ' → morale ' + defender.morale + '→' + Math.max(0, moraleAfter) +
    (moraleAfter <= 25 ? ' (one more flank routs it)' : '');
}

// Applies a previewed hit. Returns log lines + floating feedback text.
export function applyHit(state, preview, rng) {
  const { attacker, defender } = preview;
  const lines = [];
  const roll = Math.floor(rng() * 100) + 1;
  if (roll > preview.hit) {
    const why = preview.reasons.filter((r) => r[1] === 'bad').map((r) => r[0]).join('; ') ||
      'the shot went wide';
    lines.push(attacker.name + ' MISSES ' + defender.name + ' (rolled ' + roll +
      ' vs ' + preview.hit + '% — ' + why + ')');
    return { hit: false, lines, floater: 'MISS — ' + why.split(' ')[0] + ' cover' };
  }
  defender.guard = Math.max(0, preview.guardAfterCrack - preview.guardAbsorbed);
  defender.hp -= preview.hpDamage;
  defender.morale -= preview.moraleLoss;
  attacker.facing = facingToward(attacker, defender);
  lines.push(attacker.name + ' hits ' + defender.name + ' (' + preview.angle + '): ' +
    preview.guardAbsorbed + ' to guard, ' + preview.hpDamage + ' HP, morale -' +
    preview.moraleLoss);
  let floater = '-' + preview.hpDamage + ' HP';
  if (preview.angle !== 'front') floater += ' · GUARD CRACKED';
  if (defender.hp <= 0) {
    defender.alive = false;
    defender.hp = 0;
    lines.push(defender.name + ' is DOWN. Allies nearby lose 12 morale.');
    state.units.forEach((u) => {
      if (u.alive && u.side === defender.side && u.id !== defender.id &&
          manhattan(u.x, u.y, defender.x, defender.y) <= 3) u.morale -= 12;
    });
    floater = 'DOWN';
  } else if (defender.morale <= 0 && !defender.routed) {
    defender.routed = true;
    lines.push(defender.name + ' ROUTS! It will flee toward the nearest edge.');
    floater = 'ROUT!';
  }
  return { hit: true, lines, floater, killed: !defender.alive, routed: defender.routed };
}

export function checkRouts(state) {
  const lines = [];
  for (const u of state.units) {
    if (u.alive && !u.fled && !u.routed && u.morale <= 0) {
      u.routed = true;
      lines.push(u.name + ' loses heart and ROUTS toward the edge!');
    }
  }
  return lines;
}
