import { expect, test } from 'vitest';
import { dir8, newLook, pick, updateLook } from './look';

const ANIMS = { idle: { frames: 6 }, walk: { frames: 12 }, attack: { frames: 6 } };

test('세계가 안 움직인 장면에서는 걷는 중이 그대로다 (화면 240Hz, 세계 60Hz)', () => {
  const l = newLook(0, 0, 0, 0);
  updateLook(l, 0.1, 4, 0, 0, 0.45);
  expect(l.moving).toBe(true);
  updateLook(l, 0.1, 4, 0, 0, 0.45);
  expect(l.moving).toBe(true);
  updateLook(l, 0.2, 4, 0, 0, 0.45);
  expect(l.moving).toBe(false);
});

test('계속 쏘면 동작을 처음부터 하지 않는다', () => {
  const l = newLook(0, 0, 0, 0);
  updateLook(l, 0, 0, 0, 1, 0.45);
  updateLook(l, 0.33, 0, 0, 2, 0.45);
  expect(l.actFrom).toBe(0);
  expect(l.actUntil).toBeCloseTo(0.78);
});

test('쉬었다 쏘면 처음부터', () => {
  const l = newLook(0, 0, 0, 0);
  updateLook(l, 0, 0, 0, 1, 0.45);
  updateLook(l, 1.0, 0, 0, 2, 0.45);
  expect(l.actFrom).toBe(1.0);
});

test('dir8: 0 오른쪽, 2 아래, 4 왼쪽, 6 위', () => {
  expect([dir8(1, 0), dir8(1, 1), dir8(0, 1), dir8(-1, 0), dir8(0, -1), dir8(1, -1)]).toEqual([0, 1, 2, 4, 6, 7]);
});

test('pick: 공격 중 attack, 끝나면 걷기 또는 대기', () => {
  const l = newLook(0, 0, 0, 0);
  updateLook(l, 0, 0, 0, 1, 0.45);
  expect(pick(l, 0.3, ANIMS, 0.6)).toEqual({ anim: 'attack', frame: 3 });
  updateLook(l, 1.0, 5, 0, 1, 0.45);
  expect(pick(l, 1.0, ANIMS, 0.6).anim).toBe('walk');
  updateLook(l, 1.1, 5, 0, 1, 0.45);
  expect(pick(l, 1.1, ANIMS, 0.6).anim).toBe('idle');
});

test('pick: 공격 동작이 없는 그림이면 공격 중에도 걷기·대기', () => {
  const l = newLook(0, 0, 0, 0);
  updateLook(l, 0, 0, 0, 1, 0.45);
  expect(pick(l, 0.1, { idle: { frames: 4 } }, 0.6).anim).toBe('idle');
});
