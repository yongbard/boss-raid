# 2a단계 한 판 뼈대 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:subagent-driven-development (추천) 또는 superpowers:executing-plans 로 과제 하나씩 진행한다. 단계는 체크박스(- [ ])로 표시한다.

목표: 혼자서 난이도·캐릭터를 고르고 → 상점 → 보스전(기본 공격 없이 Q 스킬 하나로) → 결과(경험치·골드) → 능력치·Q 레벨 분배 → 다음 스테이지를 3번 돌아 클리어하거나, 목숨 2개를 다 써서 끝나는 한 판을 할 수 있다. 창을 닫아도 스테이지 사이부터 이어 한다.

구조: 판 상태(RunState)는 src/core/run.ts 의 순수 함수로 바꾸고 vitest 로 시험한다. 보스전 World 는 판 상태에서 뽑은 PlayerSpec(능력치로 계산한 체력·방어·Q)과 Mods(난이도 × 스테이지)를 받는다. World 는 캐릭터를 모르고 PlayerSpec.q 의 종류(쏘기·돌진)만 안다. 장면은 제목 → 캠프(결과·능력치·상점) → 투기장 셋이고, 로컬 저장은 캠프에서 한다.

기술: 1단계 그대로 (Phaser 4.2.x, Vite, TypeScript, vitest). 의존성을 더하지 않는다.

설계: docs/2026-12-08-boss-raid-design.md (3절 흐름, 4절 목숨, 5.1 능력치, 5.2 스킬, 7절 난이도, 8.2 상점, 9절 화면, 16절)

## 2단계 나누기

```
2a  한 판 뼈대 (이 문서)   능력치·레벨, 캐릭터 3의 Q, 난이도, 목숨, 상점(소비 7종), 캠프 화면, 로컬 저장. 보스는 3스테이지 모두 버섯왕(체력만 늘림)
2b  나머지 스킬            W E R·지속 효과 12개, 마나, 스킬 버튼·끌어 조준, 마나 물약, 남는 스킬 포인트
2c  보스 2·3              모래 여왕·심해 군주 패턴 16개, expert 의 패턴 겹치기·분노 시간, 정화 물약
2d  드랍과 장비            보스 3의 드랍표, 장비 6칸, 팔기, 아이템 효과
```

2a 에서 빼는 것: 마나 물약·정화 물약(쓸 곳이 2b·2c 에 생김), 일시 정지(솔로, 앱 전환 시 이미 멈춤), 멀티 목숨 규칙(3단계).

## 전체 제약

- 1단계 제약 그대로: core 는 Math.random·phaser 를 쓰지 않는다, 수치는 src/data 에만, 화면 글자는 한국어, vitest maxWorkers 10, push 는 먼저 묻는다.
- 기본 공격 없음. Q 만. Q 는 마나를 쓰지 않고, 누르고 있으면 대기가 끝날 때마다 가장 가까운 적에게 자동으로 쓴다. (설계 5.2, 9절)
- 스킬 피해 = 스킬 기본 피해(스킬 레벨별) + 계수 × 주 능력치. 재사용 대기 = 기본 대기 ÷ (1 + 0.01 × 민첩).
- 공통 능력치: 힘 1당 최대 체력 +20, 체력 회복 +0.05/초. 지능 1당 최대 마나 +12, 마나 회복 +0.04/초. 민첩 1당 대기 1% 빨라짐, 방어 +0.15.
- 레벨 1 ~ 20. 레벨마다 자동 성장 + 자유 능력치 3점 + 스킬 포인트 1점. Q 최대 5레벨, 1레벨에 Q 1.
- 처음 목숨 2, 최대 3. 시작 골드 300. 죽으면 그 스테이지 처치 골드(난이도 배율 뒤)의 50%.
- 난이도: 보스 체력 ×0.7 / ×1.0 / ×1.4, 보스 피해 ×0.6 / ×1.0 / ×1.5, 예고 시간 ×1.5 / ×1.0 / ×0.75, easy 는 패턴 8 없음, 골드 ×1.0 / ×1.5 / ×2.0.
- 소비 아이템 칸 4개, 같은 것 최대 5개. 생명의 깃털은 목숨 최대 3, 스테이지마다 1개만.
- 저장은 솔로만, 캠프에서만. 판이 끝나면(클리어·목숨 0) 저장을 지운다.
- 작업 가지 feat/phase2a. main 합치기와 push 는 사용자에게 묻는다.

