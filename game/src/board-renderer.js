// board-renderer.js — draws the whole battle screen as DOM: the grid with
// terrain labels, move and range overlays that never hide the board, class
// silhouettes, the turn-order strip, damage preview, and the PLAN /
// ENEMY INTENT / FIX consequence HUD.

import { CLASSES } from './unit-classes.js';
import { MAPS } from './campaign-maps.js';
import { AFFIXES, GENERATED_FIELD_COUNT } from './named-variants.js';
import { TERRAIN, BOARD_W, BOARD_H, unitAt } from './terrain-and-cover.js';
import { FACING_ARROW } from './flank-and-morale.js';
import { activeUnit, livingSide } from './turn-engine.js';

export const SCALE_STRIP = '8 classes · 8 signature abilities · ' + AFFIXES.length +
  ' enemy affixes · 6 campaign maps + ' + GENERATED_FIELD_COUNT +
  ' generated fields · 8 terrains';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function unitToken(state, unit) {
  const cls = CLASSES[unit.cls];
  const active = activeUnit(state);
  const hpPct = Math.max(0, Math.round(unit.hp / unit.maxHp * 100));
  const moralePct = Math.max(0, Math.min(100, Math.round(unit.morale / unit.maxMorale * 100)));
  const classes = ['token', unit.side === 'P' ? 'ally' : 'foe',
    active && active.id === unit.id ? 'active' : '',
    unit.routed ? 'routed' : '', state.hoverId === unit.id ? 'hovered' : ''].join(' ');
  return '<div class="' + classes + '" title="' + esc(unit.name) + '">' +
    '<svg viewBox="0 0 64 64" class="silhouette"><path d="' + cls.silhouette + '"/></svg>' +
    '<span class="facing">' + FACING_ARROW[unit.facing] + '</span>' +
    (unit.affix ? '<span class="affix-star">★</span>' : '') +
    '<span class="hpbar"><i style="width:' + hpPct + '%"></i></span>' +
    '<span class="moralebar"><i style="width:' + moralePct + '%"></i></span>' +
    '<span class="token-label">' + cls.glyph + ' ' + unit.hp + 'hp' +
    (unit.guard > 0 ? ' G' + unit.guard : '') + '</span>' +
    (unit.routed ? '<span class="rout-tag">ROUTING!</span>' : '') +
    '</div>';
}

function tileHtml(state, x, y, ui) {
  const ch = state.rows[y][x];
  const t = TERRAIN[ch];
  const unit = unitAt(state, x, y);
  const key = x + ',' + y;
  const marks = [];
  if (ui.reachable && ui.reachable.has(key)) marks.push('reachable');
  if (ui.ring && ui.ring.has(key)) marks.push(ui.ring.get(key) ? 'ring-stretched' : 'ring');
  if (ui.path && ui.path.has(key)) marks.push('path');
  if (state.cursor.x === x && state.cursor.y === y) marks.push('cursor');
  const floater = state.floaters.find((f) => f.x === x && f.y === y);
  return '<div class="tile terrain-' + ch.charCodeAt(0) + ' ' + marks.join(' ') +
    '" data-x="' + x + '" data-y="' + y + '">' +
    (t.label ? '<span class="terrain-label">' + t.label + '</span>' : '') +
    (unit ? unitToken(state, unit) : '') +
    (floater ? '<span class="floater ' + floater.kind + '">' + esc(floater.text) + '</span>' : '') +
    '</div>';
}

function turnOrderHtml(state) {
  const active = activeUnit(state);
  const chips = state.order.map((id) => {
    const u = state.units.find((v) => v.id === id);
    if (!u) return '';
    const dead = !u.alive || u.fled;
    return '<span class="order-chip ' + (u.side === 'P' ? 'ally' : 'foe') +
      (active && active.id === id ? ' now' : '') + (dead ? ' dead' : '') +
      (u.routed ? ' routed' : '') + '">' + CLASSES[u.cls].glyph + ' ' +
      esc(u.name.replace(/^(Ironhide|Swiftfoot|Veteran|Fanatic|Skittish|Bulky|Deadeye|Brutal|Warded|Zealot|Lurking|Scarred|Gilded|Feral|Stoic|Cracked) /, '')) +
      ' ' + Math.max(0, u.hp) + 'hp</span>';
  }).join('<span class="order-arrow">›</span>');
  return '<div class="turn-order"><span class="panel-title">TURN ORDER · ROUND ' +
    state.round + '</span>' + chips + '</div>';
}

