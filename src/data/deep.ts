// 보스 3 심해 군주 (설계 6.2 #3, 만드는 방식은 docs/2026-12-08-phase2c2-plan.md). hard 기준 출발값
import { HIT } from './hit';
export const DEEP = {
  hp: 20000, r: 85, x: 0, y: -200,
  firstAt: 2, gap: 0.6, cd: { 1: 8, 2: 10, 3: 12, 4: 15, 5: 7, 6: 40, 7: 20, 8: 40 } as Record<number, number>, phase2: 0.6, phase3: 0.25,
  p1: { count: 3, len: 1200, w: 100, delay: 0.3, warn: 1.0, active: 0.3, dmg: HIT.half, busy: 2.0 },                 // 촉수 내려치기 (가장자리 → 대상 자리)
  p2: { r: 110, warn: 0.9, active: 0.2, dmg: HIT.small, ink: 5, sight: 180, busy: 1.2 },                            // 먹물 (맞으면 ink 초 동안 내 둘레 sight 밖 어두움)
  p3: { r: 450, pull: 80, core: 90, warn: 0.8, active: 4, tick: 0.4, dmg: HIT.small, busy: 1.5 },                    // 소용돌이 (가운데 core 원은 계속 아픔)
  p4: { r: 40, hp: 200, life: 4, dmg: HIT.small / 4, busy: 1.5 },                                                      // 물방울 감옥 (hp × 보스 체력 배율)
  p5: { count: 3, w: 50, spacing: 240, jitter: 40, delay: 0.35, warn: 1.0, active: 0.3, dmg: HIT.normal, busy: 2.0 }, // 전기 뱀장어
  p6: { count: 2, r: 90, within: 400, apart: 250, reach: 300, anchorJitter: 60, warn: 2.2, active: 1.0, dmg: HIT.lethal, busy: 3.4 }, // 해일 (바위 뒤 = 안전 원). reach 는 소용돌이에 끌려도 닿게((220-80)×2.2 + r 보다 작게)
  p7: { rs: [450, 320, 200], every: 2, warn: 1.5, tick: 0.5, dmg: HIT.small, busy: 3.0 },                           // 밀물 (가운데 안전 원이 every 초마다 좁아짐)
};