## 검토 초점 (시험으로 묶음)

1. 저장된 글이 망가졌거나 옛 형식이거나 끝난 판 → 무시(이어 하기 없음). 과제 5 parseSave 시험.
2. 마지막 목숨으로 죽음 → 판 끝, 저장이 지워져 되살아나지 않음. 과제 5 loseStage 시험 + 과제 7 확인.
3. 20레벨에서 경험치를 더 받음 / Q 5레벨에서 포인트를 더 씀 → 더 오르지 않음. 과제 5 시험.
4. 방패 돌진이 보스를 뚫고 지나가거나 한 번에 여러 번 맞힘 → 닿으면 그 자리에서 멈추고 한 번만. 과제 3 시험.
5. easy 에서 패턴 8, 돌진 예고와 실제 돌진 시작이 어긋남 → 패턴 8 없음, 돌진 시작 = 예고 끝. 과제 2 시험.

---

## 파일

```
src/core/types.ts          고침: StatKey, Stats, SkillSpec, PlayerSpec, Mods, ItemId, Slot, CharId. Player·Boss·Shot·World·GameEvent 에 칸 추가
src/core/stats.ts          새로: statsOf, specOf, armorFactor
src/core/world.ts          고침: createWorld 선택 인자, spec 으로 이동·회복·Q, 피해에 난이도·방어·보호막, 기절, 아이템
src/core/mushroom.ts       고침: mods 반영
src/core/run.ts            새로: 판 상태, 상점, parseSave
src/data/stats.ts, characters.ts, difficulty.ts, stages.ts, items.ts   새로: 수치
src/data/player.ts         고침: DEFAULT_SPEC (1단계 값으로 만든 쏘기 Q, 시험·perf 용)
src/game/ui.ts             새로: button(scene, x, y, label, onClick, size?)
src/game/save.ts           새로: saveRun, loadRun, clearRun
src/game/TitleScene.ts, CampScene.ts   새로
src/game/ArenaScene.ts, input.ts, main.ts   고침
```

## 핵심 타입

```ts
export type StatKey = 'str' | 'int' | 'agi';
export type Stats = Record<StatKey, number>;
export type SkillSpec =   // 레벨·능력치를 반영한 최종 값
  | { kind: 'shot'; dmg: number; cd: number; range: number; speed: number; pierce: boolean }
  | { kind: 'dash'; dmg: number; cd: number; dist: number; speed: number; stun: number };
export interface PlayerSpec { maxHp: number; hpRegen: number; maxMana: number; manaRegen: number; armor: number; speed: number; q: SkillSpec }
export interface Mods { bossHp: number; bossDmg: number; warn: number; finale: boolean } // finale = 패턴 8 사용
export type ItemId = 'hp' | 'shield' | 'rage' | 'blink';
export interface Slot { id: ItemId; n: number }
export type CharId = 'guard' | 'astro' | 'archer';
// Player 에 더함: spec; dirX, dirY (마지막 이동 방향, 처음 0,-1); shieldUntil; rageUntil; items: Slot[];
//                dash?: { dx: number; dy: number; left: number; dmg: number; stun: number } (dx,dy 단위 방향, left 남은 거리)
// Boss 에 더함: stunUntil?: number      Shot 에 더함: pierce?: boolean; hit?: Set<number>
// World 에 더함: mods: Mods             PlayerInput.attack 은 이제 "Q 를 누르고 있음" (이름은 2b 에서 w·e·r 과 같이 바꿈)
// PlayerInput 에 더함: item?: number (이번 조각에 쓸 칸 0 ~ 3)   GameEvent 에 더함: { type: 'item'; playerId: number; item: ItemId }

export type Difficulty = 'easy' | 'hard' | 'expert';
export type ShopId = ItemId | 'elixirStr' | 'elixirInt' | 'elixirAgi' | 'book' | 'feather';
export type BuyResult = 'ok' | 'gold' | 'full' | 'max' | 'once';
export interface RunState {
  v: 1; seed: number; char: CharId; diff: Difficulty; stage: number; attempt: number;
  lives: number; gold: number; level: number; exp: number;
  alloc: Stats; free: number; skills: { q: number }; skillPts: number;
  items: Slot[]; featherStage: number; state: 'camp' | 'over' | 'cleared';
  last?: { win: boolean; gold: number; exp: number };
}
```

