# 2a단계 한 판 뼈대 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:subagent-driven-development (추천) 또는 superpowers:executing-plans 로 과제 하나씩 진행한다. 단계는 체크박스(- [ ])로 표시한다.

목표: 혼자서 난이도·캐릭터를 고르고 → 상점 → 보스전 → 결과(경험치·골드) → 능력치 분배 → 다음 스테이지를 3번 돌아 클리어하거나, 목숨 2개를 다 써서 끝나는 한 판을 할 수 있다. 창을 닫아도 스테이지 사이부터 이어 한다.

구조: 판 상태(RunState)는 src/core/run.ts 의 순수 함수로 바꾸고 vitest 로 시험한다. 보스전 World 는 판 상태에서 뽑은 PlayerSpec(능력치로 계산한 체력·공격 등)과 Mods(난이도 × 스테이지)를 받는다. 장면은 제목 → 캠프(결과·능력치·상점) → 투기장 셋이고, 로컬 저장은 캠프에 들어올 때 한다.

기술: 1단계 그대로 (Phaser 4.2.x, Vite, TypeScript, vitest). 의존성을 더하지 않는다.

설계: docs/2026-12-08-boss-raid-design.md (3절 흐름, 4절 목숨, 5.1 능력치, 7절 난이도, 8.2 상점, 9절 화면, 16절 첫 공개판)

## 2단계 나누기 (제안)

설계 14절 단계 2 는 한 계획으로 쓰기에 너무 크다. 넷으로 나누고, 하나가 끝날 때마다 폰에서 해 볼 수 있게 한다.

```
2a  한 판 뼈대 (이 문서)   능력치·레벨, 캐릭터 3(기본 공격만), 난이도, 목숨, 상점(소비 7종), 캠프 화면, 로컬 저장. 보스는 3스테이지 모두 버섯왕(체력만 늘림)
2b  스킬                  Q W E R·지속 효과 15개, 마나, 스킬 포인트, 스킬 버튼·조준, 마나 물약
2c  보스 2·3              모래 여왕·심해 군주 패턴 16개, expert 의 패턴 겹치기·분노 시간, 정화 물약
2d  드랍과 장비            보스 3의 드랍표, 장비 6칸, 팔기, 아이템 효과
```

2a 에서 빼는 것과 이유
- 마나 물약·정화 물약: 마나를 쓰는 스킬(2b)과 독·화상 같은 상태(2c)가 없어서 사도 아무 효과가 없다. 그 단계에서 넣는다.
- 일시 정지 버튼: 폰에서 다른 앱으로 가면 화면 갱신이 멈추고 돌아오면 한 프레임에 0.1초만 흐른다(1단계). 솔로라 따로 필요 없다.
- 멀티 목숨 규칙(0개인 사람이 남이 깨면 1개로): 3단계 멀티에서 넣는다. 2a 는 솔로 규칙만(4절 솔로 줄).

## 전체 제약

- 1단계 제약 그대로: core 는 Math.random·phaser 를 쓰지 않는다, 수치는 src/data 에만, 화면 글자는 한국어, vitest maxWorkers 10, push 는 먼저 묻는다.
- 처음 목숨 2, 최대 3. 시작 골드 300. 죽으면 그 스테이지 처치 골드(난이도 배율 적용 뒤)의 50%. (설계 4절, 8.2)
- 레벨 1 ~ 20. 레벨마다 자동 성장 + 자유 능력치 3점 + 스킬 포인트 1점(2a 는 쌓아 두기만). (설계 5.1)
- 공통 능력치: 힘 1당 최대 체력 +20, 체력 회복 +0.05/초. 지능 1당 최대 마나 +12, 마나 회복 +0.04/초. 민첩 1당 공격 속도 +1%, 방어 +0.15. 주 능력치 1당 기본 공격 피해 +1. (설계 5.1)
- 난이도: 보스 체력 ×0.7 / ×1.0 / ×1.4, 보스 피해 ×0.6 / ×1.0 / ×1.5, 예고 시간 ×1.5 / ×1.0 / ×0.75, easy 는 패턴 8 없음, 골드 ×1.0 / ×1.5 / ×2.0. (설계 7절)
- 소비 아이템 칸 4개, 같은 것은 최대 5개까지 겹침. 생명의 깃털은 목숨 최대 3, 스테이지마다 1개만. (설계 8.2)
- 저장은 솔로만, 스테이지 사이에만. 판이 끝나면(클리어·목숨 0) 저장을 지운다.
- 작업 가지 feat/phase2a. main 에 합치기와 push 는 사용자에게 묻는다.

