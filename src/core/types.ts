export type Shape =
  | { k: 'circle'; x: number; y: number; r: number }
  | { k: 'rect'; x: number; y: number; angle: number; len: number; w: number } // (x,y) 에서 angle 방향으로 len, 폭 w
  | { k: 'safe'; circles: { x: number; y: number; r: number }[] };             // 투기장에서 원들 밖이 모두 위험

export interface Hazard {
  id: number; shape: Shape; warnUntil: number; activeUntil: number; dmg: number;
  tick?: number; slow?: number; hit: Set<number>; lastTick: Map<number, number>;
}
export interface Player {
  id: number; x: number; y: number; hp: number; maxHp: number; alive: boolean;
  invulnUntil: number; nextShotAt: number;
}
export interface Boss {
  id: number; x: number; y: number; r: number; hp: number; maxHp: number;
  nextPatternAt: number; lastPattern: number; charge?: { vx: number; vy: number; from: number; until: number };
}
export interface Bullet { x: number; y: number; vx: number; vy: number; r: number; dmg: number; until: number; from?: number } // from 전에는 멈춤·안 맞음·안 보임
export interface Add { id: number; x: number; y: number; r: number; hp: number; speed: number; dmg: number }
export interface Shot { x: number; y: number; vx: number; vy: number; dmg: number; until: number }
export interface World {
  t: number; rng: () => number; nextId: number; players: Player[]; bosses: Boss[];
  hazards: Hazard[]; bullets: Bullet[]; adds: Add[]; shots: Shot[]; split: boolean;
  result: 'playing' | 'win' | 'lose'; bossInvulnerable: boolean;
  pendingEvents: GameEvent[]; // think 가 넣고 step 이 비우며 내보냄
}
export interface PlayerInput { id: number; mx: number; my: number; attack: boolean } // mx,my 는 -1 ~ 1, 길이 1 넘으면 1로
export type GameEvent =
  | { type: 'hit'; playerId: number; dmg: number }
  | { type: 'pattern'; bossId: number; pattern: number }
  | { type: 'bossDown'; bossId: number }
  | { type: 'win' }
  | { type: 'lose' };

export type StatKey = 'str' | 'int' | 'agi';
export type Stats = Record<StatKey, number>;
export type CharId = 'guard' | 'astro' | 'archer';
/** 레벨·능력치를 반영한 최종 스킬 값 */
export type SkillSpec =
  | { kind: 'shot'; dmg: number; cd: number; range: number; speed: number; pierce: boolean }
  | { kind: 'dash'; dmg: number; cd: number; dist: number; speed: number; stun: number };
export interface PlayerSpec { maxHp: number; hpRegen: number; maxMana: number; manaRegen: number; armor: number; speed: number; q: SkillSpec }
