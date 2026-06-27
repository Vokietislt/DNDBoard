import { TILE_SIZE, TILE, TC, TC_STROKE, EC, RING, hpColor, GRID_W, GRID_H } from './config.js';
import { S, getTile } from './state.js';

let canvas, ctx;

// Image cache: filename -> HTMLImageElement | null (null = loading or failed)
const _imgCache = new Map();

function getImage(filename) {
  if (!filename) return null;
  if (_imgCache.has(filename)) return _imgCache.get(filename);
  _imgCache.set(filename, null);
  const img = new Image();
  img.onload  = () => { _imgCache.set(filename, img); draw(); };
  img.onerror = () => _imgCache.set(filename, null);
  img.src = `/images/${encodeURIComponent(filename)}`;
  return null;
}

export function initRenderer(c) {
  canvas = c;
  ctx = c.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}

function resize() {
  canvas.width  = canvas.parentElement.clientWidth;
  canvas.height = canvas.parentElement.clientHeight;
}

// World→screen transform
function wx(worldX) { return (worldX * TILE_SIZE + S.cam.x) * S.cam.scale; }
function wy(worldY) { return (worldY * TILE_SIZE + S.cam.y) * S.cam.scale; }
const TS = () => TILE_SIZE * S.cam.scale;

export function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0c0c18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const ts = TS();
  const visible = getVisibleRange();

  // ── Tiles ───────────────────────────────────────────
  for (let y = visible.y0; y <= visible.y1; y++) {
    for (let x = visible.x0; x <= visible.x1; x++) {
      const tile = getTile(x, y);
      const sx = wx(x), sy = wy(y);

      ctx.fillStyle = TC[tile] ?? TC[0];
      ctx.fillRect(sx, sy, ts, ts);

      if (TC_STROKE[tile]) {
        ctx.strokeStyle = TC_STROKE[tile];
        ctx.lineWidth = 1;
        ctx.strokeRect(sx+.5, sy+.5, ts-1, ts-1);
      }

      // Door HP bar
      if (tile === TILE.DOOR) {
        const key = `${x},${y}`;
        const dh = S.doorHealth[key];
        if (dh) drawDoorHp(sx, sy, ts, dh);
      }
    }
  }

  // ── Grid lines (subtle) ─────────────────────────────
  if (ts >= 6) {
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = .5;
    for (let y = visible.y0; y <= visible.y1 + 1; y++) {
      ctx.beginPath(); ctx.moveTo(wx(visible.x0), wy(y)); ctx.lineTo(wx(visible.x1+1), wy(y)); ctx.stroke();
    }
    for (let x = visible.x0; x <= visible.x1 + 1; x++) {
      ctx.beginPath(); ctx.moveTo(wx(x), wy(visible.y0)); ctx.lineTo(wx(x), wy(visible.y1+1)); ctx.stroke();
    }
  }

  // ── Movement range ──────────────────────────────────
  if (S.moveRange.size) {
    ctx.fillStyle   = 'rgba(70,140,255,0.22)';
    ctx.strokeStyle = 'rgba(70,140,255,0.7)';
    ctx.lineWidth = 1;
    for (const key of S.moveRange) {
      const [kx, ky] = key.split(',').map(Number);
      const sx = wx(kx), sy = wy(ky);
      ctx.fillRect(sx, sy, ts, ts);
      ctx.strokeRect(sx+.5, sy+.5, ts-1, ts-1);
    }
  }

  // ── Turret AOE rings ────────────────────────────────
  for (const e of S.entities) {
    if (e.dead || e.aoeRange <= 0) continue;
    const cx = wx(e.x) + ts/2, cy = wy(e.y) + ts/2;
    const r  = e.aoeRange * ts;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI*2);
    ctx.fillStyle   = 'rgba(255,200,50,0.07)';
    ctx.strokeStyle = 'rgba(255,200,50,0.4)';
    ctx.lineWidth = 1.5;
    ctx.fill(); ctx.stroke();
  }

  // ── Entities ────────────────────────────────────────
  for (const e of S.entities) {
    if (e.dead) continue;
    drawEntity(e, ts);
  }

  // ── Selection highlight ─────────────────────────────
  const sel = S.entities.find(e => !e.dead && e.id === S.selectedId);
  if (sel) {
    const sx = wx(sel.x), sy = wy(sel.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx+1, sy+1, ts-2, ts-2);
  }
}

