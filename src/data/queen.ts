// 보스 2 모래 여왕 (설계 6.2 #2, 만드는 방식은 docs/2026-12-08-phase2c1-plan.md). hard 기준 출발값
import { HIT } from './hit';
export const QUEEN = {
  hp: 14000, r: 75, x: 0, y: -200,
  firstAt: 2, gap: 0.7, cd: { 1: 7, 2: 5, 3: 10, 4: 8, 5: 15, 6: 20, 7: 10, 8: 40 } as Record<number, number>, phase2: 0.6, phase3: 0.25,
  p1: { r: 110, warn: 0.8, active: 4, slow: 0.4, pull: 90, tick: 0.5, dmg: HIT.small, busy: 1.2 },                 // 모래 늪
  p2: { count: 6, r: 70, within: 300, delay: 0.15, warn: 0.9, active: 0.2, dmg: HIT.normal, busy: 1.8 },            // 모래 기둥
  p3: { hide: 1.2, r: 120, active: 0.3, dmg: HIT.half, busy: 2.0 },                                              // 땅속 잠행
  p4: { count: 13, spacing: 90, r: 26, speed: 300, gapCount: 2, dmg: HIT.small, second: 0.9, lead: 0.6, busy: 2.0 }, // 풍뎅이 떼. lead 초만큼 투기장 밖에서 다가옴(예고 대신)
  p5: { ring: 250, life: 12, busy: 1.0 },                                                                   // 신기루 (네 자리 중 하나가 진짜)
  p6: { time: 6, sight: 230, busy: 0.8 },                                                                   // 모래 폭풍 (내 둘레 sight 밖 어두움)
  p7: { count: 2, r: 60, spread: 120, warn: 0.5, speed: 140, time: 6, tick: 0.4, dmg: HIT.small, busy: 1.5 },      // 회오리
  p8: { count: 3, every: 1.0, warn: 1.2, r: 90, lastR: 160, stalk: 400, lock: 0.6, lastLock: 0.9, active: 0.3, dmg: HIT.half, busy: 4.2 }, // 매장: 땅속에서 쫓아와 세 번 솟음(마지막 즉사). lock 초 전에 굳어서 움직이면 빠져나감
};
