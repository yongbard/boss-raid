// 보스 2 모래 여왕: 늪·기둥·잠행·풍뎅이·신기루·모래 폭풍·회오리·매장
import type { Boss, Player, World } from './types';
import { addHazard, hidden } from './world';
import { clampToArena } from './geom';
import { phaseMax, thinkWith } from './boss';
import { HIT } from '../data/hit';
import { QUEEN as Q } from '../data/queen';
import { ARENA_R } from '../data/arena';

export function createQueen(w: World): Boss[] {
  const hp = Q.hp * w.mods.bossHp;
  return [{ id: w.nextId++, x: Q.x, y: Q.y, r: Q.r, hp, maxHp: hp, nextPatternAt: w.t + Q.firstAt, lastPattern: 0 }];
}

export function availableQueen(w: World, b: Boss): number[] {
  const max = phaseMax(b, Q.phase2, Q.phase3);
  const safeUp = w.hazards.some(h => h.shape.k === 'safe');
  const decoys = w.adds.some(a => a.decoy);
  return Array.from({ length: max }, (_, i) => i + 1).filter(n => n !== b.lastPattern
    && !(n === 3 && hidden(w, b)) && !(n === 5 && decoys) && !(n === 8 && (safeUp || !w.mods.finale)));
}

export const thinkQueen = (w: World, b: Boss): void => thinkWith(w, b, availableQueen, runQueen, Q.gap, { phase2: Q.phase2, phase3: Q.phase3, solo: [3, 5, 8], cd: Q.cd, finale: 8 });

const alive = (w: World) => w.players.filter(p => p.alive);

/** 투기장 한쪽 밖에서 반대쪽으로 지나가는 풍뎅이 한 줄. 연속 gapCount 칸이 빈다.
 *  lead × 예고 배율 초만큼 밖에서 시작해 다가오는 게 보이게 한다(가장자리에 선 사람이 바로 맞지 않게) */
function beetles(w: World, angle: number, from: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle), n = Q.p4.count;
  const start = ARENA_R + Q.p4.speed * Q.p4.lead * w.mods.warn;
  const gap = Math.floor(w.rng() * (n - Q.p4.gapCount + 1));
  for (let i = 0; i < n; i++) {
    if (i >= gap && i < gap + Q.p4.gapCount) continue;
    const off = (i - (n - 1) / 2) * Q.p4.spacing;
    w.bullets.push({ x: -dx * start - dy * off, y: -dy * start + dx * off, vx: dx * Q.p4.speed, vy: dy * Q.p4.speed,
      r: Q.p4.r, dmg: Q.p4.dmg, from, until: from + (start + ARENA_R) / Q.p4.speed });
  }
}

/** 패턴 n 을 시작하고 보스가 묶이는 시간(초)을 돌려준다 */
export function runQueen(w: World, b: Boss, n: number): number {
  const ps = alive(w);
  const target: Player = ps[Math.floor(w.rng() * ps.length)];
  switch (n) {
    case 1:
      for (const p of ps)
        addHazard(w, { k: 'circle', x: p.x, y: p.y, r: Q.p1.r },
          { warn: Q.p1.warn, active: Q.p1.active, dmg: Q.p1.dmg, tick: Q.p1.tick, slow: Q.p1.slow }).pull = Q.p1.pull;
      return Q.p1.busy;
    case 2:
      for (let i = 0; i < Q.p2.count; i++) {
        const p = ps[i % ps.length], a = w.rng() * Math.PI * 2, d = Math.sqrt(w.rng()) * Q.p2.within;
        const c = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
        clampToArena(c);
        addHazard(w, { k: 'circle', ...c, r: Q.p2.r }, { warn: Q.p2.warn + Q.p2.delay * i, active: Q.p2.active, dmg: Q.p2.dmg });
      }
      return Q.p2.busy;
    case 3: { // 숨는 동안 대상 발밑에 예고, 끝나는 순간 그 자리로 나오며 피해
      const at = w.t + Q.p3.hide * w.mods.warn;
      const spot = { x: target.x, y: target.y };
      clampToArena(spot, b.r);
      b.hiddenUntil = at;
      b.charge = undefined;
      b.move = { ...spot, at };
      addHazard(w, { k: 'circle', ...spot, r: Q.p3.r }, { warn: Q.p3.hide, active: Q.p3.active, dmg: Q.p3.dmg });
      return Q.p3.busy;
    }
    case 4: {
      const a = w.rng() * Math.PI * 2;
      beetles(w, a, w.t);
      beetles(w, a + Math.PI / 2, w.t + Q.p4.second);
      return Q.p4.busy;
    }
    case 5: { // 둘레 네 자리 중 하나로 옮기고 나머지에 가짜
      const base = w.rng() * Math.PI * 2, real = Math.floor(w.rng() * 4);
      for (let i = 0; i < 4; i++) {
        const x = Math.cos(base + (i * Math.PI) / 2) * Q.p5.ring, y = Math.sin(base + (i * Math.PI) / 2) * Q.p5.ring;
        if (i === real) { b.x = x; b.y = y; b.charge = undefined; }
        else w.adds.push({ id: w.nextId++, x, y, r: b.r, hp: 1, speed: 0, dmg: 0, decoy: true, until: w.t + Q.p5.life });
      }
      return Q.p5.busy;
    }
    case 6:
      w.fogUntil = w.t + Q.p6.time;
      return Q.p6.busy;
    case 7:
      for (let i = 0; i < Q.p7.count; i++) {
        const a = w.rng() * Math.PI * 2;
        const c = { x: b.x + Math.cos(a) * Q.p7.spread, y: b.y + Math.sin(a) * Q.p7.spread };
        clampToArena(c, Q.p7.r);
        addHazard(w, { k: 'circle', ...c, r: Q.p7.r }, { warn: Q.p7.warn, active: Q.p7.time, dmg: Q.p7.dmg, tick: Q.p7.tick }).chase = Q.p7.speed;
      }
      return Q.p7.busy;
    case 8: { // 매장: 숨고, 사람 발밑에서 시작해 쫓아오는 솟음 셋. 마지막에 그 자리로 나옴
      b.charge = undefined;
      for (let i = 0; i < Q.p8.count; i++) {
        const last = i === Q.p8.count - 1, p = ps[i % ps.length];
        const h = addHazard(w, { k: 'circle', x: p.x, y: p.y, r: last ? Q.p8.lastR : Q.p8.r },
          { warn: Q.p8.warn + Q.p8.every * i, active: Q.p8.active, dmg: last ? HIT.lethal : Q.p8.dmg, fx: 'rise' });
        h.stalk = { v: Q.p8.stalk, until: h.warnUntil - (last ? Q.p8.lastLock : Q.p8.lock) };
        if (last) { h.carry = b.id; b.hiddenUntil = h.warnUntil; }
      }
      return Q.p8.busy;
    }
  }
  throw new Error(`모래 여왕 패턴 ${n} 없음`);
}
