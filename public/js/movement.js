import { TILE } from './config.js';
import { getTile, entityAt } from './state.js';

const DIRS = [[-1,0],[1,0],[0,-1],[0,1]];

// BFS flood fill — returns Set of 'x,y' keys reachable within range
export function calcMoveRange(entity) {
  const reachable = new Set();
  const visited   = new Set();
  const queue     = [{ x: entity.x, y: entity.y, steps: 0 }];
  visited.add(`${entity.x},${entity.y}`);

  while (queue.length) {
    const { x, y, steps } = queue.shift();
    if (steps > 0) reachable.add(`${x},${y}`);
    if (steps >= entity.moveRange) continue;

    for (const [dx, dy] of DIRS) {
      const nx = x+dx, ny = y+dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const tile = getTile(nx, ny);
      // Can't move through solid tiles
      if (tile === TILE.WALL || tile === TILE.OBSTACLE) continue;
      // Broken doors (hp=0) are passable, intact doors block
      if (tile === TILE.DOOR) continue;
      // Can't move onto an occupied tile
      if (entityAt(nx, ny)) continue;

      queue.push({ x:nx, y:ny, steps:steps+1 });
    }
  }

  return reachable;
}
