// 보스 공통: 패턴 고르기·쉬는 시간, 안전 원 고르기
import type { Boss, World } from './types';

const pick = <T>(w: World, xs: T[]): T => xs[Math.floor(w.rng() * xs.length)];
const alive = (w: World) => w.players.filter(p => p.alive);

export interface ThinkOpts { phase2: number; phase3: number; solo: number[]; cd: Record<number, number>; finale: number }

/** 쉴 차례가 끝났으면 available 중 쿨이 끝난 것 하나를 골라 run 하고(다 쿨이면 가장 먼저 끝나는 것), busy × 예고 배율 + gap 뒤에 다음 패턴.
 *  3구간에 처음 들어가면 즉사 패턴(o.finale)을 먼저. mods.overlap 구간부터는 solo 가 아닌 패턴 하나를 같이 쓴다
 *  (solo = 보스 자리를 바꾸거나 안전 원이 겹치거나 못 피하게 묶는 것). 보스가 둘(분열)이면 겹치지 않음 */
export function thinkWith(w: World, b: Boss, available: (w: World, b: Boss) => number[],
  run: (w: World, b: Boss, n: number) => number, gap: number, o: ThinkOpts): void {
  if (w.t < b.nextPatternAt || alive(w).length === 0) return;
  const avail = available(w, b), ratio = b.hp / b.maxHp;
  const ready = (b.readyAt ??= {}), at = (n: number) => ready[n] ?? 0;
  const free = (xs: number[]) => xs.filter(n => w.t >= at(n));
  const use = (n: number) => { ready[n] = w.t + (o.cd[n] ?? 0); w.pendingEvents.push({ type: 'pattern', bossId: b.id, pattern: n }); return run(w, b, n); };
  let n: number;
  if (ratio <= o.phase3 && !b.finaleDone && avail.includes(o.finale)) { n = o.finale; b.finaleDone = true; }
  else n = free(avail).length ? pick(w, free(avail)) : avail.reduce((m, x) => (at(x) < at(m) ? x : m));
  let busy = use(n);
  b.lastPattern = n;
  const from = w.mods.overlap === 2 ? o.phase2 : o.phase3;
  const rest = free(avail).filter(m => m !== n && !o.solo.includes(m));
  if (w.mods.overlap && w.bosses.length === 1 && ratio <= from && !o.solo.includes(n) && rest.length)
    busy = Math.max(busy, use(pick(w, rest)));
  b.nextPatternAt = w.t + busy * w.mods.warn + gap; // easy 는 예고가 길어서 쉬는 시간도 같이 늘림
}

/** 체력 구간별로 쓸 수 있는 패턴 수: 1구간 4, 2구간 6, 3구간 8 */
export const phaseMax = (b: Boss, phase2: number, phase3: number) => {
  const ratio = b.hp / b.maxHp;
  return ratio > phase2 ? 4 : ratio > phase3 ? 6 : 8;
};

export interface SafeOpts { count: number; r: number; within: number; apart: number; reach: number; anchorJitter: number }

/** 숲의 분노 안전 원: 반지름 within 안, 서로 apart 이상, 살아 있는 사람마다 reach 안에 하나.
 *  아직 닿는 원이 없는 사람 쪽에 먼저 놓는다. 100번 안에 apart 를 못 맞추면 닿는 것만 지킨 마지막 후보 */
export function safeSpots(w: World, o: SafeOpts): { x: number; y: number; r: number }[] {
  const { count, r, within, apart, anchorJitter } = o;
  const reach = (o.reach - r) * Math.min(1, w.mods.warn) + r; // 예고가 짧으면(expert) 갈 수 있는 거리도 짧다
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