## 수치 (출발점, 2b 에서 다시 맞춤)

```
stats.ts       hpBase 200, hpPerStr 20, regenPerStr 0.05, manaPerInt 12, manaRegenPerInt 0.04, cdPerAgi 0.01, armorPerAgi 0.15, armorK 0.06
               armorFactor(a) = 1 - a*k / (1 + a*k)   (받는 피해 배율)
characters.ts  guard  강철 수문장   주 힘   base 24/10/12  growth 2.2/1.0/1.2
                      Q 방패 돌진  dash  base [70,90,110,130,150]  coef 1.0  cd 1.0  dist 220  speed 900  stun 0.5
               astro  별빛 점성술사 주 지능 base 12/18/10  growth 1.4/3.6/1.0
                      Q 별똥 화살  shot  base [15,25,35,45,55]    coef 2.4  cd 1.0  range 650  speed 600  pierce 아님
               archer 바람 궁수     주 민첩 base 14/12/18  growth 1.6/1.4/2.8
                      Q 관통 화살  shot  base [25,35,45,55,65]    coef 1.5  cd 0.7  range 700  speed 900  pierce
               (base·growth 순서는 힘/지능/민첩. 초반형은 기본 피해 높고 계수 낮게, 후반형은 반대 — 설계 5.3)
difficulty.ts  easy { bossHp 0.7, bossDmg 0.6, warn 1.5, finale false, gold 1.0 }  hard { 1, 1, 1, true, 1.5 }  expert { 1.4, 1.5, 0.75, true, 2.0 }
stages.ts      [{ boss 'mushroom', hpMul 1.0, gold 200, exp 250 }, { 'mushroom', 1.6, 300, 450 }, { 'mushroom', 2.4, 400, 650 }]
               needExp(lv) = 100 + 50 × (lv - 1)  → 1 → 3 → 5 → 7레벨
items.ts       RUN  { startGold 300, startLives 2, maxLives 3, deathGold 0.5, slots 4, stackMax 5, freePerLevel 3, skillPerLevel 1, maxLevel 20, maxSkill 5 }
               ITEM { hpHeal 0.4, shieldTime 3, rageTime 30, rageMul 1.25, blinkDist 180, elixir 2, bookExp 100 }
               SHOP 체력 물약 50, 보호막 물약 80, 분노 물약 120, 순간이동 두루마리 70, 능력치 비약(힘/지능/민첩) 200, 경험의 책 150, 생명의 깃털 600
player.ts      DEFAULT_SPEC = { maxHp PLAYER.hp, hpRegen 0, maxMana 0, manaRegen 0, armor 0, speed PLAYER.speed,
                 q: { kind 'shot', dmg PLAYER.shotDmg, cd PLAYER.shotEvery, range PLAYER.range, speed PLAYER.shotSpeed, pierce false } }
```

보호막 물약은 "3초 동안 모든 피해 막음"으로 정한다(빌더).

---

### 과제 1: 능력치와 캐릭터

Files: src/core/types.ts, src/core/stats.ts, src/data/stats.ts, src/data/characters.ts, src/core/stats.test.ts

Interfaces
- Produces: CHARS: Record<CharId, CharDef>, statsOf(c, level, alloc): Stats, specOf(c, s: Stats, qLevel: number): PlayerSpec, armorFactor(a): number
- CharDef = { id; name; main: StatKey; base: Stats; growth: Stats; q: QDef }, QDef = { name; kind; base: number[]; coef; cd; 그리고 shot 이면 range·speed·pierce, dash 면 dist·speed·stun }

- [ ] 1. 실패하는 시험

