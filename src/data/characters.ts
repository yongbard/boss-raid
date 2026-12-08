// 첫 공개판 캐릭터 3 (설계 5.4, 16절). 기본 공격 없음, 스킬만. base·growth 는 힘/지능/민첩
// 스킬 수치에서 배열은 스킬 레벨별 값(Q·W·E 5칸, R 3칸), 숫자는 모든 레벨 같은 값. base 는 기본 피해, coef 는 주 능력치 계수
import type { CharId, Passive, SkillSpec, StatKey, Stats } from '../core/types';

export interface SkillDef {
  name: string; kind: SkillSpec['kind']; base?: number[]; coef?: number;
  [param: string]: string | number | boolean | number[] | undefined;
}
export interface CharDef {
  id: CharId; name: string; main: StatKey; tier: string; base: Stats; growth: Stats;
  q: SkillDef; w: SkillDef; e: SkillDef; r: SkillDef;
  passive: Passive; passiveText: string; armorBonus: number; pullImmune?: boolean;
}

export const CHARS: Record<CharId, CharDef> = {
  guard: {
    id: 'guard', name: '강철 수문장', main: 'str', tier: '초반',
    base: { str: 24, int: 10, agi: 12 }, growth: { str: 2.2, int: 1.0, agi: 1.2 },
    q: { name: '방패 돌진', kind: 'dash', base: [70, 90, 110, 130, 150], coef: 1.0, cd: 1.0, mana: 0, dist: 220, speed: 900, stun: 0.5 },
    w: { name: '방패 막기', kind: 'guard', mul: [0.6, 0.55, 0.5, 0.45, 0.4], time: 3, cd: 10, mana: 30 },
    e: { name: '반격 자세', kind: 'counter', base: [60, 90, 120, 150, 180], coef: 1.2, time: 1, range: 400, cd: 8, mana: 25 },
    r: { name: '철벽', kind: 'wall', base: [200, 350, 500], coef: 2.0, time: 5, mul: 0.2, blastR: 300, blastPer: 1.0, cd: 60, mana: 80 },
    passive: { kind: 'none' }, passiveText: '방어 +5, 끌어당김 면역', armorBonus: 5, pullImmune: true,
  },
  astro: {
    id: 'astro', name: '별빛 점성술사', main: 'int', tier: '후반',
    base: { str: 12, int: 18, agi: 10 }, growth: { str: 1.4, int: 3.6, agi: 1.0 },
    q: { name: '별똥 화살', kind: 'shot', base: [15, 25, 35, 45, 55], coef: 2.4, cd: 1.0, mana: 0, range: 650, speed: 600, pierce: false },
    w: { name: '성좌', kind: 'zone', shape: 'tri', size: 130, base: [20, 30, 40, 50, 60], coef: 0.6, time: 3, tick: 0.5, range: 650, cd: 9, mana: 40 },
    e: { name: '별의 장막', kind: 'invuln', time: [1.0, 1.2, 1.4, 1.6, 1.8], cd: 12, mana: 30 },
    r: { name: '유성우', kind: 'meteors', count: 10, over: 2.5, spread: 220, r: 90, base: [80, 120, 160], coef: 2.0, range: 650, cd: 60, mana: 100 },
    passive: { kind: 'stack', per: 0.1, max: 5, keep: 6 }, passiveText: 'W·E·R 을 쓸 때마다 스킬 피해 +10% (최대 5번, 6초)', armorBonus: 0,
  },
  archer: {
    id: 'archer', name: '바람 궁수', main: 'agi', tier: '중반',
    base: { str: 14, int: 12, agi: 18 }, growth: { str: 1.6, int: 1.4, agi: 2.8 },
    q: { name: '관통 화살', kind: 'shot', base: [25, 35, 45, 55, 65], coef: 1.5, cd: 0.7, mana: 0, range: 700, speed: 900, pierce: true },
    w: { name: '바람 걸음', kind: 'haste', mul: [1.3, 1.35, 1.4, 1.45, 1.5], time: 4, cd: 12, mana: 25 },
    e: { name: '뒤로 뛰며 쏘기', kind: 'backshot', dist: 200, speed: 1000, arrows: 3, spread: 0.25, range: 700, base: [30, 45, 60, 75, 90], coef: 1.0, cd: 7, mana: 30 },
    r: { name: '폭풍 화살비', kind: 'zone', shape: 'circle', size: 200, base: [25, 35, 45], coef: 0.5, time: 3, tick: 0.25, range: 700, cd: 50, mana: 90 },
    passive: { kind: 'moveCd', mul: 0.8 }, passiveText: '움직이는 동안 Q 대기 20% 빨라짐', armorBonus: 0,
  },
};
