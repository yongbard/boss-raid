// 스테이지의 boss 이름 → 보스 만들기·생각·패턴 (STAGES 가 고름)
import type { Boss, World } from './types';
import { createMushroom, runPattern as mushroomPattern, thinkMushroom } from './mushroom';
import { MUSHROOM } from '../data/mushroom';

export interface BossDef {
  name: string; gap: number;
  create: (w: World) => Boss[];
  think: (w: World, b: Boss) => void;
  runPattern: (w: World, b: Boss, n: number) => number;
}

export const BOSSES = {
  mushroom: { name: '버섯왕', gap: MUSHROOM.gap, create: createMushroom, think: thinkMushroom, runPattern: mushroomPattern },
} satisfies Record<string, BossDef>;
export type BossId = keyof typeof BOSSES;