## 검토 초점 (시험으로 묶음)

1. 저장된 글이 망가졌거나 옛 형식이거나 끝난 판이면 → 무시하고 새로 시작(이어 하기 버튼 없음). 과제 4 parseSave 시험.
2. 마지막 목숨으로 죽음 → 판 끝, 저장이 지워져 이어 하기로 되살아나지 않음. 과제 4 loseStage 시험 + 과제 5 확인.
3. 20레벨에서 경험치를 더 받음 → 레벨·점수가 더 늘지 않음. 과제 4 addExp 시험.
4. 생명의 깃털을 목숨 3개일 때 / 같은 스테이지에 두 번 / 골드가 딱 맞을 때 삼 → 앞 둘은 거절, 딱 맞으면 삼. 과제 4 buy 시험.
5. easy 에서 패턴 8이 나옴, 돌진 예고와 실제 돌진 시작이 어긋남 → 패턴 8 없음, 돌진 시작 = 예고 끝. 과제 2 시험.

---

## 파일

```
src/core/types.ts          고침: StatKey, Stats, PlayerSpec, Mods, ItemId, Slot, Player·World·PlayerInput·GameEvent 에 칸 추가
src/core/stats.ts          새로: statsOf, specOf, armorFactor
src/core/world.ts          고침: createWorld 선택 인자(specs, items, mods), spec 으로 이동·공격·회복, 피해에 난이도·방어·보호막, 아이템 쓰기
src/core/mushroom.ts       고침: mods 반영 (체력, 예고, 패턴 8 제외)
src/core/run.ts            새로: 판 상태와 바꾸기, 상점 사기, parseSave
src/data/characters.ts     새로: 캐릭터 3
src/data/stats.ts          새로: 공통 능력치 수치
src/data/difficulty.ts     새로: 난이도 표
src/data/stages.ts         새로: 스테이지 3 (보스, 체력 배율, 골드, 경험치), 경험치 곡선
src/data/items.ts          새로: 상점 목록·가격, 아이템 효과 수치, 판 시작 값
src/data/player.ts         고침: DEFAULT_SPEC (1단계 값 그대로, 시험·perf 용)
src/game/ui.ts             새로: button(scene, x, y, label, onClick) — 세 장면이 같이 씀
src/game/save.ts           새로: saveRun, loadRun, clearRun (localStorage, try/catch)
src/game/TitleScene.ts     새로: 난이도·캐릭터 고르기, 시작, 이어 하기
src/game/CampScene.ts      새로: 지난 결과, 능력치 분배, 상점, 가방, 출발
src/game/ArenaScene.ts     고침: 판 상태로 World 만들기, 승패 → run 바꾸기 → 캠프 / 끝 화면, HUD(목숨·레벨·아이템)
src/game/input.ts          고침: 아이템 버튼 4 + 키 1 ~ 4, addPointer 대신 게임 설정 activePointers
src/main.ts                고침: 장면 목록 [TitleScene, CampScene, ArenaScene], input.activePointers 3
src/core/*.test.ts         stats.test.ts, run.test.ts 새로, world.test.ts·mushroom.test.ts 에 더함
```

## 핵심 타입 (과제 1·2 가 만들고 모두가 씀)

```ts
export type StatKey = 'str' | 'int' | 'agi';
export type Stats = Record<StatKey, number>;
export interface PlayerSpec { maxHp: number; hpRegen: number; maxMana: number; manaRegen: number; armor: number;
  speed: number; shotEvery: number; shotDmg: number; range: number } // 마나는 2a 에서 캠프 표시만
export interface Mods { bossHp: number; bossDmg: number; warn: number; finale: boolean } // 난이도 × 스테이지. finale = 패턴 8 사용
export type ItemId = 'hp' | 'shield' | 'rage' | 'blink';
export interface Slot { id: ItemId; n: number }
// Player 에 더함: spec: PlayerSpec; dirX: number; dirY: number (마지막 이동 방향, 처음 0,-1); shieldUntil: number; rageUntil: number; items: Slot[]
// World 에 더함: mods: Mods
// PlayerInput 에 더함: item?: number   // 이번 조각에 쓸 칸 번호 0 ~ 3
// GameEvent 에 더함: { type: 'item'; playerId: number; item: ItemId }

export type CharId = 'guard' | 'astro' | 'archer';
export type Difficulty = 'easy' | 'hard' | 'expert';
export type ShopId = ItemId | 'elixirStr' | 'elixirInt' | 'elixirAgi' | 'book' | 'feather';
export type BuyResult = 'ok' | 'gold' | 'full' | 'max' | 'once';
export interface RunState {
  v: 1; seed: number; char: CharId; diff: Difficulty;
  stage: number; attempt: number;          // stage 0 부터, attempt 는 같은 스테이지 다시 한 횟수
  lives: number; gold: number; level: number; exp: number;
  alloc: Stats; free: number; skillPts: number;  // alloc = 자유 점수 + 비약으로 더한 값
  items: Slot[]; featherStage: number;     // 깃털을 산 스테이지, 처음 -1
  state: 'camp' | 'over' | 'cleared';
  last?: { win: boolean; gold: number; exp: number }; // 캠프 위쪽에 보여 줄 지난 보스전 결과
}
```