```ts
const zero = { str: 0, int: 0, agi: 0 };
test('바람 궁수 1레벨', () => {
  const s = statsOf(CHARS.archer, 1, zero);
  expect(s).toEqual({ str: 14, int: 12, agi: 18 });
  const p = specOf(CHARS.archer, s, 1);
  expect(p.maxHp).toBe(480); expect(p.hpRegen).toBeCloseTo(0.7); expect(p.armor).toBeCloseTo(2.7);
  expect(p.q).toMatchObject({ kind: 'shot', dmg: 52, range: 700, pierce: true });
  expect(p.q.cd).toBeCloseTo(0.7 / 1.18);
});
test('레벨 자동 성장 + 분배', () => {
  expect(statsOf(CHARS.archer, 3, { str: 0, int: 0, agi: 3 }).agi).toBeCloseTo(18 + 2.8 * 2 + 3);
});
test('Q 레벨은 기본 피해만 바꿈', () => {
  const s = statsOf(CHARS.archer, 1, zero);
  expect(specOf(CHARS.archer, s, 3).q.dmg).toBe(45 + 1.5 * 18);
});
test('주 능력치가 아닌 것은 스킬 피해를 바꾸지 않음', () => {
  const a = specOf(CHARS.guard, statsOf(CHARS.guard, 1, zero), 1);
  const b = specOf(CHARS.guard, statsOf(CHARS.guard, 1, { str: 0, int: 10, agi: 0 }), 1);
  expect(b.q.dmg).toBe(a.q.dmg);
  expect(b.maxMana - a.maxMana).toBe(120);
});
test('방어 0 이면 그대로, 커져도 0 은 아님', () => {
  expect(armorFactor(0)).toBe(1);
  expect(armorFactor(10)).toBeCloseTo(1 - 0.6 / 1.6);
  expect(armorFactor(1000)).toBeGreaterThan(0);
});
```

- [ ] 2. npx vitest run src/core/stats.test.ts → 모듈 없음으로 실패
- [ ] 3. 위 수치표대로 만든다
- [ ] 4. npm test → 모두 통과
- [ ] 5. 커밋: feat: 능력치와 캐릭터 3

### 과제 2: World 가 능력치·난이도를 받음

Files: src/core/types.ts, src/core/world.ts, src/core/mushroom.ts, src/data/player.ts, src/data/difficulty.ts, world.test.ts, mushroom.test.ts

Interfaces
- Produces: createWorld(seed, playerCount, bossFactory, opts?: { specs?: PlayerSpec[]; items?: Slot[][]; mods?: Mods }): World (빠지면 DEFAULT_SPEC, 빈 가방, HARD_MODS). DIFFICULTY: Record<Difficulty, Mods & { gold: number }>, HARD_MODS
- 1단계 시험은 고치지 않고 통과해야 한다.

바뀌는 규칙
- 이동 속도는 p.spec.speed, 기존 쏘기는 p.spec.q (kind 'shot' 만, 과제 3 에서 넓힘), 대기는 q.cd.
- 살아 있으면 hp += spec.hpRegen × dt (maxHp 까지).
- damage(): dmg × mods.bossDmg × armorFactor(spec.armor). 장판·탄·졸개 모두 이 길.
- addHazard 의 warn × mods.warn. 버섯왕 4 의 돌진 시작도 warn × mods.warn. 다음 패턴 시각 = t + busy × mods.warn + gap.
- createMushroom 체력 × mods.bossHp. finale 가 false 면 패턴 8 제외.

- [ ] 1. 실패하는 시험

```ts
// world.test.ts
test('보스 피해 배율과 방어', () => {
  const w = createWorld(1, 1, dummy(), { specs: [{ ...DEFAULT_SPEC, armor: 10 }], mods: { ...HARD_MODS, bossDmg: 0.6 } });
  const p = w.players[0];
  addHazard(w, { k: 'circle', x: p.x, y: p.y, r: 50 }, { warn: 0, active: 1, dmg: 100 });
  run(w, DT);
  expect(p.hp).toBeCloseTo(500 - 100 * 0.6 * armorFactor(10));
});
test('체력 회복은 최대 체력까지', () => {
  const w = createWorld(1, 1, dummy(), { specs: [{ ...DEFAULT_SPEC, hpRegen: 10 }] });
  w.players[0].hp = 495;
  run(w, 1);
  expect(w.players[0].hp).toBe(500);
});
// mushroom.test.ts
const easy = { ...DIFFICULTY.easy };
test('easy: 체력 0.7배, 패턴 8 없음', () => {
  const w = createWorld(3, 1, createMushroom, { mods: easy }), b = w.bosses[0];
  expect(b.maxHp).toBeCloseTo(M.hp * 0.7);
  b.hp = b.maxHp * 0.1;
  expect(availablePatterns(w, b)).not.toContain(8);
});
test('easy: 몸통 박치기 예고 1.5배, 돌진은 예고 끝에 시작', () => {
  const w = createWorld(3, 1, createMushroom, { mods: easy }), b = w.bosses[0];
  runPattern(w, b, 4);
  expect(w.hazards[0].warnUntil).toBeCloseTo(M.p4.warn * 1.5);
  expect(b.charge!.from).toBeCloseTo(w.hazards[0].warnUntil);
});
```

