import { expect, test } from 'vitest';
import { admit, type Att } from './seats';

const at = (seat: number, host = false, started = false): Att => ({ seat, host, started });

test('빈 방 만들기 → 0번 방장, 사람 있는 방 만들기 → taken', () => {
  expect(admit([], true)).toEqual({ ok: true, seat: 0, host: true });
  expect(admit([at(0, true)], true)).toEqual({ ok: false, why: 'taken' });
});

test('들어가기: 빈 방 none, 비어 있는 가장 작은 자리, 4명 full, 시작한 방 started', () => {
  expect(admit([], false)).toEqual({ ok: false, why: 'none' });
  expect(admit([at(0, true), at(2), at(3)], false)).toEqual({ ok: true, seat: 1, host: false });
  expect(admit([at(0, true), at(1), at(2), at(3)], false)).toEqual({ ok: false, why: 'full' });
  expect(admit([at(0, true, true)], false)).toEqual({ ok: false, why: 'started' });
});

test('방장이 없는 방(방장 나감 직후)에는 못 들어감', () => {
  expect(admit([at(1)], false)).toEqual({ ok: false, why: 'none' });
});