## 수치 (src/data, 출발점. 2b 에서 스킬과 같이 다시 맞춤)

```
stats.ts       hpBase 200, hpPerStr 20, regenPerStr 0.05, manaPerInt 12, manaRegenPerInt 0.04, atkSpdPerAgi 0.01, armorPerAgi 0.15, armorK 0.06
               방어 → 받는 피해 배율 armorFactor(a) = 1 - a*k / (1 + a*k)
characters.ts  guard  강철 수문장   주 힘   base 힘 24 지능 10 민첩 12  growth 2.2 / 1.0 / 1.2  atkBase 20 atkEvery 0.8 range 120
               astro  별빛 점성술사 주 지능 base 12 / 18 / 10        growth 1.4 / 3.6 / 1.0  atkBase 6  atkEvery 0.5 range 600
               archer 바람 궁수     주 민첩 base 14 / 12 / 18        growth 1.6 / 1.4 / 2.8  atkBase 4  atkEvery 0.4 range 600
               공격 간격 = atkEvery / (1 + 민첩 × 0.01), 기본 공격 피해 = atkBase + 주 능력치, 이동 속도는 PLAYER.speed
difficulty.ts  easy  { bossHp 0.7, bossDmg 0.6, warn 1.5,  finale false, gold 1.0 }
               hard  { 1.0, 1.0, 1.0, true, 1.5 }   expert { 1.4, 1.5, 0.75, true, 2.0 }
stages.ts      [{ boss 'mushroom', hpMul 1.0, gold 200, exp 250 }, { 'mushroom', 1.6, 300, 450 }, { 'mushroom', 2.4, 400, 650 }]
               다음 레벨까지 경험치 need(lv) = 100 + 50 × (lv - 1). 스테이지마다 약 2레벨 (1 → 3 → 5 → 7)
items.ts       RUN   { startGold 300, startLives 2, maxLives 3, deathGold 0.5, slots 4, stackMax 5, freePerLevel 3, skillPerLevel 1, maxLevel 20 }
               ITEM  { hpHeal 0.4, shieldTime 3, rageTime 30, rageMul 1.25, blinkDist 180, elixir 2, bookExp 100 }
               SHOP  hp 체력 물약 50, shield 보호막 물약 80, rage 분노 물약 120, blink 순간이동 두루마리 70,
                     elixirStr/Int/Agi 능력치 비약(힘/지능/민첩) 200, book 경험의 책 150, feather 생명의 깃털 600
player.ts      DEFAULT_SPEC = { maxHp 500, hpRegen 0, maxMana 0, manaRegen 0, armor 0, speed 220, shotEvery 0.33, shotDmg 20, range 600 }
               (1단계 PLAYER 값 그대로. PLAYER 의 r, shotSpeed, invuln, startY, spacing 은 그대로 둠)
```

보호막 물약은 설계의 "3초 피해 흡수"를 "3초 동안 모든 피해 막음"으로 정한다(빌더). 숲의 분노를 사서 넘기는 수단이 되어 80골드 값이 있다.

---

### 과제 1: 능력치와 캐릭터

Files: src/core/types.ts, src/core/stats.ts, src/data/stats.ts, src/data/characters.ts, src/core/stats.test.ts

Interfaces
- Produces: statsOf(c: CharDef, level: number, alloc: Stats): Stats, specOf(c: CharDef, s: Stats): PlayerSpec, armorFactor(armor: number): number, CHARS: Record<CharId, CharDef>
- CharDef = { id: CharId; name: string; main: StatKey; base: Stats; growth: Stats; atkBase: number; atkEvery: number; range: number }

- [ ] 1. 실패하는 시험 src/core/stats.test.ts

