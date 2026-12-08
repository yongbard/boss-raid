// 첫 공개판 캐릭터 3 (설계 5.4, 16절). 기본 공격 없음, Q 만 (2a). base·growth 는 힘/지능/민첩
import type { CharId, StatKey, Stats } from '../core/types';

export type QDef = { name: string; base: number[]; coef: number; cd: number } & (
  | { kind: 'shot'; range: number; speed: number; pierce: boolean }
  | { kind: 'dash'; dist: number; speed: number; stun: number });
export interface CharDef { id: CharId; name: string; main: StatKey; tier: string; base: Stats; growth: Stats; q: QDef }

export const CHARS: Record<CharId, CharDef> = {
  guard: {
    id: 'guard', name: '강철 수문장', main: 'str', tier: '초반',
    base: { str: 24, int: 10, agi: 12 }, growth: { str: 2.2, int: 1.0, agi: 1.2 },
    q: { name: '방패 돌진', kind: 'dash', base: [70, 90, 110, 130, 150], coef: 1.0, cd: 1.0, dist: 220, speed: 900, stun: 0.5 },
  },
  astro: {
    id: 'astro', name: '별빛 점성술사', main: 'int', tier: '후반',
    base: { str: 12, int: 18, agi: 10 }, growth: { str: 1.4, int: 3.6, agi: 1.0 },
    q: { name: '별똥 화살', kind: 'shot', base: [15, 25, 35, 45, 55], coef: 2.4, cd: 1.0, range: 650, speed: 600, pierce: false },
  },
  archer: {
    id: 'archer', name: '바람 궁수', main: 'agi', tier: '중반',
    base: { str: 14, int: 12, agi: 18 }, growth: { str: 1.6, int: 1.4, agi: 2.8 },
    q: { name: '관통 화살', kind: 'shot', base: [25, 35, 45, 55, 65], coef: 1.5, cd: 0.7, range: 700, speed: 900, pierce: true },
  },
};
