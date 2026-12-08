// 첫 공개판 스테이지 3 (설계 16절). 2c 전까지 모두 버섯왕, 체력 배율로 차이를 둠. 골드는 난이도 배율 전
export const STAGES = [
  { boss: 'mushroom', name: '버섯왕', hpMul: 1.0, gold: 200, exp: 250 },
  { boss: 'mushroom', name: '버섯왕', hpMul: 1.6, gold: 300, exp: 450 },
  { boss: 'mushroom', name: '버섯왕', hpMul: 2.4, gold: 400, exp: 650 },
] as const;

/** 레벨 lv 에서 다음 레벨까지 경험치. 스테이지마다 약 2레벨 (1 → 3 → 5 → 7) */
export const needExp = (lv: number) => 100 + 50 * (lv - 1);