```ts
const zero = { str: 0, int: 0, agi: 0 };
test('바람 궁수 1레벨', () => {
  const s = statsOf(CHARS.archer, 1, zero);
  expect(s).toEqual({ str: 14, int: 12, agi: 18 });
  const p = specOf(CHARS.archer, s);
  expect(p.maxHp).toBe(480);
  expect(p.hpRegen).toBeCloseTo(0.7);
  expect(p.armor).toBeCloseTo(2.7);
  expect(p.shotDmg).toBe(22);
  expect(p.shotEvery).toBeCloseTo(0.4 / 1.18);
  expect(p.range).toBe(600);
});
test('레벨은 자동 성장, 분배는 그대로 더함', () => {
  expect(statsOf(CHARS.archer, 3, { str: 0, int: 0, agi: 3 }).agi).toBeCloseTo(18 + 2.8 * 2 + 3);
});
test('주 능력치가 아닌 것은 기본 공격 피해를 바꾸지 않음', () => {
  const a = specOf(CHARS.guard, statsOf(CHARS.guard, 1, zero));
  const b = specOf(CHARS.guard, statsOf(CHARS.guard, 1, { str: 0, int: 10, agi: 0 }));
  expect(b.shotDmg).toBe(a.shotDmg);
  expect(b.maxMana - a.maxMana).toBe(120);
});
test('방어 0 이면 그대로, 클수록 덜 받되 0 은 아님', () => {
  expect(armorFactor(0)).toBe(1);
  expect(armorFactor(10)).toBeCloseTo(1 - 0.6 / 1.6);
  expect(armorFactor(1000)).toBeGreaterThan(0);
});
```

- [ ] 2. npx vitest run src/core/stats.test.ts → 모듈 없음으로 실패
- [ ] 3. types.ts 에 StatKey, Stats, PlayerSpec, CharId 더하고 data/stats.ts, data/characters.ts, core/stats.ts 를 위 수치표대로 만든다
- [ ] 4. npx vitest run src/core/stats.test.ts → 통과, npm test → 모두 통과
- [ ] 5. 커밋: feat: 능력치와 캐릭터 3

### 과제 2: World 가 능력치·난이도를 받음

Files: src/core/types.ts, src/core/world.ts, src/core/mushroom.ts, src/data/player.ts, src/data/difficulty.ts, src/core/world.test.ts, src/core/mushroom.test.ts

Interfaces
- Consumes: PlayerSpec, armorFactor (과제 1)
- Produces: createWorld(seed, playerCount, bossFactory, opts?: { specs?: PlayerSpec[]; items?: Slot[][]; mods?: Mods }): World — 빠지면 DEFAULT_SPEC, 빈 가방, HARD_MODS
- DIFFICULTY: Record<Difficulty, { bossHp: number; bossDmg: number; warn: number; finale: boolean; gold: number }>, HARD_MODS: Mods = { bossHp 1, bossDmg 1, warn 1, finale true }
- 1단계 시험은 고치지 않고 그대로 통과해야 한다(기본값이 1단계 값).

바뀌는 규칙
- 이동 속도·공격 간격·피해·사거리는 p.spec 에서. 분노 중이면 피해 × rageMul.
- 살아 있으면 조각마다 hp += spec.hpRegen × dt (maxHp 넘지 않음).
- damage(): 보호막 중이면 막음. 아니면 dmg × mods.bossDmg × armorFactor(spec.armor). 장판·탄·졸개 모두 이 길을 탄다.
- addHazard 가 warn × mods.warn. 버섯왕 4 의 돌진 시작(from)도 warn × mods.warn. thinkMushroom 의 다음 패턴 시각 = t + busy × mods.warn + gap (easy 에서 패턴이 겹치지 않게).
- createMushroom 체력·최대 체력 × mods.bossHp. availablePatterns 는 finale 가 false 면 8 제외.

- [ ] 1. 실패하는 시험 (world.test.ts 에 더함)

```ts
test('능력치: 사거리 120 이면 200 떨어진 보스를 못 쏨', () => {
  const w = createWorld(1, 1, dummy(1000), { specs: [{ ...DEFAULT_SPEC, range: 120 }] });
  w.bosses[0].x = w.players[0].x; w.bosses[0].y = w.players[0].y - 200;
  run(w, 2, { attack: true });
  expect(w.bosses[0].hp).toBe(1000);
});
test('보스 피해 배율과 방어', () => {
  const w = createWorld(1, 1, dummy(), { specs: [{ ...DEFAULT_SPEC, armor: 10 }], mods: { ...HARD_MODS, bossDmg: 0.6 } });
  const p = w.players[0];
  addHazard(w, { k: 'circle', x: p.x, y: p.y, r: 50 }, { warn: 0, active: 1, dmg: 100 });
  step(w, STEP, [still], noThink);
  expect(p.hp).toBeCloseTo(500 - 100 * 0.6 * armorFactor(10));
});
test('체력 회복은 최대 체력을 넘지 않음', () => {
  const w = createWorld(1, 1, dummy(), { specs: [{ ...DEFAULT_SPEC, hpRegen: 10 }] });
  const p = w.players[0]; p.hp = 495;
  run(w, 1, {});
  expect(p.hp).toBe(500);
});
```