- [ ] 2. npx vitest run → 새 시험만 실패
- [ ] 3. 위 규칙대로 고친다
- [ ] 4. npm test, npm run typecheck → 통과
- [ ] 5. 커밋: feat: 보스전이 능력치와 난이도를 받음

### 과제 3: Q 세 종류 (쏘기·관통·돌진)와 기절

Files: src/core/world.ts, src/core/types.ts, world.test.ts

규칙
- 쏘기: 사거리 안 가장 가까운 보스·졸개 쪽으로 탄. pierce 면 맞혀도 사라지지 않고 같은 대상은 한 번만(shot.hit 에 id).
- 돌진: 거리와 상관없이 가장 가까운 보스·졸개 쪽으로 dash 시작(left = dist). 돌진 중에는 입력 이동 대신 min(speed × dt, left) 만큼 움직이고 투기장 안으로 묶는다. 움직인 뒤 어떤 보스·졸개와 닿으면(중심 거리 ≤ 대상 r + PLAYER.r) 그 대상에 피해, 보스면 stunUntil = t + stun, 돌진 끝. 보스 무적이면 피해만 없음.
- 기절한 보스(t < stunUntil)는 think 를 부르지 않고 돌진(charge)도 움직이지 않는다.
- 대상이 하나도 없으면 Q 를 쓰지 않는다(대기도 돌지 않음).

- [ ] 1. 실패하는 시험

```ts
const dashQ = { kind: 'dash', dmg: 94, cd: 1, dist: 220, speed: 900, stun: 0.5 } as const;
test('방패 돌진: 닿으면 한 번 맞히고 기절, 그 자리에서 멈춤', () => {
  const w = createWorld(1, 1, dummy(1000), { specs: [{ ...DEFAULT_SPEC, q: dashQ }] });
  const p = w.players[0], b = w.bosses[0];
  p.x = 0; p.y = b.y + b.r + PLAYER.r + 150;
  run(w, 0.4, { attack: true });
  expect(b.hp).toBe(1000 - 94);
  expect(b.stunUntil).toBeGreaterThan(w.t);
  expect(p.y).toBeGreaterThan(b.y + b.r);
});
test('돌진이 닿지 않으면 dist 만큼만 감', () => {
  const w = createWorld(1, 1, dummy(1000), { specs: [{ ...DEFAULT_SPEC, q: dashQ }] });
  const p = w.players[0], y0 = p.y;
  run(w, 0.4, { attack: true });
  expect(y0 - p.y).toBeCloseTo(220, 0);
  expect(w.bosses[0].hp).toBe(1000);
});
test('기절한 보스는 생각하지 않음', () => {
  const w = createWorld(1, 1, dummy());
  w.bosses[0].stunUntil = 10;
  let n = 0;
  for (let i = 0; i < 60; i++) step(w, DT, [], () => { n++; });
  expect(n).toBe(0);
  w.bosses[0].stunUntil = 0;
  step(w, DT, [], () => { n++; });
  expect(n).toBe(1);
});
test('관통 화살: 줄 선 졸개 둘 다 한 번씩', () => {
  const pierceQ = { kind: 'shot', dmg: 30, cd: 5, range: 700, speed: 900, pierce: true } as const;
  const w = createWorld(1, 1, dummy(1000), { specs: [{ ...DEFAULT_SPEC, q: pierceQ }] });
  const p = w.players[0];
  for (const dy of [100, 200]) w.adds.push({ id: w.nextId++, x: p.x, y: p.y - dy, r: 22, hp: 100, speed: 0, dmg: 0 });
  run(w, 1, { attack: true });
  expect(w.adds.map(a => a.hp)).toEqual([70, 70]);
});
```

