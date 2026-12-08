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
  invulnUntil: number; nextShotAt: number; spec: PlayerSpec;
  dirX: number; dirY: number; // 마지막 이동 방향 (순간이동), 처음 위쪽
  shieldUntil: number; rageUntil: number; items: Slot[];
  dash?: { dx: number; dy: number; left: number; speed: number; dmg: number; stun: number }; // 방패 돌진 중. dx,dy 단위 방향, left 남은 거리
}
export interface Boss {
  id: number; x: number; y: number; r: number; hp: number; maxHp: number;
  nextPatternAt: number; lastPattern: number; charge?: { vx: number; vy: number; from: number; until: number };
  stunUntil?: number; // 이때까지 패턴·돌진 멈춤
}
export interface Bullet { x: number; y: number; vx: number; vy: number; r: number; dmg: number; until: number; from?: number } // from 전에는 멈춤·안 맞음·안 보임
export interface Add { id: number; x: number; y: number; r: number; hp: number; speed: number; dmg: number }
export interface Shot { x: number; y: number; vx: number; vy: number; dmg: number; until: number; pierce?: boolean; hit?: Set<number> } // pierce: 맞혀도 지나감, 같은 대상은 hit 에 넣어 한 번만
export interface World {
  t: number; rng: () => number; nextId: number; players: Player[]; bosses: Boss[];
  hazards: Hazard[]; bullets: Bullet[]; adds: Add[]; shots: Shot[]; split: boolean;
  result: 'playing' | 'win' | 'lose'; bossInvulnerable: boolean;
  pendingEvents: GameEvent[]; // think 가 넣고 step 이 비우며 내보냄
  mods: Mods;
}
// mx,my 는 -1 ~ 1, 길이 1 넘으면 1로. attack = Q 를 누르고 있음 (기본 공격 없음, 2b 에서 w·e·r 과 같이 이름 바꿈)
export interface PlayerInput { id: number; mx: number; my: number; attack: boolean; item?: number } // item: 이번 조각에 쓸 칸 0 ~ 3
export type GameEvent =
  | { type: 'hit'; playerId: number; dmg: number }
  | { type: 'pattern'; bossId: number; pattern: number }
  | { type: 'bossDown'; bossId: number }
  | { type: 'item'; playerId: number; item: ItemId }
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
export type Difficulty = 'easy' | 'hard' | 'expert';
export interface Mods { bossHp: number; bossDmg: number; warn: number; finale: boolean } // 난이도 × 스테이지. finale = 패턴 8 사용
export type ItemId = 'hp' | 'shield' | 'rage' | 'blink';
export interface Slot { id: ItemId; n: number }
export type ShopId = ItemId | 'elixirStr' | 'elixirInt' | 'elixirAgi' | 'book' | 'feather';
export type BuyResult = 'ok' | 'gold' | 'full' | 'max' | 'once';
/** 한 판 상태. 캠프에서 로컬 저장하므로 JSON 으로 그대로 쓸 수 있는 값만 */
export interface RunState {
  v: 1; seed: number; char: CharId; diff: Difficulty;
  stage: number; attempt: number;          // stage 0 부터, attempt = 같은 스테이지 다시 한 횟수
  lives: number; gold: number; level: number; exp: number;
  alloc: Stats; free: number;              // alloc = 자유 점수 + 비약으로 더한 값
  skills: { q: number }; skillPts: number;
  items: Slot[]; featherStage: number;     // 깃털을 산 스테이지, 처음 -1
  state: 'camp' | 'over' | 'cleared';
  fighting?: boolean;                      // 보스전 중 저장. 이 채로 다시 열리면 나간 것 = 패배
  last?: { win: boolean; gold: number; exp: number }; // 캠프 위쪽에 보일 지난 보스전
}
