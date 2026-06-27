import { S, selectedEntity, removeEntity, addEntity, entityById } from './state.js';
import { endTurn, addBuff } from './turns.js';
import { fetchWave, fetchBoss, spawnWave } from './waves.js';
import { calcMoveRange } from './movement.js';
import { TOOL, TEAM, ETYPE } from './config.js';
import { hpColor } from './config.js';

// Modal helpers
function modal(title, bodyHTML, onOk) {
  const bg = document.getElementById('modal-bg');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHTML;
  document.getElementById('modal-ok').style.display = '';
  bg.classList.remove('hidden');
  const ok = document.getElementById('modal-ok');
  const cancel = document.getElementById('modal-cancel');
  const close = () => bg.classList.add('hidden');
  ok.onclick = () => { onOk(bg); close(); };
  cancel.onclick = close;
}

function numModal(title, label, onOk) {
  modal(title, `<label>${label}</label><input id="m-num" type="number" min="0" value="5">`, () => {
    const v = parseInt(document.getElementById('m-num').value) || 0;
    onOk(v);
  });
}

function textModal(title, fields, onOk) {
  const html = fields.map(f => `<label>${f.label}</label>${f.type === 'textarea' ? `<textarea id="${f.id}">${f.value??''}</textarea>` : `<input id="${f.id}" type="${f.type??'text'}" value="${f.value??''}" placeholder="${f.placeholder??''}">`}`).join('');
  modal(title, html, () => {
    const vals = {};
    fields.forEach(f => { const el = document.getElementById(f.id); vals[f.id] = el ? el.value : ''; });
    onOk(vals);
  });
}

// Update sidebar selected entity panel
export function updateSelPanel() {
  const panel = document.getElementById('sel-panel');
  const e = selectedEntity();
  if (!e) { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');

  document.getElementById('sel-name').textContent = `${e.name} (${e.type} / ${e.team})`;

  const pct = e.hp / e.maxHp;
  const fill = document.getElementById('sel-hp-fill');
  fill.style.width = (pct*100) + '%';
  fill.style.background = hpColor(pct);

  const hpText = `HP ${e.hp} / ${e.maxHp}  |  Move ${e.moveRange}${e.aoeRange ? '  |  AOE '+e.aoeRange : ''}`;
  const hpEl = document.getElementById('sel-hp-text');
  hpEl.innerHTML = hpText
    + (e.special ? `<br><span style="color:#ffcc66;font-size:0.85em">${e.special}</span>` : '')
    + (e.info    ? `<br><span style="color:#aaaaaa;font-size:0.8em">${e.info}</span>`    : '');

  // Show entity portrait if available
  let imgEl = document.getElementById('sel-portrait');
  if (!imgEl) {
    imgEl = document.createElement('img');
    imgEl.id = 'sel-portrait';
    imgEl.style.cssText = 'width:100%;border-radius:6px;margin-bottom:6px;display:none';
    const panel = document.getElementById('sel-panel');
    panel.insertBefore(imgEl, panel.querySelector('.hp-bar'));
  }
  if (e.image) {
    imgEl.src = `/images/${encodeURIComponent(e.image)}`;
    imgEl.style.display = 'block';
  } else {
    imgEl.style.display = 'none';
  }

  const buffsEl = document.getElementById('sel-buffs');
  buffsEl.innerHTML = e.buffs.map(b => `<span class="buff-chip" title="Remove" data-buff="${b.name}">${b.name} (${b.turns}t)</span>`).join('');
  buffsEl.querySelectorAll('.buff-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      e.buffs = e.buffs.filter(b => b.name !== chip.dataset.buff);
      updateSelPanel();
    });
  });
}

export function updateTurnPanel() {
  document.getElementById('turn-num').textContent = `Turn ${S.turn}`;
  const badge = document.getElementById('phase-badge');
  badge.textContent = S.phase === 'good' ? 'Good Team' : 'Bad Team';
  badge.className = S.phase;
}

export function updateWaveButtons() {
  document.querySelectorAll('.wave-btn[data-wave]').forEach(btn => {
    const w = btn.dataset.wave;
    if (S.wavesSpawned.has(w)) {
      btn.classList.add('done');
      btn.disabled = false;
    }
  });
  // Unlock next wave button after previous is done
  const order = ['1','2','3','4'];
  let unlockNext = true;
  for (const w of order) {
    const btn = document.querySelector(`.wave-btn[data-wave="${w}"]`);
    if (!btn) continue;
    if (unlockNext) btn.disabled = false;
    if (!S.wavesSpawned.has(w)) { unlockNext = false; }
  }
  // Boss unlocks after wave 4
  document.getElementById('btn-boss').disabled = !S.wavesSpawned.has('4');
}

