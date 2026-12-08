// 난이도 (설계 7절). bossHp 는 스테이지 배율과 곱한다. finale = 3구간에 패턴 8 사용
import type { Difficulty, Mods } from '../core/types';

export const DIFFICULTY: Record<Difficulty, Mods & { name: string; gold: number }> = {
  easy: { name: 'easy', bossHp: 0.7, bossDmg: 0.6, warn: 1.5, finale: false, gold: 1.0 },
  hard: { name: 'hard', bossHp: 1.0, bossDmg: 1.0, warn: 1.0, finale: true, gold: 1.5 },
  expert: { name: 'expert', bossHp: 1.4, bossDmg: 1.5, warn: 0.75, finale: true, gold: 2.0 },
};

export const HARD_MODS: Mods = { bossHp: 1, bossDmg: 1, warn: 1, finale: true };