(dummy, run, still, noThink 는 world.test.ts 에 이미 있는 도우미를 쓴다. 없으면 그 파일 방식대로 만든다.)

mushroom.test.ts 에 더함

```ts
const easy = { ...HARD_MODS, ...DIFFICULTY.easy };
test('easy: 체력 0.7배, 패턴 8 없음', () => {
  const w = createWorld(3, 1, createMushroom, { mods: easy });
  const b = w.bosses[0];
  expect(b.maxHp).toBeCloseTo(M.hp * 0.7);
  b.hp = b.maxHp * 0.1;
  expect(availablePatterns(w, b)).not.toContain(8);
});
test('easy: 몸통 박치기 예고 1.5배, 돌진은 예고 끝에 시작', () => {
  const w = createWorld(3, 1, createMushroom, { mods: easy });
  const b = w.bosses[0];
  runPattern(w, b, 4);
  expect(w.hazards[0].warnUntil).toBeCloseTo(w.t + M.p4.warn * 1.5);
  expect(b.charge!.from).toBeCloseTo(w.hazards[0].warnUntil);
});
```

- [ ] 2. npx vitest run → 새 시험만 실패 (createWorld 넷째 인자 없음 / 값 다름)
- [ ] 3. types.ts, data/player.ts(DEFAULT_SPEC), data/difficulty.ts, world.ts, mushroom.ts 를 위 규칙대로 고친다. draw.ts 의 PLAYER.r 는 그대로
- [ ] 4. npm test → 1단계 시험 포함 모두 통과, npm run typecheck 통과
- [ ] 5. 커밋: feat: 보스전이 능력치와 난이도를 받음

### 과제 3: 보스전에서 소비 아이템 쓰기

Files: src/core/world.ts, src/data/items.ts, src/core/world.test.ts

Interfaces
- Consumes: Player.items, PlayerInput.item (과제 2 타입)
- Produces: ITEM, RUN, SHOP (data/items.ts). 쓰면 GameEvent { type: 'item' } 하나

규칙: 조각 처음, 이동 전에 처리. 살아 있고 그 칸에 아이템이 있으면 효과를 내고 n 을 1 줄이며, 0 이 되면 칸을 지운다(뒤 칸이 앞으로). 그 외(빈 칸, 죽음, 판 끝)는 아무 일 없음.
- hp: hp += maxHp × 0.4 (최대 체력까지)
- shield: shieldUntil = t + 3
- rage: rageUntil = t + 30
- blink: 마지막 이동 방향(dirX, dirY)으로 180 이동 후 clampToArena. 움직인 적 없으면 위쪽(0, -1)

- [ ] 1. 실패하는 시험

```ts
test('체력 물약: 40% 회복, 개수 줄고 다 쓰면 칸이 빠짐', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'hp', n: 1 }, { id: 'blink', n: 2 }]] });
  const p = w.players[0]; p.hp = 100;
  step(w, STEP, [{ ...still, item: 0 }], noThink);
  expect(p.hp).toBe(300);
  expect(p.items).toEqual([{ id: 'blink', n: 2 }]);
});
test('보호막 중에는 장판 피해 없음', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'shield', n: 1 }]] });
  const p = w.players[0];
  step(w, STEP, [{ ...still, item: 0 }], noThink);
  addHazard(w, { k: 'circle', x: p.x, y: p.y, r: 50 }, { warn: 0, active: 1, dmg: 100 });
  step(w, STEP, [still], noThink);
  expect(p.hp).toBe(500);
});
test('순간이동: 움직인 방향으로 180, 투기장 안', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'blink', n: 1 }]] });
  const p = w.players[0];
  step(w, STEP, [{ ...still, mx: 1 }], noThink);
  const x0 = p.x;
  step(w, STEP, [{ ...still, item: 0 }], noThink);
  expect(p.x - x0).toBeCloseTo(180);
});
test('분노: 30초 동안 기본 공격 피해 1.25배', () => { /* dummy(1000) 앞에서 분노 후 한 발 → 잃은 체력 25 */ });
test('빈 칸·죽은 사람은 아무 일 없음', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'hp', n: 1 }]] });
  const p = w.players[0]; p.alive = false; p.hp = 0;
  step(w, STEP, [{ ...still, item: 0 }, { ...still, item: 3 }], noThink);
  expect(p.items).toEqual([{ id: 'hp', n: 1 }]);
});
```

