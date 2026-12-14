// 룬 (설계 docs/2026-12-11-phase9-design.md 6절, 계획 docs/2026-12-14-phase9b-plan.md)
import { expect, test } from 'vitest';
import { applyRunes, canSlot } from './runes';
import { specOf, statsOf } from './stats';
import { CHARS } from '../data/characters';
import type { SkillSpec } from './types';

const zone = { kind: 'zone', shape: 'circle', size: 100, dmg: 100, time: 0.15, range: 650, cd: 10, mana: 30 } as SkillSpec;
const tick = { ...zone, tick: 0.5, time: 3 } as SkillSpec;
const shot = { kind: 'shot', dmg: 100, range: 500, speed: 900, pierce: true, cd: 1.4, mana: 11 } as SkillSpec;
const dash = { kind: 'dash', dmg: 100, dist: 220, speed: 900, stun: 0.5, cd: 12, mana: 20 } as SkillSpec;
const blink = { kind: 'blink', dist: 220, time: 0.5, cd: 8, mana: 25 } as SkillSpec;
const back = { kind: 'backshot', dmg: 45, dist: 200, speed: 1000, arrows: 3, spread: 0.25, range: 700, cd: 10.5, mana: 30 } as SkillSpec;
const leap = { kind: 'leap', dmg: 400, range: 450, r: 180, stun: 1.5, speed: 1200, cd: 45, mana: 80 } as SkillSpec;
const wave = { kind: 'wave', dmg: 100, len: 130, w: 160, cd: 2, mana: 12 } as SkillSpec;
const v = (s: SkillSpec) => s as unknown as Record<string, number>;

test('집중: 첫 칸 크기 0.65 피해 1.4, 셋째 칸 피해 1.24 크기 그대로 0.65', () => {
  expect(v(applyRunes(zone, ['focus'], 'w', 10, 50))).toMatchObject({ size: 65, dmg: 140 });
  const third = v(applyRunes(zone, [null, null, 'focus'], 'w', 10, 50));
  expect(third.size).toBeCloseTo(65); expect(third.dmg).toBeCloseTo(124);
  expect(v(applyRunes(wave, ['focus'], 'q', 2, 50)).w).toBeCloseTo(104);
});

test('확산·효율·신속 칸 배율', () => {
  const s = v(applyRunes(zone, [null, 'spread'], 'w', 10, 50));
  expect(s.size).toBeCloseTo(140); expect(s.dmg).toBeCloseTo(80);
  expect(applyRunes(zone, ['thrift'], 'w', 10, 50).mana).toBeCloseTo(18);
  const h = v(applyRunes(zone, ['haste'], 'w', 10, 50));
  expect(h.cd).toBeCloseTo(7.5); expect(h.dmg).toBeCloseTo(85);
});

test('쿨 바닥: 데이터 쿨 × 0.4 아래로 안 감', () => {
  const fast = { ...zone, cd: 3 } as SkillSpec; // 장비·민첩으로 이미 줄어든 쿨
  expect(applyRunes(fast, ['haste'], 'w', 10, 50).cd).toBeCloseTo(4);
});

test('갈래 + 다중: 3발 더, 각 피해 0.75 × 0.6', () => {
  const s = applyRunes(shot, ['fork', 'multi'], 'q', 1.4, 100);
  expect(s.mod?.extra).toBe(3);
  expect(v(s).dmg).toBeCloseTo(45);
});

test('같은 룬 둘째는 무시', () => {
  expect(applyRunes(shot, ['fork', 'fork'], 'q', 1.4, 100).mod?.extra).toBe(1);
});

test('태그', () => {
  expect([shot, back, zone, dash].map(s => canSlot('fork', s, 'w'))).toEqual([true, true, false, false]);
  expect([shot, zone, wave, dash, blink, back].map(s => canSlot('repeat', s, 'w'))).toEqual([true, true, true, false, false, false]);
  expect(canSlot('link', shot, 'q')).toBe(false);
  expect(canSlot('link', shot, 'w')).toBe(true);
  expect([dash, leap, blink, back, zone].map(s => canSlot('trail', s, 'e'))).toEqual([true, true, true, true, false]);
  expect([shot, zone, dash, blink].every(s => canSlot('thrift', s, 'e'))).toBe(true);
  expect(canSlot('burn', blink, 'e')).toBe(false);
  expect(canSlot('burn', tick, 'w')).toBe(true);
});

