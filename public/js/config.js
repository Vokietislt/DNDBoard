export const GRID_W = 60;
export const GRID_H = 60;
export const TILE_SIZE = 20;

export const TILE = Object.freeze({ FLOOR:0, WALL:1, DOOR:2, OBSTACLE:3 });

export const TEAM  = Object.freeze({ GOOD:'good', BAD:'bad' });
export const ETYPE = Object.freeze({ PLAYER:'player', MOB:'mob', TURRET:'turret', BOSS:'boss' });
export const TOOL  = Object.freeze({ SELECT:'select', WALL:'wall', OBSTACLE:'obstacle', ERASE:'erase', PLACE:'place' });

// Tile pixel colors
export const TC = {
  [0]: '#141420', // floor
  [1]: '#2a2535', // wall
  [2]: '#6b3a0a', // door
  [3]: '#4a3820', // obstacle
};
export const TC_STROKE = {
  [1]: '#3a3550',
  [2]: '#c87d3a',
  [3]: '#7a6040',
};

// Entity colors by type
export const EC = {
  player: '#44aaff',
  mob:    '#ff6644',
  turret: '#44ffdd',
  boss:   '#ff44aa',
};

// Team ring colors
export const RING = { good:'#4cff8a', bad:'#ff4c4c' };

// HP bar gradient thresholds
export function hpColor(pct) {
  if (pct > .5) return '#4cff8a';
  if (pct > .25) return '#ffaa00';
  return '#ff4444';
}