- [ ] 2. npx vitest run src/core/world.test.ts → 새 시험 실패
- [ ] 3. data/items.ts (RUN, ITEM, SHOP: Record<ShopId, { name: string; price: number }>) 와 world.ts 아이템 처리. 이동할 때 dirX, dirY 갱신(입력 길이 0 이면 그대로)
- [ ] 4. npm test → 모두 통과
- [ ] 5. 커밋: feat: 보스전 소비 아이템 4종

### 과제 4: 판 상태, 상점, 저장 형식

Files: src/core/run.ts, src/data/stages.ts, src/core/run.test.ts

Interfaces
- Consumes: CHARS, statsOf, specOf (과제 1), DIFFICULTY (과제 2), RUN, ITEM, SHOP (과제 3)
- Produces (모두 run 을 직접 고치는 함수, 장면이 부름)
  - newRun(char: CharId, diff: Difficulty, seed: number): RunState
  - playerSpec(run): PlayerSpec, worldMods(run): Mods (bossHp = 난이도 × 스테이지 hpMul), stageSeed(run): number = seed + stage × 100 + attempt
  - needExp(level): number, addExp(run, n): number (오른 레벨 수. 20레벨이면 경험치를 버림)
  - spend(run, k: StatKey): boolean (free 가 있으면 alloc[k]++)
  - winStage(run): { gold: number; exp: number } (골드·경험치 더하고 stage++, attempt 0, 마지막이면 state 'cleared', last 기록)
  - loseStage(run): { gold: number } (lives--, 골드 50%, attempt++, lives 0 이면 state 'over', last 기록)
  - buy(run, id: ShopId): BuyResult (검사 순서: 깃털 max/once → 칸 full(새 종류인데 4칸 다 참, 또는 같은 것 5개) → gold)
  - parseSave(text: string | null): RunState | null
  - STAGES, needExp 수치는 data/stages.ts

- [ ] 1. 실패하는 시험 src/core/run.test.ts

```ts
test('새 판', () => {
  const r = newRun('archer', 'hard', 1);
  expect([r.lives, r.gold, r.level, r.stage, r.state]).toEqual([2, 300, 1, 0, 'camp']);
});
test('스테이지 1 승리(hard): 골드 300, 경험치 250 → 3레벨, 점수 6, 스킬 포인트 2', () => {
  const r = newRun('archer', 'hard', 1);
  expect(winStage(r)).toEqual({ gold: 300, exp: 250 });
  expect([r.gold, r.level, r.exp, r.free, r.skillPts, r.stage]).toEqual([600, 3, 0, 6, 2, 1]);
});
test('죽음: 목숨 -1, 처치 골드 절반, 같은 스테이지. 두 번째 죽음은 판 끝', () => {
  const r = newRun('archer', 'expert', 1);
  expect(loseStage(r)).toEqual({ gold: 200 });          // 200 × 2.0 × 0.5
  expect([r.lives, r.stage, r.attempt, r.state]).toEqual([1, 0, 1, 'camp']);
  loseStage(r);
  expect([r.lives, r.state]).toEqual([0, 'over']);
});
test('세 스테이지를 다 이기면 클리어', () => {
  const r = newRun('guard', 'easy', 1);
  winStage(r); winStage(r); winStage(r);
  expect(r.state).toBe('cleared');
});
test('20레벨 위로 오르지 않음', () => {
  const r = newRun('archer', 'hard', 1);
  addExp(r, 1e9);
  expect([r.level, r.free, r.skillPts]).toEqual([20, 57, 19]);
});
test('능력치 분배는 남은 점수 안에서만', () => {
  const r = newRun('archer', 'hard', 1); r.free = 1;
  expect(spend(r, 'str')).toBe(true);
  expect(spend(r, 'str')).toBe(false);
  expect(r.alloc.str).toBe(1);
});
test('상점: 겹치기 5, 칸 4, 골드', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  for (let i = 0; i < 5; i++) expect(buy(r, 'hp')).toBe('ok');
  expect(buy(r, 'hp')).toBe('full');
  buy(r, 'shield'); buy(r, 'rage'); buy(r, 'blink');
  expect(r.items.length).toBe(4);
  r.gold = 49;
  expect(buy(r, 'shield')).toBe('gold');
  r.gold = 80;
  expect(buy(r, 'shield')).toBe('ok');
  expect(r.gold).toBe(0);
});
test('깃털: 목숨 3이면 max, 같은 스테이지 두 번째는 once', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  expect(buy(r, 'feather')).toBe('ok');
  expect(r.lives).toBe(3);
  r.lives = 2;
  expect(buy(r, 'feather')).toBe('once');
  r.stage = 1;
  r.lives = 3;
  expect(buy(r, 'feather')).toBe('max');
});
test('비약은 alloc, 책은 경험치', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  buy(r, 'elixirInt'); buy(r, 'book');
  expect([r.alloc.int, r.level, r.exp]).toEqual([2, 2, 0]);
});
test('저장 형식: 되돌려 읽기, 망가진 글·끝난 판·옛 형식은 null', () => {
  const r = newRun('astro', 'hard', 5); winStage(r);
  expect(parseSave(JSON.stringify(r))).toEqual(r);
  expect(parseSave(null)).toBeNull();
  expect(parseSave('{망가짐')).toBeNull();
  expect(parseSave(JSON.stringify({ ...r, v: 0 }))).toBeNull();
  expect(parseSave(JSON.stringify({ ...r, state: 'over' }))).toBeNull();
  expect(parseSave(JSON.stringify({ ...r, char: 'nobody' }))).toBeNull();
});
test('worldMods: expert 스테이지 2 는 보스 체력 1.4 × 1.6', () => {
  const r = newRun('archer', 'expert', 1); r.stage = 1;
  expect(worldMods(r).bossHp).toBeCloseTo(2.24);
});
```