- [ ] 2. npx vitest run src/core/world.test.ts → 새 시험 실패
- [ ] 3. 구현
- [ ] 4. npm test → 모두 통과
- [ ] 5. 커밋: feat: Q 쏘기·관통·돌진과 보스 기절

### 과제 4: 보스전 소비 아이템

Files: src/core/world.ts, src/data/items.ts, world.test.ts

규칙: 조각 처음, 이동 전에. 살아 있고 그 칸에 아이템이 있으면 효과, n - 1, 0 이면 칸 지움(뒤 칸이 당겨짐). 그 밖은 아무 일 없음.
- hp: maxHp × 0.4 회복 / shield: shieldUntil = t + 3, 그동안 damage() 가 막음 / rage: rageUntil = t + 30, 그동안 Q 피해 × 1.25 / blink: (dirX, dirY) 로 180 이동 후 투기장 안으로. 이동 입력이 있을 때 dirX, dirY 갱신

- [ ] 1. 실패하는 시험

```ts
test('체력 물약 40%, 다 쓰면 칸이 빠짐', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'hp', n: 1 }, { id: 'blink', n: 2 }]] });
  const p = w.players[0]; p.hp = 100;
  run(w, DT, { item: 0 });
  expect(p.hp).toBe(300);
  expect(p.items).toEqual([{ id: 'blink', n: 2 }]);
});
test('보호막 중에는 피해 없음', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'shield', n: 1 }]] });
  const p = w.players[0];
  run(w, DT, { item: 0 });
  addHazard(w, { k: 'circle', x: p.x, y: p.y, r: 50 }, { warn: 0, active: 1, dmg: 100 });
  run(w, DT);
  expect(p.hp).toBe(500);
});
test('순간이동: 움직인 방향으로 180', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'blink', n: 1 }]] });
  const p = w.players[0];
  run(w, DT, { mx: 1 });
  const x0 = p.x;
  run(w, DT, { item: 0 });
  expect(p.x - x0).toBeCloseTo(180);
});
test('분노: Q 피해 1.25배', () => {
  const w = createWorld(1, 1, dummy(1000), { items: [[{ id: 'rage', n: 1 }]] });
  run(w, DT, { item: 0 });
  run(w, 1.0, { attack: true });   // 첫 탄만 닿는 시간
  expect(w.bosses[0].hp).toBe(975);
});
test('죽은 사람·빈 칸은 아무 일 없음', () => {
  const w = createWorld(1, 1, dummy(), { items: [[{ id: 'hp', n: 1 }]] });
  const p = w.players[0]; p.alive = false; p.hp = 0;
  run(w, DT, { item: 0 }); run(w, DT, { item: 3 });
  expect(p.items).toEqual([{ id: 'hp', n: 1 }]);
});
```

- [ ] 2~4. 실패 확인 → 구현 → npm test 통과
- [ ] 5. 커밋: feat: 보스전 소비 아이템 4종

### 과제 5: 판 상태, 상점, 저장 형식

Files: src/core/run.ts, src/data/stages.ts, src/core/run.test.ts

Interfaces (모두 run 을 직접 고침)
- newRun(char, diff, seed): RunState / playerSpec(run): PlayerSpec / worldMods(run): Mods (bossHp = 난이도 × hpMul) / stageSeed(run) = seed + stage × 100 + attempt
- addExp(run, n): number (오른 레벨 수, 20레벨이면 경험치 버림) / spend(run, k: StatKey): boolean / spendSkill(run, 'q'): boolean
- winStage(run): { gold, exp } (stage++, attempt 0, 마지막이면 'cleared', last 기록) / loseStage(run): { gold } (lives--, attempt++, 0 이면 'over', last 기록)
- buy(run, id: ShopId): BuyResult — 검사 순서: 깃털 max → once → 칸 full → gold
- parseSave(text: string | null): RunState | null — JSON.parse try/catch, v === 1, state 'camp', char·diff 가 표에 있음, stage 0 이상 STAGES.length 미만 정수, lives ≥ 1, items 배열, skills.q 1 ~ 5