function previewHtml(ui) {
  const p = ui.preview;
  if (!p) {
    return '<div class="preview empty"><span class="panel-title">DAMAGE PREVIEW</span>' +
      '<p>Hover or aim at an enemy in range: hit %, guard crack and morale ' +
      'consequence appear here before you commit.</p></div>';
  }
  const reasons = p.reasons.map((r) =>
    '<li class="' + r[1] + '">' + esc(r[0]) + '</li>').join('');
  return '<div class="preview"><span class="panel-title">DAMAGE PREVIEW — ' +
    esc(p.attacker.name) + ' → ' + esc(p.defender.name) + ' (' + p.angle.toUpperCase() + ')</span>' +
    '<div class="preview-nums"><b>' + p.hit + '%</b> hit · <b>' + p.damage +
    '</b> dmg · guard absorbs <b>' + p.guardAbsorbed + '</b> · <b>' + p.hpDamage +
    ' HP</b> · morale <b>-' + p.moraleLoss + '</b>' +
    (p.kills ? ' · <b class="kill">KILLS</b>' : '') +
    (p.routs ? ' · <b class="kill">ROUTS IT OFF MAP</b>' : '') + '</div>' +
    '<ul class="reasons">' + reasons + '</ul></div>';
}

function unitCardHtml(state) {
  const u = activeUnit(state);
  if (!u) return '';
  const cls = CLASSES[u.cls];
  const ability = cls.ability;
  const mine = u.side === 'P' && !state.over;
  return '<div class="unit-card"><span class="panel-title">' +
    (u.side === 'P' ? 'YOUR ACTIVATION' : 'ENEMY ACTIVATION') + '</span>' +
    '<h2>' + esc(u.name) + '</h2>' +
    '<p class="stats">HP ' + u.hp + '/' + u.maxHp + ' · guard G' + u.guard +
    ' · morale ' + Math.max(0, u.morale) + ' · move ' + u.move +
    ' · range ' + cls.rangeMin + '-' + cls.rangeMax + ' · dmg ' + cls.damage +
    ' · ' + esc(cls.weapon) + '</p>' +
    '<p class="passive">' + esc(cls.passive) + '</p>' +
    (mine && !u.routed
      ? '<div class="actions">' +
        '<button data-action="ability" ' + (u.cooldown > 0 || state.acted ? 'disabled' : '') +
        '>⚡ ' + esc(ability.name) + (u.cooldown > 0 ? ' (' + u.cooldown + ')' : '') + '</button>' +
        '<button data-action="wait" ' + (state.acted ? 'disabled' : '') + '>Wait +morale</button>' +
        '<button data-action="end">End activation ⏎</button></div>' +
        '<p class="ability-text">' + esc(ability.text) + '</p>'
      : '') +
    '</div>';
}

export function renderBattle(state, ui) {
  let board = '';
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) board += tileHtml(state, x, y, ui);
  }
  const foesLeft = livingSide(state, 'E').length;
  const campaign = MAPS.map((m, i) =>
    '<span class="map-chip' + (i === state.mapIndex && !state.skirmish ? ' here' : '') +
    (i < state.mapIndex ? ' done' : '') + '">' + esc(m.name) + '</span>').join('');
  const log = state.log.slice(-7).map((l) => '<li>' + esc(l) + '</li>').join('');
  const endBanner = state.over
    ? '<div class="end-banner ' + (state.won ? 'won' : 'lost') + '"><h2>' +
      (state.won ? 'VICTORY — ' + esc(state.mapName) + ' cleared!' : 'DEFEAT') +
      '</h2><p>Score ' + state.score + ' · kills ' + state.kills + ' · routed off map ' +
      state.routs + ' · rounds ' + state.round + '</p>' +
      (state.won && state.mapIndex < MAPS.length - 1 && !state.skirmish
        ? '<button data-action="next-map">Next map: ' + esc(MAPS[state.mapIndex + 1].name) + ' →</button>'
        : '<button data-action="restart">Play again</button>') +
      ' <button data-action="skirmish">Random generated field</button></div>'
    : '';
  return '<header><div class="title-block"><h1>HIGHGROUND ROUT</h1>' +
    '<p class="chain">height stretches range → flanks crack guard → cracked guard ' +
    'breaks morale → broken morale flees the map</p></div>' +
    '<div class="scale-strip">' + SCALE_STRIP + '</div>' +
    '<div class="score-box">SCORE <b>' + state.score + '</b> · foes left <b>' + foesLeft +
    '</b> · routed <b>' + state.routs + '</b></div></header>' +
    turnOrderHtml(state) +
    '<main><section class="board-wrap"><div class="board">' + board + '</div>' +
    '<div class="objective">OBJECTIVE: defeat or rout all ' + foesLeft +
    ' enemies on ' + esc(state.mapName) + ' — ' + esc(state.brief) + '</div>' +
    '<div class="campaign">' + campaign + '</div></section>' +
    '<aside>' + unitCardHtml(state) + previewHtml(ui) +
    '<div class="plan-hud"><p class="plan-line">' + esc(ui.planText) + '</p>' +
    '<p class="intent-line">' + esc(ui.intentText) + '</p>' +
    '<p class="fix-line">' + esc(ui.fixText) + '</p></div>' +
    endBanner +
    '<div class="log-box"><span class="panel-title">BATTLE LOG</span><ul>' + log + '</ul></div>' +
    '<div class="controls">Click tile = move · click foe = attack · ⚡ ability · ' +
    'WASD/arrows cursor · Enter confirm · F face cursor (guard holds that way) · ' +
    'Space wait · E end · Tab next foe preview</div>' +
    '</aside></main>';
}
