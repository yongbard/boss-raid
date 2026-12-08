// 능력치 → 보스전에서 쓰는 값. 스킬 피해 = 기본 피해 + 계수 × 주 능력치 (설계 5.1)
import type { PlayerSpec, QSpec, SkillLevels, SkillSpec, Stats } from './types';
import type { CharDef, SkillDef } from '../data/characters';
import { STAT } from '../data/stats';
import { PLAYER } from '../data/player';

export function statsOf(c: CharDef, level: number, alloc: Stats): Stats {
  const g = (k: keyof Stats) => c.base[k] + c.growth[k] * (level - 1) + alloc[k];
  return { str: g('str'), int: g('int'), agi: g('agi') };
}

/** 스킬 정의 + 레벨 → 최종 값. 배열은 레벨별 값, dmg = base[레벨] + coef × 주 능력치, 대기는 민첩으로 줄임. 레벨 0 이면 없음 */
function skillOf(c: CharDef, d: SkillDef, lv: number, s: Stats): SkillSpec | undefined {
  if (lv <= 0) return undefined;
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d))
    if (k !== 'name' && k !== 'base' && k !== 'coef') o[k] = Array.isArray(v) ? v[lv - 1] : v;
  if (d.base) o.dmg = d.base[lv - 1] + (d.coef ?? 0) * s[c.main];
  o.cd = (o.cd as number) / (1 + s.agi * STAT.cdPerAgi);
  return o as SkillSpec;
}

export function specOf(c: CharDef, s: Stats, lv: SkillLevels): PlayerSpec {
  return {
    maxHp: STAT.hpBase + s.str * STAT.hpPerStr, hpRegen: s.str * STAT.regenPerStr,
    maxMana: STAT.manaBase + s.int * STAT.manaPerInt, manaRegen: STAT.manaRegenBase + s.int * STAT.manaRegenPerInt,
    armor: s.agi * STAT.armorPerAgi + c.armorBonus, speed: PLAYER.speed, passive: c.passive, pullImmune: c.pullImmune,
    q: skillOf(c, c.q, lv.q, s) as QSpec, w: skillOf(c, c.w, lv.w, s), e: skillOf(c, c.e, lv.e, s), r: skillOf(c, c.r, lv.r, s),
  };
}

/** 받는 피해 배율: 방어가 커질수록 줄지만 0 이 되지는 않는다 */
export function armorFactor(a: number): number {
  const x = a * STAT.armorK;
  return 1 - x / (1 + x);
}
