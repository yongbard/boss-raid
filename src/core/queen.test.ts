import { expect, test } from 'vitest';
import { createWorld, step } from './world';
import { availableQueen, createQueen, runQueen, thinkQueen } from './queen';
import type { PlayerInput, World } from './types';
import { QUEEN as Q } from '../data/queen';
import { ARENA_R } from '../data/arena';
import { PLAYER } from '../data/player';
import { DIFFICULTY } from '../data/difficulty';

const DT = 1 / 60;
const noThink = () => {};
function run(w: World, seconds: number, think: typeof thinkQueen | typeof noThink = noThink, input: Partial<PlayerInput> = {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++)
    step(w, DT, w.players.map(p => ({ id: p.id, mx: 0, my: 0, ...input })), think);
}
const world = (players = 1) => createWorld(3, players, createQueen);

test('구간별 패턴, 바로 전·가짜 남음·숨음·안전 원 남음 제외', () => {
  const w = world(), b = w.bosses[0];
  b.lastPattern = 2;
  expect(availableQueen(w, b)).toEqual([1, 3, 4]);
  b.lastPattern = 0; b.hp = b.maxHp * 0.2;
  expect(availableQueen(w, b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  w.adds.push({ id: 99, x: 0, y: 0, r: 75, hp: 1, speed: 0, dmg: 0, decoy: true });
  expect(availableQueen(w, b)).not.toContain(5);
});

test('1 모래 늪: 내 자리에 원, 안에 있으면 가운데로 끌리고 느려짐', () => {
  const w = world(), p = w.players[0];
  runQueen(w, w.bosses[0], 1);
  const h = w.hazards[0];
  expect([h.pull, h.slow, h.tick]).toEqual([Q.p1.pull, Q.p1.slow, Q.p1.tick]);
  (h.shape as { x: number }).x = p.x + 60;
  const x0 = p.x;
  run(w, Q.p1.warn + 0.5);
  expect(p.x).toBeGreaterThan(x0);
});

test('2 모래 기둥: 원 6개, 하나씩 늦게', () => {
  const w = world();
  runQueen(w, w.bosses[0], 2);
  expect(w.hazards.length).toBe(Q.p2.count);
  expect(w.hazards[5].warnUntil - w.hazards[0].warnUntil).toBeCloseTo(Q.p2.delay * 5);
});

test('3 땅속 잠행: 숨었다가 대상 자리로 나오며 피해', () => {
  const w = world(), b = w.bosses[0], p = w.players[0];
  runQueen(w, b, 3);
  run(w, 0.5);
  expect(b.hiddenUntil).toBeGreaterThan(w.t);
  run(w, Q.p3.hide);
  expect(Math.hypot(b.x - p.x, b.y - p.y)).toBeLessThan(1);
  expect(p.hp).toBe(PLAYER.hp - Q.p3.dmg);
});

test('3 땅속 잠행: 대상이 투기장 끝이면 보스는 투기장 안에 나옴', () => {
  const w = world(), b = w.bosses[0], p = w.players[0];
  p.x = ARENA_R - PLAYER.r; p.y = 0;
  runQueen(w, b, 3);
  run(w, Q.p3.hide + 0.1);
  expect(Math.hypot(b.x, b.y)).toBeLessThanOrEqual(ARENA_R - b.r + 1e-6);
});

test('4 풍뎅이 떼: 두 줄, 줄마다 틈 2칸, 둘째 줄은 늦게', () => {
  const w = world();
  runQueen(w, w.bosses[0], 4);
  const n = Q.p4.count - Q.p4.gapCount;
  expect(w.bullets.length).toBe(n * 2);
  expect(w.bullets[n].from! - w.bullets[0].from!).toBeCloseTo(Q.p4.second);
});

test('5 신기루: 가짜 3, 진짜는 둘레 위, 보스만 죽으면 승리', () => {
  const w = world(), b = w.bosses[0];
  runQueen(w, b, 5);
  run(w, DT);
  expect(w.adds.filter(a => a.decoy).length).toBe(3);
  expect(Math.hypot(b.x, b.y)).toBeCloseTo(Q.p5.ring, 0);
  b.hp = 0;
  run(w, DT);
  expect(w.result).toBe('win');
});

test('6 모래 폭풍: 6초', () => {
  const w = world();
  runQueen(w, w.bosses[0], 6);
  expect(w.fogUntil).toBeCloseTo(w.t + Q.p6.time);
});

test('7 회오리: 둘이 사람 쪽으로 다가옴', () => {
  const w = world(), p = w.players[0];
  runQueen(w, w.bosses[0], 7);
  const d0 = w.hazards.map(h => Math.hypot((h.shape as { x: number }).x - p.x, (h.shape as { y: number }).y - p.y));
  run(w, 2);
  w.hazards.forEach((h, i) => expect(Math.hypot((h.shape as { x: number }).x - p.x, (h.shape as { y: number }).y - p.y)).toBeLessThan(d0[i]));
  expect(w.hazards.every(h => h.chase === Q.p7.speed)).toBe(true);
});

test('8 매장: expert 에서도 사람마다 닿는 안전 원', () => {
  const reach = (Q.p8.reach - Q.p8.r) * DIFFICULTY.expert.warn + Q.p8.r;
  for (let seed = 1; seed <= 100; seed++) {
    const w = createWorld(seed, 3, createQueen, { mods: DIFFICULTY.expert });
    w.players.forEach(p => { const a = w.rng() * Math.PI * 2, d = w.rng() * (ARENA_R - PLAYER.r); p.x = Math.cos(a) * d; p.y = Math.sin(a) * d; });
    runQueen(w, w.bosses[0], 8);
    const s = w.hazards[0].shape as { circles: { x: number; y: number }[] };
    for (const p of w.players) expect(Math.min(...s.circles.map(c => Math.hypot(c.x - p.x, c.y - p.y)))).toBeLessThanOrEqual(reach + 1e-6);
  }
});

test('같은 시드면 같은 패턴 순서 (3구간)', () => {
  const seq = () => {
    const w = world(); w.bosses[0].hp = w.bosses[0].hp * 0.2;
    const out: number[] = [];
    for (let i = 0; i < 60 * 30; i++) {
      const ev = step(w, DT, w.players.map(p => ({ id: p.id, mx: 0, my: 0 })), thinkQueen);
      for (const e of ev) if (e.type === 'pattern') out.push(e.pattern);
      w.players[0].hp = PLAYER.hp;
    }
    return out;
  };
  const a = seq();
  expect(a.length).toBeGreaterThan(5);
  expect(seq()).toEqual(a);
});

test('4 풍뎅이 떼: 투기장 밖 멀리서 나와 다가오는 게 보임 (easy 는 더 멀리)', () => {
  for (const mods of [DIFFICULTY.hard, DIFFICULTY.easy]) {
    const w = createWorld(3, 1, createQueen, { mods });
    runQueen(w, w.bosses[0], 4);
    const lead = Q.p4.speed * Q.p4.lead * mods.warn;
    for (const b of w.bullets) expect(Math.hypot(b.x, b.y)).toBeGreaterThanOrEqual(ARENA_R + lead - 1e-6);
  }
});

const SOLO = [3, 5, 8];
const firstThink = (seed: number, mods: typeof DIFFICULTY.expert, ratio: number) => {
  const w = createWorld(seed, 1, createQueen, { mods }), b = w.bosses[0];
  b.hp = b.maxHp * ratio; b.nextPatternAt = 0; b.finaleDone = true; // 3구간 첫 즉사는 따로 시험(boss.test)
  thinkQueen(w, b);
  return w.pendingEvents.map(e => (e as { pattern: number }).pattern);
};

test('expert 3구간: 패턴 둘을 같이 쓰고, solo(3·5·8)는 섞이지 않음', () => {
  let twos = 0;
  for (let seed = 0; seed < 40; seed++) {
    const ns = firstThink(seed, DIFFICULTY.expert, 0.2);
    if (ns.length === 2) { twos++; expect(ns.some(n => SOLO.includes(n))).toBe(false); expect(ns[0]).not.toBe(ns[1]); }
    else expect(SOLO).toContain(ns[0]);
  }
  expect(twos).toBeGreaterThan(0);
});

test('hard 2구간·expert 1구간은 패턴 하나', () => {
  for (let seed = 0; seed < 20; seed++) {
    expect(firstThink(seed, DIFFICULTY.hard, 0.5).length).toBe(1);
    expect(firstThink(seed, DIFFICULTY.expert, 0.9).length).toBe(1);
  }
});
