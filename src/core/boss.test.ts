import { expect, test } from 'vitest';
import { createWorld } from './world';
import { createMushroom, runPattern, thinkMushroom } from './mushroom';
import { createQueen, thinkQueen } from './queen';
import type { Boss, World } from './types';
import { MUSHROOM as M } from '../data/mushroom';
import { DIFFICULTY } from '../data/difficulty';

/** 한 번 생각시키고 고른 패턴들 */
function think(w: World, b: Boss, f: (w: World, b: Boss) => void = thinkMushroom) {
  w.pendingEvents = [];
  b.nextPatternAt = 0;
  f(w, b);
  return w.pendingEvents.map(e => (e as { pattern: number }).pattern);
}

test('쿨이 안 끝난 패턴은 고르지 않는다', () => {
  for (let seed = 0; seed < 20; seed++) {
    const w = createWorld(seed, 1, createMushroom), b = w.bosses[0];
    b.readyAt = { 1: 99, 2: 99, 3: 99 };
    expect(think(w, b)).toEqual([4]);
  }
});

test('모두 쿨이면 쿨이 가장 먼저 끝나는 것', () => {
  const w = createWorld(1, 1, createMushroom), b = w.bosses[0];
  w.t = 10;
  b.readyAt = { 1: 50, 2: 30, 3: 40, 4: 60 };
  expect(think(w, b)).toEqual([2]);
});

test('쓴 패턴은 w.t + cd 까지 쿨', () => {
  const w = createWorld(2, 1, createMushroom), b = w.bosses[0];
  w.t = 5;
  const [n] = think(w, b);
  expect(b.readyAt?.[n]).toBe(5 + M.cd[n]);
});

test('3구간에 들어가면 다음 패턴은 즉사(8), 한 번만', () => {
  for (let seed = 0; seed < 20; seed++) {
    const w = createWorld(seed, 1, createMushroom), b = w.bosses[0];
    b.hp = b.maxHp * 0.2;
    expect(think(w, b)).toEqual([8]);
    expect(b.finaleDone).toBe(true);
    w.hazards = []; // 안전 원이 남아 8 이 빠지는 것과 섞이지 않게
    expect(think(w, b)).not.toContain(8); // 쿨 40
  }
});

test('즉사를 못 쓰면(쉬움, 안전 원 남음) 평소처럼 고른다', () => {
  const w = createWorld(3, 1, createMushroom, { mods: DIFFICULTY.easy }), b = w.bosses[0];
  b.hp = b.maxHp * 0.2;
  const ns = think(w, b);
  expect(ns.length).toBe(1);
  expect(ns[0]).not.toBe(8);
  const h = createWorld(3, 1, createMushroom), hb = h.bosses[0];
  hb.hp = hb.maxHp * 0.2;
  runPattern(h, hb, 8); // 안전 원이 남아 있음
  const hs = think(h, hb);
  expect(hs.length).toBeGreaterThan(0);
  expect(hs).not.toContain(8);
});

test('보통 3구간은 패턴 둘이 나올 때가 있고 2구간은 하나 / 전문가 2구간 둘', () => {
  const count = (mods: typeof DIFFICULTY.hard, ratio: number) => {
    let twos = 0;
    for (let seed = 0; seed < 40; seed++) {
      const w = createWorld(seed, 1, createQueen, { mods }), b = w.bosses[0];
      b.hp = b.maxHp * ratio; b.finaleDone = true;
      const ns = think(w, b, thinkQueen);
      if (ns.length === 2) twos++;
    }
    return twos;
  };
  expect(count(DIFFICULTY.hard, 0.2)).toBeGreaterThan(0);
  expect(count(DIFFICULTY.hard, 0.5)).toBe(0);
  expect(count(DIFFICULTY.expert, 0.5)).toBeGreaterThan(0);
  expect(count(DIFFICULTY.expert, 0.9)).toBe(0);
});

test('분열한 두 버섯왕의 쿨은 따로', () => {
  const w = createWorld(4, 1, createMushroom), b = w.bosses[0];
  b.hp = b.maxHp * 0.2; b.finaleDone = true;
  b.readyAt = { 1: 0 };
  runPattern(w, b, 7);
  const twin = w.bosses[1];
  expect(twin.readyAt).not.toBe(b.readyAt);
  const [n] = think(w, b);
  expect(twin.readyAt?.[n]).toBeUndefined();
});