- [ ] 2. npx vitest run src/core/run.test.ts → 모듈 없음으로 실패
- [ ] 3. data/stages.ts, core/run.ts 를 만든다. parseSave 는 JSON.parse 를 try/catch 로 감싸고 v === 1, state === 'camp', char 가 CHARS 에, diff 가 DIFFICULTY 에, stage 가 0 이상 STAGES.length 미만 정수, lives 1 이상, items 가 배열인지만 본다
- [ ] 4. npm test → 모두 통과
- [ ] 5. 커밋: feat: 판 상태·상점·저장 형식

### 과제 5: 제목·캠프 화면과 로컬 저장

Files: src/game/ui.ts, src/game/save.ts, src/game/TitleScene.ts, src/game/CampScene.ts, src/main.ts

Interfaces
- Consumes: 과제 4 의 모든 함수, CHARS, DIFFICULTY, SHOP
- Produces: 장면 키 'title', 'camp' (data: { run: RunState }), 'arena' (data: { run: RunState }). saveRun(run): void, loadRun(): RunState | null, clearRun(): void. 저장 키 'boss-raid-run'

화면 (1280 × 720)

```
제목
┌───────────────────────────────────────────────────────────┐
│                       보스 레이드                          │
│        [ easy ]   [ hard ]   [ expert ]     (고른 것 밝게) │
│  [강철 수문장 힘·초반] [별빛 점성술사 지능·후반] [바람 궁수 민첩·중반] │
│                 [ 시작 ]        [ 이어 하기 ](저장 있을 때) │
└───────────────────────────────────────────────────────────┘
캠프
┌───────────────────────────────────────────────────────────┐
│ 스테이지 2/3 · hard · 바람 궁수 Lv 5 (경험 120/300)  ♥♥  골드 640 │
│ 지난 보스전: 승리 +300 골드 +450 경험  (없으면 빈 줄)          │
│ 능력치 (남은 점수 6)        │ 상점                           │
│ 힘   21   [+]               │ 체력 물약        50  [사기]     │
│ 지능 15   [+]               │ ... SHOP 순서대로 11줄          │
│ 민첩 26   [+]               │                                │
│ 체력 620 방어 3.9 공격 30    │ 가방 [체력×2][  ][  ][  ]       │
│ 공격 간격 0.32초             │ (사기 실패면 이유 한 줄: 골드 부족 등) │
│                                              [ 출발 ]      │
└───────────────────────────────────────────────────────────┘
```

