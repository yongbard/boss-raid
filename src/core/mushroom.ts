// 보스 1 버섯왕: 체력 구간으로 패턴을 고르고 장판·탄·졸개를 만든다
import type { Boss, Player, World } from './types';
import { addHazard } from './world';
import { clampToArena } from './geom';
import { MUSHROOM as M } from '../data/mushroom';

export function createMushroom(w: World): Boss[] {
  const hp = M.hp * w.mods.bossHp;
  return [{ id: w.nextId++, x: M.x, y: M.y, r: M.r, hp, maxHp: hp, nextPatternAt: w.t + M.firstAt, lastPattern: 0 }];
}

export function availablePatterns(w: World, b: Boss): number[] {
  const ratio = b.hp / b.maxHp;
  const max = ratio > M.phase2 ? 4 : ratio > M.phase3 ? 6 : 8;
  const all = Array.from({ length: max }, (_, i) => i + 1);
  const safeUp = w.hazards.some(h => h.shape.k === 'safe'); // 분열 뒤 두 보스의 숲의 분노가 겹치면 피할 곳이 없음
  return all.filter(n => n !== b.lastPattern && !(n === 7 && w.split) && !(n === 8 && (safeUp || !w.mods.finale)));
}

const pick = <T>(w: World, xs: T[]): T => xs[Math.floor(w.rng() * xs.length)];
const alive = (w: World) => w.players.filter(p => p.alive);

export function thinkMushroom(w: World, b: Boss): void {
  if (w.t < b.nextPatternAt || alive(w).length === 0) return;
  const n = pick(w, availablePatterns(w, b));
  const busy = runPattern(w, b, n);
  b.lastPattern = n;
  b.nextPatternAt = w.t + busy * w.mods.warn + M.gap; // easy 는 예고가 길어서 쉬는 시간도 같이 늘림
  w.pendingEvents.push({ type: 'pattern', bossId: b.id, pattern: n });
}

/** 보스 중심 탄 고리, gap 칸부터 gapCount 칸을 비움. from 전에는 탄이 멈춰 있고 맞지 않는다 */
function ring(w: World, b: Boss, gap: number, from: number) {
  const n = M.p6.count;
  for (let i = 0; i < n; i++) {
    if ((i - gap + n) % n < M.p6.gapCount) continue;
    const a = (i / n) * Math.PI * 2;
    w.bullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * M.p6.speed, vy: Math.sin(a) * M.p6.speed, r: M.p6.r,
      dmg: M.p6.dmg, from, until: from + M.p6.life });
  }
}

/** 숲의 분노 안전 원: 반지름 within 안, 서로 apart 이상, 살아 있는 사람마다 reach 안에 하나.
 *  아직 닿는 원이 없는 사람 쪽에 먼저 놓는다. 100번 안에 apart 를 못 맞추면 닿는 것만 지킨 마지막 후보 */
function safeSpots(w: World): { x: number; y: number; r: number }[] {
  const { count, r, within, apart, anchorJitter } = M.p8;
  const reach = (M.p8.reach - r) * Math.min(1, w.mods.warn) + r; // 예고가 짧으면(expert) 갈 수 있는 거리도 짧다
  const ps = alive(w);
  const inside = (x: number, y: number) => { const d = Math.hypot(x, y), k = d > within ? within / d : 1; return { x: x * k, y: y * k, r }; };
  let last: { x: number; y: number; r: number }[] = [];
  for (let tries = 0; tries < 100; tries++) {
    const cs: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < count; i++) {
      const open = ps.find(p => cs.every(c => Math.hypot(c.x - p.x, c.y - p.y) > reach));
      const a = w.rng() * Math.PI * 2, d = Math.sqrt(w.rng());
      cs.push(open
        ? inside(inside(open.x, open.y).x + Math.cos(a) * d * anchorJitter, inside(open.x, open.y).y + Math.sin(a) * d * anchorJitter)
        : inside(Math.cos(a) * d * within, Math.sin(a) * d * within));
    }
    const covered = ps.every(p => cs.some(c => Math.hypot(c.x - p.x, c.y - p.y) <= reach));
    if (covered) last = cs;
    if (covered && cs.every((c, i) => cs.every((o, j) => j <= i || Math.hypot(c.x - o.x, c.y - o.y) >= apart))) return cs;
  }
  return last;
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
      const from = w.t + M.p4.warn * w.mods.warn;
      b.charge = { vx: Math.cos(aim) * M.p4.speed, vy: Math.sin(aim) * M.p4.speed, from, until: from + M.p4.len / M.p4.speed };
      return M.p4.busy;
    }
    case 5:
      addHazard(w, { k: 'circle', x: target.x, y: target.y, r: M.p5.r },
        { warn: M.p5.warn, active: M.p5.active, dmg: 0, slow: M.p5.slow });
      return M.p5.busy;
    case 6: {
      const g1 = Math.floor(w.rng() * M.p6.count);
      const g2 = (g1 + 1 + Math.floor(w.rng() * (M.p6.count - 1))) % M.p6.count; // 첫 틈과 다른 자리
      ring(w, b, g1, w.t);
      ring(w, b, g2, w.t + M.p6.second);
      return M.p6.busy;
    }
    case 7: {
      if (w.split) return M.p7.busy;
      w.split = true;
      const half = b.hp / 2;
      const twin: Boss = { ...b, id: w.nextId++, charge: undefined, nextPatternAt: w.t + M.p7.busy + M.gap * 2 };
      const x0 = b.x;
      for (const [x, s] of [[b, -1], [twin, 1]] as const) {
        x.hp = half; x.r = M.p7.r; x.x = x0 + s * M.p7.offset;
        clampToArena(x, x.r);
      }
      w.bosses.push(twin);
      return M.p7.busy;
    }
    case 8:
      addHazard(w, { k: 'safe', circles: safeSpots(w) }, { warn: M.p8.warn, active: M.p8.active, dmg: M.p8.dmg });
      return M.p8.busy;
  }
  throw new Error(`버섯왕 패턴 ${n} 없음`);
}