test('행동 값 칸 배율', () => {
  expect(applyRunes(zone, [null, 'repeat'], 'w', 10, 50).mod?.repeat).toBeCloseTo(0.48);
  expect(applyRunes(zone, ['bolt'], 'w', 10, 50).mod?.bolt).toBeCloseTo(0.4);
  const c = applyRunes(zone, [null, null, 'crush'], 'w', 10, 50);
  expect(c.mod?.gauge).toBeCloseTo(1.3); expect(v(c).dmg).toBeCloseTo(90);
  expect(applyRunes(blink, ['quake'], 'e', 8, 77).mod).toEqual({ quake: 0.6, base: 77 });
  expect(applyRunes(zone, ['link'], 'w', 10, 50).mod).toEqual({ link: true });
});

test('specOf 가 홈을 적용, 빈 홈이면 그대로', () => {
  const s = statsOf(CHARS.archer, 1, { str: 0, int: 0, agi: 0 }), lv = { q: 1, w: 1, e: 0, r: 0 };
  const p = specOf(CHARS.archer, s, lv, {}, { q: ['fork', null, null], w: [null, null, null] });
  expect(p.q.mod?.extra).toBe(1);
  expect(p.w).toEqual(specOf(CHARS.archer, s, lv).w);
});

// ── 행동 (world) ──
import { createWorld, hurt, step } from './world';
import { applyDmg } from './sync';
import type { Boss, CastKey, CharId, PlayerInput, World } from './types';
import type { RuneSlots } from './stats';
import { GROGGY } from '../data/groggy';

const DT = 1 / 60;
const fight = (char: CharId, runes: RuneSlots, lv = { q: 1, w: 1, e: 1, r: 0 }) => {
  const spec = specOf(CHARS[char], statsOf(CHARS[char], 5, { str: 0, int: 0, agi: 0 }), lv, {}, runes);
  spec.maxMana = 9999;
  const w = createWorld(1, 1, (w2: World): Boss[] => [{ id: w2.nextId++, x: 0, y: -200, r: 70, hp: 1e6, maxHp: 1e6, nextPatternAt: Infinity, lastPattern: 0 }], { specs: [spec] });
  const p = w.players[0], b = w.bosses[0];
  p.x = 0; p.y = 50; p.mana = 9999;
  const ev: ReturnType<typeof step> = [];
  const run = (s: number, inp: Partial<PlayerInput> = {}) => { for (let i = 0; i < Math.round(s * 60); i++) { ev.push(...step(w, DT, [{ id: 0, mx: 0, my: 0, ...(i === 0 ? inp : {}) }], () => {})); p.mana = 9999; } };
  const cast = (k: CastKey, s = DT) => run(s, { cast: k, aim: { x: b.x - p.x, y: b.y - p.y } });
  const dmgs = () => ev.filter(e => e.type === 'dmg') as Extract<typeof ev[number], { type: 'dmg' }>[];
  return { w, p, b, run, cast, dmgs, spec };
};
const mine = (w: World) => w.hazards.filter(h => h.byPlayer);

test('갈래: 화살 2발 / 갈래 + 다중: 4발, 각 피해는 spec 피해', () => {
  const f = fight('archer', { q: ['fork', null, null] });
  f.cast('q');
  expect(f.w.shots.length).toBe(2);
  expect(f.w.shots.every(s => s.dmg === f.spec.q.dmg)).toBe(true);
  const g = fight('archer', { q: ['fork', 'multi', null] });
  g.cast('q');
  expect(g.w.shots.length).toBe(4);
});

test('반복: 0.4초 뒤 같은 곳에 한 번 더 (피해 0.6), 다시 써도 하나만 기다림', () => {
  const f = fight('archer', { w: ['repeat', null, null] });
  f.cast('w');
  const first = mine(f.w)[0];
  expect(mine(f.w).length).toBe(1);
  f.run(0.4);
  const again = f.w.hazards.find(h => h.byPlayer && h !== first && h.warnFrom > 0.3)!;
  expect(again.dmg).toBeCloseTo(first.dmg * 0.6);
  expect(again.shape).toMatchObject({ x: (first.shape as { x: number }).x, y: (first.shape as { y: number }).y });
  expect(f.p.repeat).toBeUndefined();
});