function drawEntity(e, ts) {
  const sx = wx(e.x), sy = wy(e.y);
  const pad = ts * .1;
  const inner = ts - pad*2;
  const r = inner / 2;
  const cx = sx + ts/2, cy = sy + ts/2;

  // Team ring
  ctx.fillStyle = RING[e.team] ?? '#888';
  ctx.beginPath();
  ctx.arc(cx, cy, r+2, 0, Math.PI*2);
  ctx.fill();

  // Body fill or character image
  const img = getImage(e.image);
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = EC[e.type] ?? '#aaa';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI*2);
    ctx.fill();

    if (ts >= 10) {
      ctx.fillStyle = S.movedIds.has(e.id) ? 'rgba(0,0,0,0.55)' : '#000';
      ctx.font = `bold ${Math.max(8, ts*.45)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(e.name[0].toUpperCase(), cx, cy);
    }
  }

  // "Already moved" dim overlay + checkmark
  if (S.movedIds.has(e.id)) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI*2);
    ctx.fill();

    if (ts >= 10) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = Math.max(1.5, ts * .1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const s = ts * .13;
      ctx.beginPath();
      ctx.moveTo(cx - s*1.2, cy);
      ctx.lineTo(cx - s*.2, cy + s);
      ctx.lineTo(cx + s*1.2, cy - s);
      ctx.stroke();
    }
  }

  // HP bar (below entity)
  const barW = ts * .9;
  const barH = Math.max(2, ts * .12);
  const bx = sx + (ts - barW)/2;
  const by = sy + ts - barH - 1;
  const pct = e.hp / e.maxHp;

  ctx.fillStyle = '#111';
  ctx.fillRect(bx, by, barW, barH);
  ctx.fillStyle = hpColor(pct);
  ctx.fillRect(bx, by, barW * pct, barH);

  // Buff dots
  if (e.buffs.length > 0 && ts >= 10) {
    const dotR = Math.max(2, ts*.08);
    for (let i = 0; i < Math.min(e.buffs.length, 5); i++) {
      ctx.fillStyle = '#cc88ff';
      ctx.beginPath();
      ctx.arc(sx + pad + i*(dotR*2+1) + dotR, sy + 2, dotR, 0, Math.PI*2);
      ctx.fill();
    }
  }
}

function drawDoorHp(sx, sy, ts, dh) {
  const pct = dh.hp / dh.maxHp;
  const bw = ts * .8;
  const bx = sx + (ts-bw)/2;
  const by = sy + ts - 4;
  ctx.fillStyle = '#111';
  ctx.fillRect(bx, by, bw, 3);
  ctx.fillStyle = hpColor(pct);
  ctx.fillRect(bx, by, bw*pct, 3);
}

function getVisibleRange() {
  return {
    x0: Math.max(0, Math.floor(-S.cam.x / TILE_SIZE)),
    y0: Math.max(0, Math.floor(-S.cam.y / TILE_SIZE)),
    x1: Math.min(GRID_W-1, Math.ceil((canvas.width  / S.cam.scale - S.cam.x) / TILE_SIZE)),
    y1: Math.min(GRID_H-1, Math.ceil((canvas.height / S.cam.scale - S.cam.y) / TILE_SIZE)),
  };
}

// Convert screen coords to grid coords
export function screenToGrid(sx, sy) {
  const wx = sx / S.cam.scale - S.cam.x;
  const wy = sy / S.cam.scale - S.cam.y;
  return { x: Math.floor(wx / TILE_SIZE), y: Math.floor(wy / TILE_SIZE) };
}

export { canvas };
