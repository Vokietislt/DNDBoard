import { S, entityAt, addEntity, setTile, getTile } from './state.js';
import { TOOL, TILE, GRID_W, GRID_H } from './config.js';
import { screenToGrid } from './render.js';
import { calcMoveRange } from './movement.js';
import { updateSelPanel, updateTurnPanel } from './ui.js';

let redraw;
let panning = false;
let panStart = { mx:0, my:0, cx:0, cy:0 };
let lastTap = 0;

export function initInput(canvas, redrawFn) {
  redraw = redrawFn;

  canvas.addEventListener('mousedown',  onMouseDown);
  canvas.addEventListener('mousemove',  onMouseMove);
  canvas.addEventListener('mouseup',    onMouseUp);
  canvas.addEventListener('wheel',      onWheel, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mouseleave', () => { panning = false; hideTooltip(); });
}

function onMouseDown(e) {
  if (e.button === 1 || e.button === 2) {
    // Middle/right click: pan
    panning = true;
    panStart = { mx: e.clientX, my: e.clientY, cx: S.cam.x, cy: S.cam.y };
    return;
  }

  const { x, y } = screenToGrid(e.offsetX, e.offsetY);
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return;

  switch (S.tool) {
    case TOOL.SELECT: handleSelect(x, y); break;
    case TOOL.WALL:     setTile(x, y, TILE.WALL);     redraw(); break;
    case TOOL.OBSTACLE: setTile(x, y, TILE.OBSTACLE); redraw(); break;
    case TOOL.ERASE:    handleErase(x, y); break;
    case TOOL.PLACE:    handlePlace(x, y); break;
  }
}

function handleSelect(x, y) {
  // Check if clicking a highlighted movement tile while entity selected
  const key = `${x},${y}`;
  if (S.moveRange.has(key) && S.selectedId) {
    const e = S.entities.find(en => !en.dead && en.id === S.selectedId);
    if (e) { e.x = x; e.y = y; S.movedIds.add(e.id); }
    S.moveRange = new Set();
    updateSelPanel();
    redraw();
    return;
  }

  // Select entity at tile
  const entity = entityAt(x, y);
  if (entity) {
    S.selectedId = entity.id;
    S.moveRange  = calcMoveRange(entity);
  } else {
    S.selectedId = null;
    S.moveRange  = new Set();
    // Click on door — open damage/heal dialog
    const tile = getTile(x, y);
    if (tile === TILE.DOOR) {
      const dh = S.doorHealth[key];
      if (dh) showDoorDialog(x, y, dh);
    }
  }
  updateSelPanel();
  redraw();
}

function handleErase(x, y) {
  const tile = getTile(x, y);
  if (tile === TILE.OBSTACLE) { setTile(x, y, TILE.FLOOR); redraw(); return; }
  if (tile === TILE.WALL) { setTile(x, y, TILE.FLOOR); redraw(); return; }
  const e = entityAt(x, y);
  if (e) { e.dead = true; if (S.selectedId === e.id) { S.selectedId = null; S.moveRange = new Set(); } updateSelPanel(); redraw(); }
}

function handlePlace(x, y) {
  if (!S.pendingEntity) return;
  if (entityAt(x, y)) { alert('Tile occupied'); return; }
  addEntity({ ...S.pendingEntity, x, y });
  S.pendingEntity = null;
  S.tool = TOOL.SELECT;
  document.querySelectorAll('.tool-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === 'select');
  });
  redraw();
}

