// terrain-and-cover.js — eight terrains, elevation, cover, movement costs,
// and the flood-fill that decides where a unit may walk this activation.

export const TERRAIN = {
  '.': { name: 'Plain', label: '', cost: 1, cover: 0, height: 0, passable: true },
  '=': { name: 'Road', label: 'ROAD', cost: 1, cover: 0, height: 0, passable: true, swift: true },
  '^': { name: 'Highground', label: 'HIGH +1 RNG', cost: 2, cover: 0, height: 1, passable: true },
  'T': { name: 'Forest', label: 'FOREST -25 HIT', cost: 2, cover: 25, height: 0, passable: true },
  'R': { name: 'Ruins', label: 'RUINS -15 HIT', cost: 1, cover: 15, height: 0, passable: true },
  'M': { name: 'Marsh', label: 'MARSH -MORALE', cost: 2, cover: 0, height: 0, passable: true, moraleDrain: 8 },
  '~': { name: 'River', label: 'RIVER', cost: 99, cover: 0, height: 0, passable: false },
  '#': { name: 'Crag', label: 'CRAG', cost: 99, cover: 0, height: 1, passable: false },
};

export const TERRAIN_COUNT = Object.keys(TERRAIN).length;
export const BOARD_W = 12;
export const BOARD_H = 9;

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return TERRAIN[state.rows[y][x]];
}

export function heightAt(state, x, y) {
  const t = terrainAt(state, x, y);
  return t ? t.height : 0;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && !u.fled && u.x === x && u.y === y) || null;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// Dijkstra flood from the unit: every tile it can reach with its move points,
// the cost to get there, and the parent tile so the UI can draw the path.
export function reachableTiles(state, unit, bonusMove = 0) {
  const budget = unit.move + bonusMove;
  const best = new Map();
  const key = (x, y) => x + ',' + y;
  const queue = [{ x: unit.x, y: unit.y, cost: 0, parent: null }];
  best.set(key(unit.x, unit.y), queue[0]);
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const t = terrainAt(state, nx, ny);
      if (!t || !t.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      let step = t.cost;
      if (t.swift && terrainAt(state, cur.x, cur.y)?.swift) step = 1;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = best.get(key(nx, ny));
      if (!prev || cost < prev.cost) {
        const node = { x: nx, y: ny, cost, parent: cur };
        best.set(key(nx, ny), node);
        queue.push(node);
      }
    }
  }
  best.delete(key(unit.x, unit.y));
  return best;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let node = reachable.get(x + ',' + y);
  while (node && node.parent) {
    path.unshift({ x: node.x, y: node.y });
    node = node.parent;
  }
  return path;
}

// Effective weapon range against one target: height stretches range,
// which is the first link of the Highground Rout chain.
export function effectiveRangeMax(state, attacker, defender, cls) {
  let max = cls.rangeMax;
  if (heightAt(state, attacker.x, attacker.y) > heightAt(state, defender.x, defender.y)) {
    max += attacker.cls === 'longshot' ? 2 : 1;
  }
  return max;
}

export function inWeaponRange(state, attacker, defender, cls, extraRange = 0) {
  const d = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  return d >= cls.rangeMin && d <= effectiveRangeMax(state, attacker, defender, cls) + extraRange;
}

// Tiles the active unit could shoot at from where it stands (overlay ring).
export function attackRingTiles(state, unit, cls) {
  const tiles = [];
  const onHigh = heightAt(state, unit.x, unit.y) > 0;
  const max = cls.rangeMax + (onHigh ? (unit.cls === 'longshot' ? 2 : 1) : 0);
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d >= cls.rangeMin && d <= max) tiles.push({ x, y, stretched: d > cls.rangeMax });
    }
  }
  return tiles;
}
