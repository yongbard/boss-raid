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
