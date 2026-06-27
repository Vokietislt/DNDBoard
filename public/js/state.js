import { TILE, TOOL, GRID_W, GRID_H } from './config.js';

let _nextId = 1;

export const S = {
  // Grid tiles [y][x]
  grid: [],

  // Door HP: 'x,y' -> { hp, maxHp }
  doorHealth: {},

  // Entities array
  entities: [],

  // Turn/phase
  turn: 1,
  phase: 'good',

  // Waves
  wavesSpawned: new Set(),
  bossActive: false,

  // UI / interaction
  tool: TOOL.SELECT,
  selectedId: null,
  moveRange: new Set(),   // Set of 'x,y' keys in movement range
  pendingEntity: null,    // entity template waiting to be placed
  movedIds: new Set(),    // entity IDs that already moved this turn/phase

  // Camera (pan + zoom)
  cam: { x: 0, y: 0, scale: 1 },

  // Spawn points
  spawns: { left: [], right: [], bottom: [] },
};

export function initGrid() {
  S.grid = Array.from({ length: GRID_H }, () => new Array(GRID_W).fill(TILE.FLOOR));
  S.doorHealth = {};
  S.entities = [];
  S.wavesSpawned = new Set();
  S.bossActive = false;
  S.selectedId = null;
  S.moveRange = new Set();
  S.pendingEntity = null;
  S.movedIds = new Set();
  S.turn = 1;
  S.phase = 'good';
  S.spawns = { left: [], right: [], bottom: [] };
  _nextId = 1;
}

export function getTile(x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return TILE.WALL;
  return S.grid[y][x];
}

export function setTile(x, y, t) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return;
  S.grid[y][x] = t;
}

export function entityAt(x, y) {
  return S.entities.find(e => !e.dead && e.x === x && e.y === y) ?? null;
}

export function entityById(id) {
  return S.entities.find(e => e.id === id) ?? null;
}

export function addEntity(opts) {
  const e = {
    id: `e${_nextId++}`,
    type:     opts.type     ?? 'mob',
    team:     opts.team     ?? 'bad',
    name:     opts.name     ?? 'Unknown',
    x:        opts.x        ?? 0,
    y:        opts.y        ?? 0,
    hp:       opts.hp       ?? 10,
    maxHp:    opts.maxHp    ?? opts.hp ?? 10,
    moveRange:opts.moveRange ?? 3,
    aoeRange: opts.aoeRange  ?? 0,
    image:    opts.image     ?? null,
    special:  opts.special   ?? '',
    info:     opts.info      ?? '',
    buffs:    [],
    dead:     false,
  };
  S.entities.push(e);
  return e;
}

export function removeEntity(id) {
  const e = entityById(id);
  if (e) { e.dead = true; if (S.selectedId === id) S.selectedId = null; }
}

export function selectedEntity() {
  return S.selectedId ? entityById(S.selectedId) : null;
}

// Serialize / deserialize for save-load
export function serialize() {
  return {
    grid: S.grid,
    doorHealth: S.doorHealth,
    entities: S.entities,
    turn: S.turn,
    phase: S.phase,
    wavesSpawned: [...S.wavesSpawned],
    bossActive: S.bossActive,
    spawns: S.spawns,
    _nextId,
  };
}

export function deserialize(data) {
  S.grid        = data.grid;
  S.doorHealth  = data.doorHealth ?? {};
  S.entities    = data.entities ?? [];
  S.turn        = data.turn ?? 1;
  S.phase       = data.phase ?? 'good';
  S.wavesSpawned= new Set(data.wavesSpawned ?? []);
  S.bossActive  = data.bossActive ?? false;
  S.spawns      = data.spawns ?? { left:[], right:[], bottom:[] };
  _nextId       = data._nextId ?? 1;
  S.selectedId  = null;
  S.moveRange   = new Set();
  S.pendingEntity = null;
}