export function initUI(redraw) {
  // ── End turn ───────────────────────────────────────
  document.getElementById('btn-end-turn').addEventListener('click', () => {
    S.moveRange = new Set();
    S.selectedId = null;
    endTurn();
    updateTurnPanel();
    updateSelPanel();
    redraw();
  });

  // ── Tools ──────────────────────────────────────────
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      S.tool = btn.dataset.tool;
      S.pendingEntity = null;
      S.moveRange = new Set();
      redraw();
    });
  });

  // ── Add entity ─────────────────────────────────────
  document.getElementById('btn-add-entity').addEventListener('click', () => {
    const name = document.getElementById('inp-name').value.trim();
    if (!name) { alert('Enter a name'); return; }
    const maxHp    = parseInt(document.getElementById('inp-hp').value)   || 30;
    const moveRange= parseInt(document.getElementById('inp-move').value) || 3;
    const aoeRange = parseInt(document.getElementById('inp-aoe').value)  || 0;
    S.pendingEntity = {
      name, maxHp, hp: maxHp, moveRange, aoeRange,
      type: document.getElementById('inp-type').value,
      team: document.getElementById('inp-team').value,
    };
    S.tool = TOOL.PLACE;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    alert(`Click on the map to place "${name}"`);
  });

  // ── Selected entity actions ────────────────────────
  document.getElementById('btn-dmg').addEventListener('click', () => {
    const e = selectedEntity(); if (!e) return;
    numModal('Damage', 'Amount:', amt => {
      e.hp = Math.max(0, e.hp - amt);
      if (e.hp === 0) e.dead = true;
      updateSelPanel(); redraw();
    });
  });

  document.getElementById('btn-heal').addEventListener('click', () => {
    const e = selectedEntity(); if (!e) return;
    numModal('Heal', 'Amount:', amt => {
      e.hp = Math.min(e.maxHp, e.hp + amt);
      updateSelPanel(); redraw();
    });
  });

  document.getElementById('btn-buff').addEventListener('click', () => {
    const e = selectedEntity(); if (!e) return;
    textModal('Add Buff', [
      { id:'bname', label:'Buff name', placeholder:'Shield, Poison...' },
      { id:'bturns', label:'Turns', type:'number', value:'3' },
    ], vals => {
      if (!vals.bname.trim()) return;
      addBuff(e, vals.bname.trim(), parseInt(vals.bturns)||1);
      updateSelPanel(); redraw();
    });
  });

  document.getElementById('btn-kill').addEventListener('click', () => {
    const e = selectedEntity(); if (!e) return;
    if (confirm(`Remove ${e.name}?`)) {
      removeEntity(e.id);
      S.moveRange = new Set();
      updateSelPanel(); redraw();
    }
  });

  document.getElementById('btn-flip').addEventListener('click', () => {
    const e = selectedEntity(); if (!e) return;
    e.team = e.team === TEAM.GOOD ? TEAM.BAD : TEAM.GOOD;
    updateSelPanel(); redraw();
  });

  document.getElementById('btn-edit').addEventListener('click', () => {
    const e = selectedEntity(); if (!e) return;
    textModal('Edit Entity', [
      { id:'ename', label:'Name', value: e.name },
      { id:'emaxhp', label:'Max HP', type:'number', value: e.maxHp },
      { id:'erange', label:'Move range', type:'number', value: e.moveRange },
      { id:'eaoe', label:'AOE range', type:'number', value: e.aoeRange },
    ], vals => {
      e.name      = vals.ename.trim() || e.name;
      e.maxHp     = parseInt(vals.emaxhp)  || e.maxHp;
      e.hp        = Math.min(e.hp, e.maxHp);
      e.moveRange = parseInt(vals.erange)  || e.moveRange;
      e.aoeRange  = parseInt(vals.eaoe)    ?? e.aoeRange;
      updateSelPanel(); redraw();
    });
  });

  // ── Waves ──────────────────────────────────────────
  document.querySelectorAll('.wave-btn[data-wave]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const w = btn.dataset.wave;
      try {
        const data = await fetchWave(w);
        spawnWave(data);
        S.wavesSpawned.add(w);
        btn.classList.add('done');
        updateWaveButtons();
        redraw();
      } catch(err) { alert(`Could not load wave ${w}: ${err.message}`); }
    });
  });

  document.getElementById('btn-boss').addEventListener('click', async () => {
    try {
      const data = await fetchBoss();
      spawnWave(data);
      S.bossActive = true;
      document.getElementById('btn-boss').classList.add('done');
      // Show boss story if present
      if (data.story) showStory(data.story, data.choices ?? []);
      redraw();
    } catch(err) { alert(`Could not load boss: ${err.message}`); }
  });


  // ── Session ────────────────────────────────────────
  document.getElementById('btn-save').addEventListener('click', async () => {
    const { serialize } = await import('./state.js');
    await fetch('/api/session', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(serialize()) });
    alert('Session saved!');
  });

  document.getElementById('btn-load').addEventListener('click', async () => {
    const res = await fetch('/api/session');
    const data = await res.json();
    if (!data) { alert('No saved session found'); return; }
    const { deserialize } = await import('./state.js');
    deserialize(data);
    updateTurnPanel();
    updateSelPanel();
    updateWaveButtons();
    redraw();
  });

  document.getElementById('btn-new').addEventListener('click', () => {
    if (!confirm('Start new session? All unsaved progress will be lost.')) return;
    location.reload();
  });

}


function showStory(story, choices) {
  const bg = document.getElementById('story-bg');
  document.getElementById('story-title').textContent = story.title ?? 'THE BOSS SPEAKS';
  document.getElementById('story-text').textContent  = story.text  ?? story;
  const choicesEl = document.getElementById('story-choices');
  choicesEl.innerHTML = '';
  for (const c of choices) {
    const btn = document.createElement('button');
    btn.className = `story-choice ${c.class ?? 'dismiss'}`;
    btn.textContent = c.label;
    btn.addEventListener('click', () => { bg.classList.add('hidden'); if (c.flipAll) flipAllGoodToBad(); });
    choicesEl.appendChild(btn);
  }
  if (!choices.length) {
    const btn = document.createElement('button');
    btn.className = 'story-choice dismiss'; btn.textContent = 'Close';
    btn.addEventListener('click', () => bg.classList.add('hidden'));
    choicesEl.appendChild(btn);
  }
  bg.classList.remove('hidden');
}

function flipAllGoodToBad() {
  for (const e of S.entities) {
    if (!e.dead && e.team === TEAM.GOOD && e.type !== ETYPE.PLAYER) e.team = TEAM.BAD;
  }
}
