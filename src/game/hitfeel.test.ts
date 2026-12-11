import { expect, test } from 'vitest';
import { hitStyle } from './hitfeel';

test('타격 숫자: 최대 체력 3% 이상은 크고 노랑, 그 밖은 흰색, 틱은 작고 큰 타격 아님', () => {
  expect(hitStyle(300, 9000, false)).toEqual({ big: true, size: 28, color: 0xffd040 });
  expect(hitStyle(100, 9000, false)).toEqual({ big: true, size: 20, color: 0xffffff });
  expect(hitStyle(300, 9000, true)).toMatchObject({ big: false, size: 16 });
});
