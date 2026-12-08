import { expect, test } from 'vitest';
import { createWorld, step } from './world';
import { availablePatterns, createMushroom, runPattern, thinkMushroom } from './mushroom';
import type { PlayerInput, World } from './types';
import { MUSHROOM as M } from '../data/mushroom';
import { ARENA_R } from '../data/arena';
import { PLAYER } from '../data/player';

const DT = 1 / 60;
const noThink = () => {};
function run(w: World, seconds: number, think: typeof thinkMushroom | typeof noThink = noThink, input: Partial<PlayerInput> = {}) {
  const ev = [];
  for (let i = 0; i < Math.round(seconds * 60); i++)
    ev.push(...step(w, DT, w.players.map(p => ({ id: p.id, mx: 0, my: 0, attack: false, ...input })), think));
  return ev;
}
const world = (players = 1) => createWorld(3, players, createMushroom);

test('체력 구간별 패턴, 바로 전 패턴과 분열 뒤 7 제외', () => {
  const w = world(), b = w.bosses[0];
  b.lastPattern = 2;
  expect(availablePatterns(w, b)).toEqual([1, 3, 4]);
  b.lastPattern = 0;
  b.hp = b.maxHp * 0.5;
  expect(availablePatterns(w, b)).toEqual([1, 2, 3, 4, 5, 6]);
  b.hp = b.maxHp * 0.2;
  expect(availablePatterns(w, b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  w.split = true;
  expect(availablePatterns(w, b)).toEqual([1, 2, 3, 4, 5, 6, 8]);
});

test('패턴 1 포자 구름: 원 3개, 예고 뒤 tick 마다', () => {
  const w = world(), b = w.bosses[0], p = w.players[0];
  runPattern(w, b, 1);
  expect(w.hazards).toHaveLength(3);
  for (const h of w.hazards) {
    expect(h.shape).toMatchObject({ k: 'circle', r: M.p1.r });
    expect(h.tick).toBe(M.p1.tick);
    expect(h.dmg).toBe(M.p1.dmg);
  }
  // 사람 위에 정확히 하나를 놓고 다른 것은 치워서 피해를 잰다
  w.hazards = [w.hazards[0]];
  Object.assign(w.hazards[0].shape, { x: p.x, y: p.y });
  run(w, M.p1.warn - 0.1);
  expect(p.hp).toBe(PLAYER.hp);
  run(w, 1.0);
  expect(p.hp).toBe(PLAYER.hp - 2 * M.p1.dmg);
});

test('패턴 2 뿌리: 원 7개가 보스 → 대상 직선 위 80 간격, 0.12씩 늦게', () => {
  const w = world(), b = w.bosses[0], p = w.players[0];
  runPattern(w, b, 2);
  expect(w.hazards).toHaveLength(7);
  const a = Math.atan2(p.y - b.y, p.x - b.x);
  w.hazards.forEach((h, i) => {
    const s = h.shape as { x: number; y: number; r: number };
    expect(s.r).toBe(M.p2.r);
    const d = Math.hypot(s.x - b.x, s.y - b.y);
    expect(Math.atan2(s.y - b.y, s.x - b.x)).toBeCloseTo(a);
    if (i > 0) {
      const q = w.hazards[i - 1].shape as { x: number; y: number };
      expect(d - Math.hypot(q.x - b.x, q.y - b.y)).toBeCloseTo(M.p2.spacing);
      expect(h.warnUntil - w.hazards[i - 1].warnUntil).toBeCloseTo(M.p2.delay);
    }
  });
});

test('패턴 3 졸개: 3마리가 다가와 닿으면 피해, 공격에 죽음', () => {
  const w = world(), b = w.bosses[0], p = w.players[0];
  runPattern(w, b, 3);
  expect(w.adds).toHaveLength(3);
  const d0 = Math.hypot(w.adds[0].x - p.x, w.adds[0].y - p.y);
  run(w, 0.5);
  expect(Math.hypot(w.adds[0].x - p.x, w.adds[0].y - p.y)).toBeLessThan(d0);
  w.adds[0].x = p.x; w.adds[0].y = p.y;
  run(w, DT);
  expect(p.hp).toBe(PLAYER.hp - M.p3.dmg);
  w.adds = [w.adds[0]];
  w.adds[0].x = p.x; w.adds[0].y = p.y - 200;
  w.adds[0].speed = 0;
  w.bosses[0].x = 0; w.bosses[0].y = -ARENA_R + 80; // 보스를 멀리 두어 졸개를 먼저 쏘게
  run(w, 3, noThink, { attack: true });
  expect(w.adds).toHaveLength(0);
});

test('패턴 4 돌진: 예고 동안 그대로, 그 뒤 대상 쪽으로, 사각 안이면 피해, 투기장 안에서 멈춤', () => {
  const w = world(), b = w.bosses[0], p = w.players[0]; // p 는 (0, 400)
  b.x = 0; b.y = 100; // 650 을 다 가면 투기장 밖이 되는 자리
  const x0 = b.x, y0 = b.y;
  runPattern(w, b, 4);
  run(w, M.p4.warn - 0.1);
  expect([b.x, b.y]).toEqual([x0, y0]);
  run(w, 1.5);
  expect(b.y).toBeGreaterThan(y0);
  expect(Math.hypot(b.x, b.y)).toBeLessThanOrEqual(ARENA_R - b.r + 1e-6);
  expect(p.hp).toBe(PLAYER.hp - M.p4.dmg);
});

test('같은 시드면 30초 패턴 순서가 같다', () => {
  const order = () => {
    const w = world();
    w.bosses[0].hp = w.bosses[0].maxHp * 0.5;
    return run(w, 30, thinkMushroom).filter(e => e.type === 'pattern').map(e => (e as { pattern: number }).pattern);
  };
  const a = order();
  expect(a.length).toBeGreaterThan(5);
  expect(order()).toEqual(a);
});
