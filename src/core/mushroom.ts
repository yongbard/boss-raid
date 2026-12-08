// 보스 1 버섯왕: 체력 구간으로 패턴을 고르고 장판·탄·졸개를 만든다
import type { Boss, Player, World } from './types';
import { addHazard } from './world';
import { MUSHROOM as M } from '../data/mushroom';

export function createMushroom(w: World): Boss[] {
  return [{ id: w.nextId++, x: M.x, y: M.y, r: M.r, hp: M.hp, maxHp: M.hp, nextPatternAt: w.t + M.firstAt, lastPattern: 0 }];
}

export function availablePatterns(w: World, b: Boss): number[] {
  const ratio = b.hp / b.maxHp;
  const max = ratio > M.phase2 ? 4 : ratio > M.phase3 ? 6 : 8;
  const all = Array.from({ length: max }, (_, i) => i + 1);
  return all.filter(n => n !== b.lastPattern && !(n === 7 && w.split));
}

const pick = <T>(w: World, xs: T[]): T => xs[Math.floor(w.rng() * xs.length)];
const alive = (w: World) => w.players.filter(p => p.alive);

export function thinkMushroom(w: World, b: Boss): void {
  if (w.t < b.nextPatternAt || alive(w).length === 0) return;
  const n = pick(w, availablePatterns(w, b));
  const busy = runPattern(w, b, n);
  b.lastPattern = n;
  b.nextPatternAt = w.t + busy + M.gap;
  w.pendingEvents.push({ type: 'pattern', bossId: b.id, pattern: n });
}

/** 패턴 n 을 시작하고 보스가 묶이는 시간(초)을 돌려준다 */
export function runPattern(w: World, b: Boss, n: number): number {
  const target: Player = pick(w, alive(w));
  const aim = Math.atan2(target.y - b.y, target.x - b.x);
  switch (n) {
    case 1: {
      const ps = alive(w);
      for (let i = 0; i < M.p1.count; i++) {
        const p = ps[i % ps.length], a = w.rng() * Math.PI * 2, d = w.rng() * M.p1.jitter;
        addHazard(w, { k: 'circle', x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: M.p1.r },
          { warn: M.p1.warn, active: M.p1.active, dmg: M.p1.dmg, tick: M.p1.tick });
      }
      return M.p1.busy;
    }
    case 2:
      for (let i = 0; i < M.p2.count; i++) {
        const d = b.r + M.p2.spacing * (i + 1);
        addHazard(w, { k: 'circle', x: b.x + Math.cos(aim) * d, y: b.y + Math.sin(aim) * d, r: M.p2.r },
          { warn: M.p2.warn + M.p2.delay * i, active: M.p2.active, dmg: M.p2.dmg });
      }
      return M.p2.busy;
    case 3:
      for (let i = 0; i < M.p3.count; i++) {
        const a = (i / M.p3.count) * Math.PI * 2;
        w.adds.push({ id: w.nextId++, x: b.x + Math.cos(a) * M.p3.ring, y: b.y + Math.sin(a) * M.p3.ring,
          r: M.p3.r, hp: M.p3.hp, speed: M.p3.speed, dmg: M.p3.dmg });
      }
      return M.p3.busy;
    case 4: {
      addHazard(w, { k: 'rect', x: b.x, y: b.y, angle: aim, len: M.p4.len, w: M.p4.w },
        { warn: M.p4.warn, active: M.p4.active, dmg: M.p4.dmg });
      const from = w.t + M.p4.warn;
      b.charge = { vx: Math.cos(aim) * M.p4.speed, vy: Math.sin(aim) * M.p4.speed, from, until: from + M.p4.len / M.p4.speed };
      return M.p4.busy;
    }
  }
  throw new Error(`버섯왕 패턴 ${n} 없음`);
}
