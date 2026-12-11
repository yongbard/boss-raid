import { expect, test } from 'vitest';
import { createWorld, step } from './world';
import { contains } from './geom';
import { availableDeep, createDeep, runDeep, thinkDeep } from './deep';
import type { Mods, PlayerInput, Shape, World } from './types';
import { DEEP as D } from '../data/deep';
import { ARENA_R } from '../data/arena';
import { PLAYER } from '../data/player';
import { DIFFICULTY } from '../data/difficulty';
import { STAGES } from '../data/stages';

const DT = 1 / 60;
const noThink = () => {};
function run(w: World, seconds: number, think: typeof thinkDeep | typeof noThink = noThink, input: Partial<PlayerInput> = {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++)
    step(w, DT, w.players.map(p => ({ id: p.id, mx: 0, my: 0, ...input })), think);
}
const world = (players = 1, mods: Mods = DIFFICULTY.hard, seed = 3) => createWorld(seed, players, createDeep, { mods });
type Rect = Extract<Shape, { k: 'rect' }>;
type Safe = Extract<Shape, { k: 'safe' }>;

test('3스테이지는 심해 군주', () => {
  expect(STAGES.map(s => s.boss)).toEqual(['mushroom', 'queen', 'deep']);
});

test('구간별 패턴, 바로 전·물방울 남음·안전 원 남음·easy 8 제외', () => {
  const w = world(), b = w.bosses[0];
  b.lastPattern = 2;
  expect(availableDeep(w, b)).toEqual([1, 3, 4]);
  b.lastPattern = 0; b.hp = b.maxHp * 0.2;
  expect(availableDeep(w, b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  runDeep(w, b, 4);
  runDeep(w, b, 7);
  expect(availableDeep(w, b)).toEqual([1, 2, 3, 5]);
  const e = world(1, DIFFICULTY.easy), eb = e.bosses[0];
  eb.hp = eb.maxHp * 0.2;
  expect(availableDeep(e, eb)).not.toContain(8);
});

test('1 촉수: 직사각형 3개가 대상 자리를 지나고 하나씩 늦게', () => {
  const w = world(), p = w.players[0];
  runDeep(w, w.bosses[0], 1);
  expect(w.hazards.length).toBe(D.p1.count);
  for (const h of w.hazards) expect(contains(h.shape, p.x, p.y)).toBe(true);
  expect(w.hazards[2].warnUntil - w.hazards[0].warnUntil).toBeCloseTo(D.p1.delay * 2);
});

test('2 먹물: 사람마다 원, 맞으면 먹물', () => {
  const w = world(2);
  runDeep(w, w.bosses[0], 2);
  expect(w.hazards.length).toBe(2);
  run(w, D.p2.warn + 0.1);
  for (const p of w.players) expect(p.inkUntil).toBeGreaterThan(w.t + D.p2.ink - 0.5);
});

test('3 소용돌이: 가운데로 끌리고, 가운데 원은 계속 아픔', () => {
  const w = world(), p = w.players[0];
  runDeep(w, w.bosses[0], 3);
  const d0 = Math.hypot(p.x, p.y);
  run(w, D.p3.warn + 1);
  expect(Math.hypot(p.x, p.y)).toBeCloseTo(d0 - D.p3.pull, -1);
  expect(w.hazards.some(h => h.tick === D.p3.tick && h.shape.k === 'circle' && h.shape.r === D.p3.core)).toBe(true);
});

test('4 물방울 감옥: 대상 자리, 체력 × 보스 체력 배율, 갇힌 동안 아프고 life 뒤 풀림', () => {
  const w = world(1, DIFFICULTY.expert), p = w.players[0];
  runDeep(w, w.bosses[0], 4);
  const a = w.adds[0];
  expect([a.trap, a.x, a.y]).toEqual([p.id, p.x, p.y]);
  expect(a.hp).toBeCloseTo(D.p4.hp * DIFFICULTY.expert.bossHp);
  run(w, 1, noThink, { mx: 1 });
  expect(p.x).toBe(a.x);
  expect(p.hp).toBeLessThan(p.maxHp);
  run(w, D.p4.life);
  expect(w.adds.length).toBe(0);
});

test('5 전기 뱀장어: 선 3개가 투기장을 끝에서 끝까지 가로지르고 하나씩 늦게', () => {
  const w = world();
  runDeep(w, w.bosses[0], 5);
  expect(w.hazards.length).toBe(D.p5.count);
  for (const h of w.hazards) {
    const s = h.shape as Rect;
    expect(s.len).toBe(2 * ARENA_R);
    expect(Math.hypot(s.x, s.y)).toBeGreaterThanOrEqual(ARENA_R - 1e-6);
    expect(Math.hypot(s.x + Math.cos(s.angle) * s.len, s.y + Math.sin(s.angle) * s.len)).toBeGreaterThanOrEqual(ARENA_R - 1e-6);
  }
  expect(w.hazards[2].warnUntil - w.hazards[0].warnUntil).toBeCloseTo(D.p5.delay * 2);
});

test('6 해일: 안전 원 2개, expert 에서도 닿는 곳에', () => {
  for (const mods of [DIFFICULTY.hard, DIFFICULTY.expert]) {
    const w = world(1, mods, 5), p = w.players[0];
    runDeep(w, w.bosses[0], 6);
    const s = w.hazards[0].shape as Safe;
    expect(s.circles.length).toBe(D.p6.count);
    const reach = (D.p6.reach - D.p6.r) * Math.min(1, mods.warn) + D.p6.r;
    expect(s.circles.some(c => Math.hypot(c.x - p.x, c.y - p.y) <= reach)).toBe(true);
  }
});

test('7 밀물: 가운데 안전 원이 450 → 320 → 200, 앞 것이 끝나면 바로 다음 (expert 도)', () => {
  const w = world(1, DIFFICULTY.expert);
  runDeep(w, w.bosses[0], 7);
  const hs = w.hazards;
  expect(hs.map(h => (h.shape as Safe).circles[0].r)).toEqual(D.p7.rs);
  for (let k = 1; k < hs.length; k++) expect(hs[k].warnUntil).toBeCloseTo(hs[k - 1].activeUntil);
});

test('8 대소용돌이: 소용돌이 + 뱀장어 + 해일, 끌리면서도 안전 원에 닿는 수치', () => {
  const w = world();
  const busy = runDeep(w, w.bosses[0], 8);
  expect(w.hazards.filter(h => h.pull).length).toBe(1);
  expect(w.hazards.filter(h => h.shape.k === 'rect').length).toBe(D.p5.count);
  expect(w.hazards.filter(h => h.shape.k === 'safe').length).toBe(1);
  expect(busy).toBe(Math.max(D.p3.busy, D.p5.busy, D.p6.busy));
  expect(D.p6.reach - D.p6.r).toBeLessThanOrEqual((PLAYER.speed - D.p3.pull) * D.p6.warn);
});

test('expert 3구간 겹치기에 4·6·7·8 은 섞이지 않음', () => {
  let twos = 0;
  for (let seed = 0; seed < 40; seed++) {
    const w = world(1, DIFFICULTY.expert, seed), b = w.bosses[0];
    b.hp = b.maxHp * 0.2; b.nextPatternAt = 0; b.finaleDone = true; // 3구간 첫 즉사는 따로 시험(boss.test)
    thinkDeep(w, b);
    const ns = w.pendingEvents.map(e => (e as { pattern: number }).pattern);
    if (ns.length === 2) { twos++; expect(ns.some(n => [4, 6, 7, 8].includes(n))).toBe(false); }
  }
  expect(twos).toBeGreaterThan(0);
});

test('같은 시드면 같은 결과', () => {
  const go = () => { const w = world(); run(w, 30, thinkDeep, { cast: 'q' }); return [w.players[0].hp, w.bosses[0]?.hp, w.hazards.length]; };
  expect(go()).toEqual(go());
});
