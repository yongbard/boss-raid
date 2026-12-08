// 능력치 → 보스전에서 쓰는 값. 스킬 피해 = 기본 피해 + 계수 × 주 능력치 (설계 5.1)
import type { PlayerSpec, Stats } from './types';
import type { CharDef } from '../data/characters';
import { STAT } from '../data/stats';
import { PLAYER } from '../data/player';

export function statsOf(c: CharDef, level: number, alloc: Stats): Stats {
  const g = (k: keyof Stats) => c.base[k] + c.growth[k] * (level - 1) + alloc[k];
  return { str: g('str'), int: g('int'), agi: g('agi') };
}

export function specOf(c: CharDef, s: Stats, qLevel: number): PlayerSpec {
  const { q } = c;
  const dmg = q.base[qLevel - 1] + q.coef * s[c.main];
  const cd = q.cd / (1 + s.agi * STAT.cdPerAgi);
  return {
    maxHp: STAT.hpBase + s.str * STAT.hpPerStr, hpRegen: s.str * STAT.regenPerStr,
    maxMana: s.int * STAT.manaPerInt, manaRegen: s.int * STAT.manaRegenPerInt,
    armor: s.agi * STAT.armorPerAgi, speed: PLAYER.speed,
    q: q.kind === 'shot'
      ? { kind: 'shot', dmg, cd, range: q.range, speed: q.speed, pierce: q.pierce }
      : { kind: 'dash', dmg, cd, dist: q.dist, speed: q.speed, stun: q.stun },
  };
}

/** 받는 피해 배율: 방어가 커질수록 줄지만 0 이 되지는 않는다 */
export function armorFactor(a: number): number {
  const x = a * STAT.armorK;
  return 1 - x / (1 + x);
}
