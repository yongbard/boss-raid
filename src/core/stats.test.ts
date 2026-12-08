import { expect, test } from 'vitest';
import { armorFactor, specOf, statsOf } from './stats';
import { CHARS } from '../data/characters';

const zero = { str: 0, int: 0, agi: 0 };

test('바람 궁수 1레벨', () => {
  const s = statsOf(CHARS.archer, 1, zero);
  expect(s).toEqual({ str: 14, int: 12, agi: 18 });
  const p = specOf(CHARS.archer, s, 1);
  expect(p.maxHp).toBe(480);
  expect(p.hpRegen).toBeCloseTo(0.7);
  expect(p.armor).toBeCloseTo(2.7);
  expect(p.q).toMatchObject({ kind: 'shot', dmg: 52, range: 700, pierce: true });
  expect(p.q.cd).toBeCloseTo(0.7 / 1.18);
});

test('레벨 자동 성장 + 분배', () => {
  expect(statsOf(CHARS.archer, 3, { str: 0, int: 0, agi: 3 }).agi).toBeCloseTo(18 + 2.8 * 2 + 3);
});

test('Q 레벨은 기본 피해만 바꿈', () => {
  const s = statsOf(CHARS.archer, 1, zero);
  expect(specOf(CHARS.archer, s, 3).q.dmg).toBe(45 + 1.5 * 18);
});

test('주 능력치가 아닌 것은 스킬 피해를 바꾸지 않음', () => {
  const a = specOf(CHARS.guard, statsOf(CHARS.guard, 1, zero), 1);
  const b = specOf(CHARS.guard, statsOf(CHARS.guard, 1, { str: 0, int: 10, agi: 0 }), 1);
  expect(b.q.dmg).toBe(a.q.dmg);
  expect(b.maxMana - a.maxMana).toBe(120);
});

test('방어 0 이면 그대로, 커져도 0 은 아님', () => {
  expect(armorFactor(0)).toBe(1);
  expect(armorFactor(10)).toBeCloseTo(1 - 0.6 / 1.6);
  expect(armorFactor(1000)).toBeGreaterThan(0);
});
