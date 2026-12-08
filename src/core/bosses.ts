// 스테이지의 boss 이름 → 보스 만들기·생각·패턴 (STAGES 가 고름)
import type { Boss, World } from './types';
import { createMushroom, runPattern as mushroomPattern, thinkMushroom } from './mushroom';
import { createQueen, runQueen, thinkQueen } from './queen';
import { createDeep, runDeep, thinkDeep } from './deep';
import { MUSHROOM } from '../data/mushroom';
import { QUEEN } from '../data/queen';
import { DEEP } from '../data/deep';

export interface BossDef {
  name: string; gap: number;
  create: (w: World) => Boss[];
  think: (w: World, b: Boss) => void;
  runPattern: (w: World, b: Boss, n: number) => number;
}

export const BOSSES = {
  mushroom: { name: '버섯왕', gap: MUSHROOM.gap, create: createMushroom, think: thinkMushroom, runPattern: mushroomPattern },
  queen: { name: '모래 여왕', gap: QUEEN.gap, create: createQueen, think: thinkQueen, runPattern: runQueen },
  deep: { name: '심해 군주', gap: DEEP.gap, create: createDeep, think: thinkDeep, runPattern: runDeep },
} satisfies Record<string, BossDef>;
export type BossId = keyof typeof BOSSES;