function onMouseMove(e) {
  if (panning) {
    const dx = (e.clientX - panStart.mx) / S.cam.scale;
    const dy = (e.clientY - panStart.my) / S.cam.scale;
    S.cam.x = panStart.cx + dx;
    S.cam.y = panStart.cy + dy;
    redraw();
    return;
  }

  // Tooltip
  const { x, y } = screenToGrid(e.offsetX, e.offsetY);
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) { hideTooltip(); return; }

  const entity = entityAt(x, y);
  const tip = document.getElementById('tooltip');

  if (entity) {
    const buffList = entity.buffs.map(b => `${b.name}(${b.turns}t)`).join(', ');
    tip.innerHTML = `<b>${entity.name}</b><br>HP ${entity.hp}/${entity.maxHp}${entity.special ? `<br><span style="color:#ffcc66">${entity.special}</span>` : ''}<br>${entity.team} ${entity.type}${buffList ? '<br>'+buffList : ''}${entity.aoeRange ? '<br>AOE '+entity.aoeRange : ''}`;
    tip.style.display = 'block';
    tip.style.left = (e.offsetX + 14) + 'px';
    tip.style.top  = (e.offsetY + 14) + 'px';
  } else {
    const tile = getTile(x, y);
    const key = `${x},${y}`;
    if (tile === TILE.DOOR && S.doorHealth[key]) {
      const dh = S.doorHealth[key];
      tip.innerHTML = `Door HP: ${dh.hp}/${dh.maxHp}`;
      tip.style.display = 'block';
      tip.style.left = (e.offsetX + 14) + 'px';
      tip.style.top  = (e.offsetY + 14) + 'px';
    } else {
      hideTooltip();
    }
  }
}

function onMouseUp(e) { panning = false; }

function showDoorDialog(x, y, dh) {
  const bg = document.getElementById('modal-bg');
  document.getElementById('modal-title').textContent = `Door (${x},${y}) — HP ${dh.hp}/${dh.maxHp}`;
  document.getElementById('modal-body').innerHTML = `
    <label>Amount</label>
    <input id="m-door-amt" type="number" min="0" value="10">
    <div style="display:flex;gap:6px;margin-top:6px">
      <button id="m-door-dmg" style="flex:1;background:#e94560;color:#fff;border:none;border-radius:5px;padding:7px;cursor:pointer">Damage</button>
      <button id="m-door-heal" style="flex:1;background:#163326;color:#4cff8a;border:1px solid #1e4a36;border-radius:5px;padding:7px;cursor:pointer">Heal</button>
    </div>`;
  bg.classList.remove('hidden');

  const close = () => bg.classList.add('hidden');
  document.getElementById('modal-ok').style.display = 'none';
  document.getElementById('modal-cancel').onclick = close;

  document.getElementById('m-door-dmg').onclick = () => {
    const amt = parseInt(document.getElementById('m-door-amt').value) || 0;
    dh.hp = Math.max(0, dh.hp - amt);
    if (dh.hp === 0) {
      setTile(x, y, TILE.FLOOR);
      delete S.doorHealth[`${x},${y}`];
    }
    redraw(); close();
  };

  document.getElementById('m-door-heal').onclick = () => {
    const amt = parseInt(document.getElementById('m-door-amt').value) || 0;
    dh.hp = Math.min(dh.maxHp, dh.hp + amt);
    redraw(); close();
  };
}

function onWheel(e) {
  e.preventDefault();
  if (e.ctrlKey) {
    // Ctrl+scroll → zoom toward mouse
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const mx = e.offsetX, my = e.offsetY;
    S.cam.x = mx / S.cam.scale - mx / (S.cam.scale * factor) + S.cam.x;
    S.cam.y = my / S.cam.scale - my / (S.cam.scale * factor) + S.cam.y;
    S.cam.scale = Math.min(6, Math.max(0.2, S.cam.scale * factor));
  } else if (e.shiftKey) {
    // Shift+scroll → pan horizontally
    S.cam.x -= e.deltaY / S.cam.scale;
  } else {
    // Plain scroll → pan vertically (deltaX handles trackpad horizontal)
    S.cam.x -= e.deltaX / S.cam.scale;
    S.cam.y -= e.deltaY / S.cam.scale;
  }
  redraw();
}

function hideTooltip() {
  document.getElementById('tooltip').style.display = 'none';
}

// Drag-paint for wall/obstacle tools
let painting = false;
document.addEventListener('mousedown', e => { if (e.button === 0) painting = true; });
document.addEventListener('mouseup',   () => { painting = false; });
