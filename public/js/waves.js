import { S, addEntity, entityAt } from './state.js';
import { ETYPE, TEAM } from './config.js';

export async function fetchWave(id) {
  const res = await fetch(`/api/wave/${id}`);
  if (!res.ok) throw new Error(`Wave ${id} not found`);
  return res.json();
}

export async function fetchBoss() {
  const res = await fetch('/api/boss');
  if (!res.ok) throw new Error('Boss not found');
  return res.json();
}

export function spawnWave(waveData) {
  for (const mob of waveData.mobs) {
    const lane = S.spawns[mob.lane] ?? S.spawns.bottom;
    const count = mob.count ?? 1;
    let placed = 0;
    for (const pt of lane) {
      if (placed >= count) break;
      const pos = freeNear(pt.x, pt.y);
      if (!pos) continue;
      addEntity({
        type:      mob.boss ? ETYPE.BOSS : ETYPE.MOB,
        team:      TEAM.BAD,
        name:      mob.name,
        hp:        mob.hp,
        maxHp:     mob.hp,
        moveRange: mob.move ?? 3,
        aoeRange:  0,
        image:     mob.image   ?? null,
        special:   mob.special ?? '',
        info:      mob.info    ?? '',
        x: pos.x,
        y: pos.y,
      });
      placed++;
    }
    // If more count than spawn points, wrap
    let extra = count - placed;
    let tries = 0;
    while (extra > 0 && tries < 50) {
      const pt = lane[tries % lane.length];
      const pos = freeNear(pt.x, pt.y);
      if (pos) {
        addEntity({ type: mob.boss ? ETYPE.BOSS : ETYPE.MOB, team: TEAM.BAD, name: mob.name, hp: mob.hp, maxHp: mob.hp, moveRange: mob.move??3, aoeRange:0, image: mob.image??null, special: mob.special??'', info: mob.info??'', x:pos.x, y:pos.y });
        extra--;
      }
      tries++;
    }
  }
}

function freeNear(x, y) {
  for (let d = 0; d <= 4; d++) {
    for (let dx = -d; dx <= d; dx++) {
      for (let dy = -d; dy <= d; dy++) {
        if (Math.abs(dx) !== d && Math.abs(dy) !== d) continue;
        const nx = x+dx, ny = y+dy;
        if (!entityAt(nx, ny)) return { x:nx, y:ny };
      }
    }
  }
  return null;
}
