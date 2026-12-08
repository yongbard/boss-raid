// 모든 캐릭터 공통 능력치 효과 (설계 5.1)
export const STAT = {
  hpBase: 200,
  hpPerStr: 20,
  regenPerStr: 0.05,     // 초당 체력
  manaPerInt: 12,
  manaRegenPerInt: 0.04, // 초당 마나
  cdPerAgi: 0.01,        // 재사용 대기 ÷ (1 + 민첩 × 이 값)
  armorPerAgi: 0.15,
  armorK: 0.06,          // 받는 피해 = 1 - a*k / (1 + a*k)
};