- 시작: newRun(고른 캐릭터, 고른 난이도, Date.now() % 1e9) → 캠프. 이어 하기: loadRun() → 캠프.
- 캠프에 들어올 때 saveRun(run). 능력치·사기를 누를 때마다 다시 saveRun 하고 화면 글을 새로 쓴다(장면 restart 없이 글만 바꿈).
- 출발 → 'arena' 에 run 넘김.
- main.ts: scene [TitleScene, CampScene, ArenaScene], input: { activePointers: 3 }. ArenaScene 이 직접 열리던 것(1단계)은 ?perf=1 또는 ?pattern=N 이면 run 없이 바로 'arena' 로 간다(1단계 동작 유지).

- [ ] 1. ui.ts, save.ts, TitleScene.ts, CampScene.ts, main.ts 를 만든다/고친다. save.ts 의 localStorage 읽기·쓰기는 모두 try/catch, 읽기는 parseSave 를 거친다
- [ ] 2. npm run typecheck && npm test → 통과
- [ ] 3. npm run dev 로 크롬에서 확인: 제목 → 바람 궁수·hard → 시작 → 캠프에 골드 300, 목숨 ♥♥. 체력 물약 사기 → 골드 250, 가방 [체력×1]. 새로고침 → 이어 하기 버튼 있음 → 누르면 같은 골드·가방
- [ ] 4. 커밋: feat: 제목·캠프 화면과 로컬 저장

### 과제 6: 투기장이 판을 탐

Files: src/game/ArenaScene.ts, src/game/input.ts, src/game/draw.ts(필요하면)

Interfaces
- Consumes: playerSpec, worldMods, stageSeed, winStage, loseStage, STAGES (과제 4), saveRun, clearRun (과제 5), PlayerInput.item (과제 2)

- create(data): run 이 있으면 createWorld(stageSeed(run), 1, createMushroom, { specs: [playerSpec(run)], items: [run.items 복사], mods: worldMods(run) }). run 이 없으면(perf, pattern) 1단계 그대로.
- 끝나면 run.items = 내 플레이어 items. 승리 → winStage → state 'cleared' 면 clearRun 후 끝 화면 "클리어", 아니면 캠프. 패배 → loseStage → state 'over' 면 clearRun 후 끝 화면 "판 끝", 아니면 캠프. 끝 화면의 [처음으로] → 'title'. 결과 화면은 1단계 것을 고쳐 쓴다(승리/패배 글 + 버튼 "캠프로" 또는 "처음으로").
- HUD: 왼쪽 위 체력 막대 옆에 "Lv 5 ♥♥", 보스 체력 막대는 MUSHROOM.hp 대신 시작할 때 보스 maxHp 합으로 나눔.
- input.ts: scene.input.addPointer(2) 지움(main.ts 의 activePointers 로). 아이템 버튼 4개 x 530 + 75 × i, y 670, 반지름 30, 칸의 아이템 이름 첫 글자 + 개수 표시. 누르거나 키 1 ~ 4 → 다음 read() 한 번만 item 을 돌려줌. 아이템 버튼 판정을 조이스틱·공격보다 먼저 한다. read 는 조각마다 불리므로 한 번 돌려준 뒤 지운다.

- [ ] 1. 위대로 고친다
- [ ] 2. npm run typecheck && npm test && npm run build → 통과
- [ ] 3. 크롬 확인 (개발 모드라 window.game 이 있음)
  - 캠프에서 체력 물약 1 사고 출발 → 맞은 뒤 키 1 → 체력 오름, 버튼 사라짐
  - 콘솔에서 game.scene.getScene('arena').w.bosses.forEach(b => b.hp = 1) 후 한 발 → 승리 → 캠프로 → 스테이지 2/3, 골드·레벨 오름, 지난 보스전 줄
  - 콘솔에서 내 hp = 0 → 패배 → 캠프로 → 목숨 ♥, 같은 스테이지. 한 번 더 → 판 끝 → 처음으로 → 이어 하기 버튼 없음
  - 세 번 이겨서 클리어 화면 → 처음으로 → 이어 하기 없음
  - ?perf=1 과 ?pattern=4 가 1단계처럼 바로 투기장
- [ ] 4. 커밋: feat: 투기장이 판 상태를 타고 캠프와 오감

### 과제 7: 기록

- [ ] 1. README(현재 상태, 폴더 구조에 새 파일), HISTORY(2a 내용·시험 수), conversations/2026-12-08.md 에 덧붙임. projects.xlsx 취미 탭 비고 고침
- [ ] 2. 커밋: docs: 2a단계 기록
- [ ] 3. 사용자에게 main 합치기와 push 를 묻는다 (push 하면 GitHub Actions 가 시험·빌드 후 Pages 배포)
