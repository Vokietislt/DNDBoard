import { initGrid, S, addEntity } from './state.js';
import { buildDefaultLayout, MAP_CENTER } from './layout.js';
import { initRenderer, draw, screenToGrid } from './render.js';
import { initInput } from './input.js';
import { initUI, updateTurnPanel, updateWaveButtons, updateSelPanel } from './ui.js';
import { TILE, TILE_SIZE } from './config.js';
import { setTile } from './state.js';

const canvas = document.getElementById('board');

function redraw() { draw(); }

// Boot
initGrid();
buildDefaultLayout();
initRenderer(canvas);
initInput(canvas, redraw);
initUI(redraw);
updateTurnPanel();
updateWaveButtons();

S.cam.scale = 1;
S.cam.x = 0;
S.cam.y = 0;

redraw();

// Spawn player characters from data/players.json
fetch('/api/players').then(r => r.json()).then(players => {
  for (const p of players) addEntity(p);
  redraw();
});

// Center on the map once the browser has finished layout
requestAnimationFrame(() => {
  S.cam.x = canvas.width  / 2 - MAP_CENTER.x * TILE_SIZE;
  S.cam.y = canvas.height / 2 - MAP_CENTER.y * TILE_SIZE;
  redraw();
});

// Drag-paint walls/obstacles while holding mouse down and moving
canvas.addEventListener('mousemove', e => {
  if (!(e.buttons & 1)) return;
  if (S.tool !== 'wall' && S.tool !== 'obstacle' && S.tool !== 'erase') return;
  const { x, y } = screenToGrid(e.offsetX, e.offsetY);
  const key = `${x},${y}`;
  if (key === canvas._lastPaint) return;
  canvas._lastPaint = key;

  if (S.tool === 'wall')     setTile(x, y, TILE.WALL);
  if (S.tool === 'obstacle') setTile(x, y, TILE.OBSTACLE);
  if (S.tool === 'erase') {
    const t = S.grid[y]?.[x];
    if (t === TILE.WALL || t === TILE.OBSTACLE) setTile(x, y, TILE.FLOOR);
  }
  redraw();
});

canvas.addEventListener('mouseup', () => { canvas._lastPaint = ''; });

// Keyboard shortcuts
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  switch (e.key) {
    case 'Escape':
      S.selectedId = null;
      S.moveRange = new Set();
      S.pendingEntity = null;
      S.tool = 'select';
      document.querySelectorAll('.tool-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.tool === 'select'));
      updateSelPanel();
      redraw();
      break;
    case 'w': case 'W': setActiveTool('wall');     break;
    case 'b': case 'B': setActiveTool('obstacle'); break;
    case 'x': case 'X': setActiveTool('erase');    break;
    case 'v': case 'V': setActiveTool('select');   break;
    case 's': case 'S':
      if (e.ctrlKey) { e.preventDefault(); document.getElementById('btn-save').click(); }
      break;
  }
});

function setActiveTool(tool) {
  S.tool = tool;
  document.querySelectorAll('.tool-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.tool === tool));
}