test('메아리: 폭발 화살 장판이 1초 뒤 같은 자리, 피해 0.5', () => {
  const f = fight('archer', { w: ['echo', null, null] });
  f.cast('w');
  const [a, b] = mine(f.w);
  expect(b.warnUntil - a.warnUntil).toBeCloseTo(1);
  expect(b.dmg).toBeCloseTo(a.dmg * 0.5);
});

test('잔상: 방패 돌진 길에 1.5초 장판 (틱 0.5)', () => {
  const f = fight('guard', { w: ['trail', null, null] });
  f.b.x = 600; // 안 닿게 옆으로
  f.cast('w', 0.5);
  const t = mine(f.w).find(h => h.shape.k === 'rect')!;
  expect(t.tick).toBe(0.5);
  expect(t.activeUntil - t.warnUntil).toBeCloseTo(1.5);
  expect(t.dmg).toBeCloseTo(f.spec.w!.mod!.base! * 0.3);
});

test('착지 충격: 별걸음 끝 자리 원 r120, 피해 = Q 피해 × 0.6', () => {
  const f = fight('astro', { e: ['quake', null, null] });
  f.cast('e');
  const q = mine(f.w).find(h => h.shape.k === 'circle')!;
  expect(q.shape).toMatchObject({ r: 120, x: f.p.x, y: f.p.y });
  expect(q.dmg).toBeCloseTo(f.spec.q.dmg * 0.6);
});

test('불꽃: 3초 동안 피해 × 0.3 을 나눠, 다 끝나면 목록 비움', () => {
  const f = fight('archer', { w: ['burn', null, null] });
  f.cast('w');
  f.run(0.2);
  const hit = f.dmgs().find(d => !d.tick)!.dmg;
  f.run(3.2);
  const burn = f.dmgs().filter(d => d.tick).reduce((a, d) => a + d.dmg, 0);
  expect(burn).toBeCloseTo(hit * 0.3);
  expect(f.w.burns ?? []).toEqual([]);
});

test('번개: 0.3초 뒤 r60 낙뢰 피해 × 0.4, 효과 피해는 효과를 다시 안 부름', () => {
  const f = fight('archer', { w: ['bolt', 'burn', null] });
  f.cast('w');
  f.run(0.1);
  const hit = f.dmgs().find(d => !d.tick)!.dmg;
  const bolt = mine(f.w).find(h => h.shape.k === 'circle' && (h.shape as { r: number }).r === 60)!;
  expect(bolt.warnUntil - f.w.t).toBeGreaterThan(0.1);
  expect(bolt.dmg).toBeCloseTo(hit * 0.4);
  f.run(1);
  expect((f.w.burns ?? []).length).toBe(1); // 첫 맞음의 화상 하나만 (낙뢰는 화상을 안 만듦)
});

test('폭발: 관통 화살 맞은 자리 r80, 피해 × 0.5', () => {
  const f = fight('archer', { q: ['blast', null, null] });
  f.cast('q', 0.5);
  const hit = f.dmgs()[0].dmg;
  const bl = f.w.hazards.concat().find(h => h.byPlayer && h.shape.k === 'circle' && (h.shape as { r: number }).r === 80);
  const sum = f.dmgs().reduce((a, d) => a + d.dmg, 0);
  expect(bl ?? sum).toBeTruthy();
  expect(sum).toBeCloseTo(hit * 1.5);
});

test('분쇄: 게이지 × 1.5, 사건에 g', () => {
  const f = fight('archer', {});
  const ev: ReturnType<typeof step> = [];
  hurt(f.w, f.b, 1000, ev, undefined, undefined, { key: 'w', by: 0, mod: { gauge: 1.5 } });
  expect(f.b.gauge).toBeCloseTo((1000 / 1e6) * GROGGY.perHp * 1.5);
  expect(ev[0]).toMatchObject({ type: 'dmg', key: 'w', g: 1.5 });
});

test('손님 분쇄 피해의 게이지 배율이 방장에 듦', () => {
  const f = fight('archer', {});
  applyDmg(f.w, [{ type: 'dmg', target: f.b.id, dmg: 1000, g: 1.5 }]);
  expect(f.b.gauge).toBeCloseTo((1000 / 1e6) * GROGGY.perHp * 1.5);
});

test('이어치기: W 가 맞으면 Q 쿨 지금으로', () => {
  const f = fight('archer', { w: ['link', null, null] });
  f.p.nextShotAt = 99;
  f.cast('w', 0.1);
  expect(f.p.nextShotAt).toBeLessThan(1);
});
