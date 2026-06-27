import { S } from './state.js';

export function endTurn() {
  if (S.phase === 'good') {
    S.phase = 'bad';
  } else {
    S.phase = 'good';
    S.turn++;
    tickBuffs();
  }
  S.selectedId  = null;
  S.moveRange   = new Set();
  S.movedIds    = new Set();
}

function tickBuffs() {
  for (const e of S.entities) {
    if (e.dead) continue;
    e.buffs = e.buffs
      .map(b => ({ ...b, turns: b.turns - 1 }))
      .filter(b => b.turns > 0);
  }
}

export function addBuff(entity, name, turns) {
  // Remove if same name already exists, refresh instead
  entity.buffs = entity.buffs.filter(b => b.name !== name);
  entity.buffs.push({ name, turns });
}

export function removeBuff(entity, name) {
  entity.buffs = entity.buffs.filter(b => b.name !== name);
}
