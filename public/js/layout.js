import { TILE } from './config.js';
import { S, setTile } from './state.js';

//  Map layout (60×60):
//
//  rows  1- 4  │  Loot zone (what enemies want to steal)
//  row   4     │  Door wall  ← DOORS here
//  rows  5-32  │  Big defense room  (cols 8–52)
//  row  33     │  Wall with central opening (cols 28–32) into antechamber
//  rows 34-41  │  Antechamber / junction  (cols 22–38)
//  rows 34-40  │  Left corridor   (cols 0–21, walls top/bottom)
//  rows 34-40  │  Right corridor  (cols 39–59, walls top/bottom)
//  rows 42-59  │  Bottom corridor (cols 27–33, walls left/right)

const BIG  = { l:8,  r:52, t:5,  b:32 };
const JUNC = { l:22, r:38, t:33, b:41 };
const OPEN = { l:28, r:32 };          // opening cols between big room and junction
const COR_Y = { t:34, b:40 };         // y range of left/right corridors
const BCOR  = { l:27, r:33, t:42 };   // bottom corridor x range and start row

export function buildDefaultLayout() {
  // Fill everything as wall first
  fill(0, 0, 59, 59, TILE.WALL);

  // ── Loot zone (rows 1-3, cols BIG.l+1 to BIG.r-1) ───
  fill(BIG.l+1, 1, BIG.r-1, 3, TILE.FLOOR);

  // ── Big defense room interior ─────────────────────────
  fill(BIG.l+1, BIG.t+1, BIG.r-1, BIG.b-1, TILE.FLOOR);

  // ── Door wall (row BIG.t = row 5) separates loot from defense room ──
  // The outer walls of big room act as the top; door wall at row 4
  for (let x = BIG.l+1; x <= BIG.r-1; x++) {
    setTile(x, 4, TILE.DOOR);
    S.doorHealth[`${x},4`] = { hp: 80, maxHp: 80 };
  }

  // ── Big room outer walls ─────────────────────────────
  rect(BIG.l, BIG.t, BIG.r, BIG.b, TILE.WALL);

  // ── Opening in big room bottom wall into junction ────
  for (let x = OPEN.l; x <= OPEN.r; x++) setTile(x, BIG.b, TILE.FLOOR);

  // ── Junction / antechamber ───────────────────────────
  rect(JUNC.l, JUNC.t, JUNC.r, JUNC.b, TILE.WALL);
  fill(JUNC.l+1, JUNC.t+1, JUNC.r-1, JUNC.b-1, TILE.FLOOR);

  // Opening at top of junction (matches big room bottom opening)
  for (let x = OPEN.l; x <= OPEN.r; x++) setTile(x, JUNC.t, TILE.FLOOR);

  // Opening on left wall of junction → left corridor
  for (let y = COR_Y.t; y <= COR_Y.b; y++) setTile(JUNC.l, y, TILE.FLOOR);

  // Opening on right wall of junction → right corridor
  for (let y = COR_Y.t; y <= COR_Y.b; y++) setTile(JUNC.r, y, TILE.FLOOR);

  // Opening on bottom wall of junction → bottom corridor
  for (let x = BCOR.l; x <= BCOR.r; x++) setTile(x, JUNC.b, TILE.FLOOR);

  // ── Left corridor (rows COR_Y.t–COR_Y.b, cols 0–JUNC.l) ─
  for (let y = COR_Y.t; y <= COR_Y.b; y++)
    for (let x = 0; x < JUNC.l; x++) setTile(x, y, TILE.FLOOR);
  // Corridor walls (top and bottom)
  for (let x = 0; x < JUNC.l; x++) {
    setTile(x, COR_Y.t - 1, TILE.WALL);
    setTile(x, COR_Y.b + 1, TILE.WALL);
  }

  // ── Right corridor (rows COR_Y.t–COR_Y.b, cols JUNC.r–59) ─
  for (let y = COR_Y.t; y <= COR_Y.b; y++)
    for (let x = JUNC.r+1; x <= 59; x++) setTile(x, y, TILE.FLOOR);
  for (let x = JUNC.r+1; x <= 59; x++) {
    setTile(x, COR_Y.t - 1, TILE.WALL);
    setTile(x, COR_Y.b + 1, TILE.WALL);
  }

  // ── Bottom corridor (cols BCOR.l–BCOR.r, rows JUNC.b–59) ─
  for (let y = JUNC.b+1; y <= 59; y++)
    for (let x = BCOR.l; x <= BCOR.r; x++) setTile(x, y, TILE.FLOOR);
  for (let y = JUNC.b+1; y <= 59; y++) {
    setTile(BCOR.l - 1, y, TILE.WALL);
    setTile(BCOR.r + 1, y, TILE.WALL);
  }

  // ── Interior cover / pillars in defense room ─────────
  const pillars = [
    [14,10],[14,18],[14,26],
    [22,10],[22,18],[22,26],
    [38,10],[38,18],[38,26],
    [46,10],[46,18],[46,26],
  ];
  for (const [x,y] of pillars) setTile(x, y, TILE.WALL);

  // ── Spawn points ─────────────────────────────────────
  S.spawns.left   = [];
  S.spawns.right  = [];
  S.spawns.bottom = [];
  for (let y = COR_Y.t; y <= COR_Y.b; y++) {
    S.spawns.left.push({ x:1, y });
    S.spawns.right.push({ x:58, y });
  }
  for (let x = BCOR.l; x <= BCOR.r; x++) S.spawns.bottom.push({ x, y:58 });
}

function fill(x1, y1, x2, y2, tile) {
  for (let y = y1; y <= y2; y++)
    for (let x = x1; x <= x2; x++) setTile(x, y, tile);
}

function rect(x1, y1, x2, y2, tile) {
  for (let x = x1; x <= x2; x++) { setTile(x,y1,tile); setTile(x,y2,tile); }
  for (let y = y1; y <= y2; y++) { setTile(x1,y,tile); setTile(x2,y,tile); }
}

// Export center for camera
export const MAP_CENTER = { x: (BIG.l+BIG.r)/2, y: (BIG.t+BIG.b)/2 };
