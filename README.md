# HIGHGROUND ROUT — height stretches range, flanks crack guard, cracked guard breaks morale, broken morale flees the map

[![competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/faris-ecohomes/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/faris-ecohomes/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entered in the [make.fun bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A complete turn-based tactics game in the browser, built around one visible
chain of consequences:

**Height stretches range** (highground: +1 range, +15 hit, +2 damage downhill;
the Longshot stretches +2) → **flanks crack guard** (guard only holds against
the front; a flank halves it, a back attack shatters it to a third) →
**cracked guard breaks morale** (flank/back hits and HP damage drain morale) →
**broken morale flees the map** (at morale 0 a unit routs toward the nearest
edge and is defeated without a kill — worth +75 score).

## Scale, all of it real in the data

- **8 classes** with distinct silhouettes: Ridge Lancer, Gate Bulwark,
  Longshot, Ember Alchemist, Mist Medic, Thorn Scout, Ash Brute, Hex Caller.
- **8 signature abilities** (Skewer, Brace the Line, Piercing Volley, Firepot,
  Field Dressing, Smoke Step, Seismic Slam, Dread Hex) plus 8 passives that
  combine: Shieldwall blunts frontal hits, Backstab rewards positioning,
  Dread Aura and Calm Presence fight over morale every round.
- **16 enemy affixes** (Ironhide, Warded, Fanatic, Skittish, Gilded, …):
  class × affix is the named foe you actually face, stats applied.
- **6 campaign maps** (Ember Ford → Rout at Dawnfall) with carry-over HP and
  score, plus **48 generated fields**: 8 named landform templates × 6 named
  terrain themes, playable as skirmishes.
- **8 terrains**: plain, road, highground, forest (−25 hit cover), ruins
  (−15), marsh (morale drain), river, crag.

## How it plays

Individual activation order by speed, shown in the turn-order strip. Click a
tile to move (blue flood-fill, path dots), click a foe to attack. Every shot
previews hit %, guard absorption, HP and morale damage, and lists the reasons
(height, cover, flank, Shieldwall) — a miss tells you why it missed. The
consequence HUD shows the **PLAN** chain of your previewed attack, the
**ENEMY INTENT** (the AI hunts your healer and flankers first) and one
concrete **FIX**. Keyboard: WASD/arrows cursor, Enter confirm, Space wait,
E end activation, Tab cycle targets.

The enemy commander simulates every reachable tile, hunts flanks and
highground, finishes the wounded, heals, hexes shaky morale, and routs when
its own morale breaks.

## Run it

Static files, no build, no network: serve `game/` with any static server
(`node serve.ts`) and open it in desktop Chrome. `node main.ts` hands the
entry in (copies `game/` + `screenshots/`, writes `dossier.json`).

Source is split one system per file: `campaign-maps.js`, `unit-classes.js`,
`named-variants.js`, `terrain-and-cover.js`, `flank-and-morale.js`,
`turn-engine.js`, `enemy-commander.js`, `board-renderer.js`, `main.js`.
