// 룬 (설계 9단계 6절, 9b 15개). 숫자는 출발값. good = 칸 배율을 받는 좋은 쪽, cost = 대가(그대로), n = 더 나가는 발 수
export type Tag = 'proj' | 'area' | 'move' | 'dot' | 'atk' | 'stun' | 'all';
export type RuneId = 'fork' | 'multi' | 'repeat' | 'echo' | 'focus' | 'spread' | 'trail' | 'quake'
  | 'burn' | 'bolt' | 'blast' | 'crush' | 'thrift' | 'haste' | 'link';
export type RuneCat = 'shape' | 'effect' | 'res' | 'link';

export interface RuneDef {
  name: string; rarity: 'common' | 'rare'; cat: RuneCat;
  tags: Tag[]; not?: Tag[]; notQ?: boolean; // tags 중 하나라도 맞으면 낌, not 이 하나라도 맞으면 안 됨, notQ = Q 에는 못 낌
  good?: number; cost?: number; n?: number;
  text: string;
}

export const RUNES: Record<RuneId, RuneDef> = {
  fork: { name: '갈래', rarity: 'common', cat: 'shape', tags: ['proj'], n: 1, cost: 0.75, text: '투사체 +1발, 각 피해 75%' },
  multi: { name: '다중', rarity: 'rare', cat: 'shape', tags: ['proj'], n: 2, cost: 0.6, text: '투사체 +2발(부채꼴), 각 피해 60%' },
  repeat: { name: '반복', rarity: 'rare', cat: 'shape', tags: ['proj', 'area'], not: ['move'], good: 0.6, text: '0.4초 뒤 같은 곳에 한 번 더 (피해 60%)' },
  echo: { name: '메아리', rarity: 'common', cat: 'shape', tags: ['area'], good: 0.5, text: '장판이 1초 뒤 같은 자리에서 다시 (피해 50%)' },
  focus: { name: '집중', rarity: 'common', cat: 'shape', tags: ['area'], good: 0.4, cost: 0.65, text: '범위 -35%, 피해 +40%' },
  spread: { name: '확산', rarity: 'common', cat: 'shape', tags: ['area'], good: 0.5, cost: 0.8, text: '범위 +50%, 피해 -20%' },
  trail: { name: '잔상', rarity: 'common', cat: 'shape', tags: ['move'], good: 0.3, text: '지나간 길에 1.5초 장판 (0.5초마다 피해 30%)' },
  quake: { name: '착지 충격', rarity: 'common', cat: 'shape', tags: ['move'], good: 0.6, text: '움직임이 끝난 자리에 충격파 (피해 60%)' },
  burn: { name: '불꽃', rarity: 'common', cat: 'effect', tags: ['atk'], good: 0.3, text: '맞은 대상이 3초 동안 피해 30% 를 더 받음 (화상)' },
  bolt: { name: '번개', rarity: 'rare', cat: 'effect', tags: ['atk'], good: 0.4, text: '맞고 0.3초 뒤 그 자리에 낙뢰 (피해 40%)' },
  blast: { name: '폭발', rarity: 'common', cat: 'effect', tags: ['proj'], good: 0.5, text: '맞은 자리에 작은 폭발 (피해 50%)' },
  crush: { name: '분쇄', rarity: 'rare', cat: 'effect', tags: ['atk'], good: 0.5, cost: 0.9, text: '그로기 게이지 +50%, 피해 -10%' },
  thrift: { name: '효율', rarity: 'common', cat: 'res', tags: ['all'], good: 0.4, text: '마나 -40%' },
  haste: { name: '신속', rarity: 'rare', cat: 'res', tags: ['all'], good: 0.25, cost: 0.85, text: '쿨 -25%, 피해 -15%' },
  link: { name: '이어치기', rarity: 'rare', cat: 'link', tags: ['atk'], notQ: true, text: '맞히면 Q 쿨 초기화 (Q 에는 못 낌)' },
};

export const RUNE = {
  slots: 3, slotMul: [1, 0.8, 0.6, 0.5], cdFloor: 0.4, // 칸 배율(앞 칸일수록 셈), 쿨 바닥 = 데이터 쿨 × cdFloor
  fan: 0.15,                                // 더 나가는 발 사이 각도 (라디안)
  repeatDelay: 0.4, echoDelay: 1,
  trail: { time: 1.5, tick: 0.5, w: 80 }, quakeR: 120,
  burn: { time: 3, tick: 0.5 }, bolt: { delay: 0.3, r: 60 }, blastR: 80,
  weight: { common: 3, rare: 1 },           // 3택1·드랍 무게
  picks: 3, drops: 2,                       // 한 판 3택1 횟수, 보스 드랍 수
};