- [ ] 1. 실패하는 시험

```ts
test('새 판', () => {
  const r = newRun('archer', 'hard', 1);
  expect([r.lives, r.gold, r.level, r.stage, r.skills.q, r.skillPts, r.state]).toEqual([2, 300, 1, 0, 1, 0, 'camp']);
});
test('스테이지 1 승리(hard): 골드 300, 경험치 250 → 3레벨', () => {
  const r = newRun('archer', 'hard', 1);
  expect(winStage(r)).toEqual({ gold: 300, exp: 250 });
  expect([r.gold, r.level, r.exp, r.free, r.skillPts, r.stage]).toEqual([600, 3, 0, 6, 2, 1]);
});
test('죽음: 목숨 -1, 처치 골드 절반, 같은 스테이지. 두 번째는 판 끝', () => {
  const r = newRun('archer', 'expert', 1);
  expect(loseStage(r)).toEqual({ gold: 200 });
  expect([r.lives, r.stage, r.attempt, r.state]).toEqual([1, 0, 1, 'camp']);
  loseStage(r);
  expect([r.lives, r.state]).toEqual([0, 'over']);
});
test('세 번 이기면 클리어', () => {
  const r = newRun('guard', 'easy', 1); winStage(r); winStage(r); winStage(r);
  expect(r.state).toBe('cleared');
});
test('20레벨 위로 안 오름', () => {
  const r = newRun('archer', 'hard', 1); addExp(r, 1e9);
  expect([r.level, r.free, r.skillPts]).toEqual([20, 57, 19]);
});
test('분배는 남은 점수 안에서, Q 는 5까지', () => {
  const r = newRun('archer', 'hard', 1); r.free = 1; r.skillPts = 10;
  expect([spend(r, 'str'), spend(r, 'str')]).toEqual([true, false]);
  for (let i = 0; i < 4; i++) expect(spendSkill(r, 'q')).toBe(true);
  expect(spendSkill(r, 'q')).toBe(false);
  expect([r.skills.q, r.skillPts]).toEqual([5, 6]);
});
test('상점: 겹치기 5, 칸 4, 골드 딱 맞으면 삼', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  for (let i = 0; i < 5; i++) expect(buy(r, 'hp')).toBe('ok');
  expect(buy(r, 'hp')).toBe('full');
  buy(r, 'shield'); buy(r, 'rage'); buy(r, 'blink');
  expect(r.items.length).toBe(4);
  r.gold = 79; expect(buy(r, 'shield')).toBe('gold');
  r.gold = 80; expect(buy(r, 'shield')).toBe('ok'); expect(r.gold).toBe(0);
});
test('깃털: 목숨 3이면 max, 같은 스테이지 두 번째는 once', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  expect(buy(r, 'feather')).toBe('ok'); expect(r.lives).toBe(3);
  r.lives = 2; expect(buy(r, 'feather')).toBe('once');
  r.stage = 1; r.lives = 3; expect(buy(r, 'feather')).toBe('max');
});
test('비약은 alloc, 책은 경험치', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  buy(r, 'elixirInt'); buy(r, 'book');
  expect([r.alloc.int, r.level, r.exp]).toEqual([2, 2, 0]);
});
test('저장 형식', () => {
  const r = newRun('astro', 'hard', 5); winStage(r);
  expect(parseSave(JSON.stringify(r))).toEqual(r);
  for (const bad of [null, '{망가짐', JSON.stringify({ ...r, v: 0 }), JSON.stringify({ ...r, state: 'over' }), JSON.stringify({ ...r, char: 'nobody' })])
    expect(parseSave(bad)).toBeNull();
});
test('expert 스테이지 2 보스 체력 1.4 × 1.6', () => {
  const r = newRun('archer', 'expert', 1); r.stage = 1;
  expect(worldMods(r).bossHp).toBeCloseTo(2.24);
});
```

- [ ] 2~4. 실패 확인 → 구현 → npm test 통과
- [ ] 5. 커밋: feat: 판 상태·상점·저장 형식

### 과제 6: 제목·캠프 화면과 로컬 저장

Files: src/game/ui.ts, src/game/save.ts, src/game/TitleScene.ts, src/game/CampScene.ts, src/main.ts

```
제목
│                       보스 레이드                          │
│        [ easy ]   [ hard ]   [ expert ]     (고른 것 밝게) │
│  [강철 수문장 힘·초반] [별빛 점성술사 지능·후반] [바람 궁수 민첩·중반] │
│                 [ 시작 ]        [ 이어 하기 ](저장 있을 때) │
캠프
│ 스테이지 2/3 · hard · 바람 궁수 Lv 5 (경험 120/300)  ♥♥  골드 640 │
│ 지난 보스전: 승리 +300 골드 +450 경험                           │
│ 능력치 (남은 점수 6)          │ 상점                           │
│ 힘 21 [+]  지능 15 [+]  민첩 26 [+] │ 체력 물약 50 [사기] ... 9줄  │
│ 체력 620 · 방어 3.9 · 마나 180 │ 가방 [체력×2][ ][ ][ ]          │
│ Q 관통 화살 Lv 1 [+] (스킬 포인트 2) 피해 52 · 대기 0.59초 │ 사기 실패 이유 한 줄 │
│                                              [ 출발 ]      │
```

- 시작: newRun(캐릭터, 난이도, Date.now() % 1e9) → 'camp'. 이어 하기: loadRun() → 'camp'.
- 캠프: 들어올 때와 [+]·[사기] 때마다 saveRun, 글만 다시 씀. [출발] → 'arena' { run }.
- save.ts: 키 'boss-raid-run', localStorage 는 모두 try/catch, 읽기는 parseSave.
- main.ts: scene [TitleScene, CampScene, ArenaScene], input { activePointers: 3 }. ?perf=1·?pattern=N 이면 바로 'arena'(run 없이, 1단계 동작).

- [ ] 1. 만든다
- [ ] 2. npm run typecheck, npm test 통과
- [ ] 3. 크롬: 제목 → 궁수·hard → 시작 → 캠프 골드 300 ♥♥ → 체력 물약 사기 → 골드 250, 가방 → 새로고침 → 이어 하기 → 같은 골드·가방
- [ ] 4. 커밋: feat: 제목·캠프 화면과 로컬 저장

### 과제 7: 투기장이 판을 탐

Files: src/game/ArenaScene.ts, src/game/input.ts

- create(data): run 이 있으면 createWorld(stageSeed(run), 1, createMushroom, { specs: [playerSpec(run)], items: [run.items 복사], mods: worldMods(run) }), 없으면 1단계 그대로.
- 끝나면 run.items = 내 items. 승리 → winStage, 패배 → loseStage. 'cleared'·'over' 면 clearRun 후 "클리어"·"판 끝" + [처음으로] → 'title'. 아니면 "승리"·"패배" + [캠프로] → 'camp'.
- HUD: 체력 막대 옆 "Lv 5 ♥♥". 보스 체력 막대는 시작할 때 보스 maxHp 합으로 나눔. Q 버튼(글자 "Q")에 남은 대기만큼 어둡게 덮음.
- input.ts: addPointer 지움. 아이템 버튼 4개 x 530 + 75 × i, y 670, r 30, 이름 첫 글자 + 개수. 누르거나 키 1 ~ 4 → 다음 read() 한 번만 item. 아이템 버튼 판정이 조이스틱보다 먼저. Q 는 버튼·스페이스·Q 키.

- [ ] 1. 고친다
- [ ] 2. npm run typecheck, npm test, npm run build 통과
- [ ] 3. 크롬 확인: 체력 물약 사고 출발 → 키 1 → 체력 오름 / 보스 hp 1 로 → 승리 → 캠프 스테이지 2/3, 레벨 3 / 내 hp 0 → 패배 → ♥ 하나, 같은 스테이지 / 한 번 더 → 판 끝 → 이어 하기 없음 / 수문장으로 돌진이 보스에 닿음 / ?perf=1, ?pattern=4 그대로
- [ ] 4. 커밋: feat: 투기장이 판 상태를 타고 캠프와 오감

### 과제 8: 기록

- [ ] README, HISTORY, conversations/2026-12-08.md, projects.xlsx 취미 탭 비고. 커밋: docs: 2a단계 기록. 사용자에게 main 합치기와 push 를 묻는다(push 하면 Actions 가 시험·빌드 후 Pages 배포)
