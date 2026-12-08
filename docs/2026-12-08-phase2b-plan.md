# 2b단계 나머지 스킬 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:executing-plans (사용자가 "직접 진행"을 고름) 로 과제 하나씩 진행한다. 단계는 체크박스(- [ ])로 표시한다.

목표: 캐릭터 3명이 Q 에 더해 W·E·R 과 지속 효과를 갖고, 마나를 쓰며, 레벨업 때 스킬 포인트로 W·E·R 을 배워 올린다. 보스전 화면에 W·E·R 버튼과 마나 막대가 생긴다.

구조: 스킬마다 종류(kind)를 정하고 specOf 가 레벨·주 능력치를 반영한 SkillSpec 을 만든다. World 는 캐릭터를 모르고 종류만 안다. 장판형 스킬(성좌, 유성우, 화살비)은 기존 Hazard 에 byPlayer 를 붙여 보스·졸개를 때리게 해서 장판 코드(예고·tick·한 번)를 그대로 쓴다.

기술: 1·2a 그대로. 의존성 없음.

설계: docs/2026-12-08-boss-raid-design.md (5.1, 5.2, 5.4 의 1·6·9번, 8.2 마나 물약, 9절)

## 먼저 확인할 것 (설계와 다르게 제안하는 것)

1. 끌어서 조준은 하지 않는다. 모든 스킬은 누르면 가장 가까운 적에게 자동으로 쓴다. 오른손 엄지 하나로 Q·W·E·R·아이템을 다 누르는 화면에서 끌기 조준은 실수가 많고 만드는 양도 크다. 필요해지면 그때 넣는다.
2. R 을 배우는 레벨 6·11·16 → 5·10·15. 첫 공개판은 3스테이지라 2스테이지를 깨면 5레벨이다. 6이면 R 을 한 번도 못 쓰고 판이 끝난다.
3. 바람 궁수 지속 효과 "움직이면서 쏴도 느려지지 않음"은 이제 뜻이 없다(쏠 때 느려지는 규칙이 없음). → "움직이는 동안 Q 대기 20% 빨라짐"으로 바꾼다. 움직이며 쏘는 궁수라는 컨셉은 그대로.
4. 강철 수문장 지속 효과 "넉백 면역"은 지금 밀치는 패턴이 없어 효과가 없다. 방어 +5 만 넣고, 끌어당김 면역은 심해 군주 소용돌이(2c)와 같이 넣는다.
5. 방패 막기의 "앞쪽 탄 막기"는 빼고 "받는 피해 감소"만. 자동 조준이라 앞쪽이 어디인지 사람이 정할 수 없다.
6. 스킬 포인트를 다 찍고 남는 2점 규칙은 넣지 않는다. 3스테이지 판에서는 20레벨에 닿지 않는다.
7. PC 키: W 가 위로 가기와 겹쳐서 이동은 방향키만, 스킬은 Q W E R (스페이스도 Q). PC 는 개발·시험용.
8. 마나: 지능 1당 12 / 초당 0.04 만으로는 수문장 마나 회복이 초당 0.4 라 W 를 2분에 한 번 쓴다. 모두에게 기본 마나 60, 기본 회복 초당 1.5 를 더한다.

## 전체 제약

- 2a 제약 그대로 (core 는 phaser·Math.random 안 씀, 수치는 src/data, 화면 글자 한국어, vitest maxWorkers 10, push 는 묻는다).
- 스킬 피해 = 기본 피해(스킬 레벨별) + 계수 × 주 능력치. 대기 = 기본 대기 ÷ (1 + 0.01 × 민첩). Q 는 마나 0, W·E·R 은 마나를 쓴다.
- W·E 최대 5레벨, R 최대 3레벨(5·10·15레벨에 하나씩 배울 수 있음). 1레벨은 Q 1 만.
- 기존 파일 줄 끝 유지: world.ts, mushroom.ts, input.ts, 설계 문서는 CRLF, 나머지는 LF. Windows 에서 파이썬으로 고칠 때 newline='' 로 연다.
- 작업 가지 feat/phase2b.

## 검토 초점 (시험으로 묶음)

1. 마나가 모자라거나 대기 중이거나 배우지 않은 스킬을 누름 → 아무 일 없음, 마나·대기 그대로. 과제 1 시험.
2. R 을 5레벨 전에 배우려 함 / 10레벨 전에 2레벨로 올리려 함 → 거절. 과제 1 시험.
3. 반격 자세 중 장판 tick 에 여러 번 맞음 → 피해 0, 반격은 한 번만. 과제 2 시험.
4. 철벽이 끝나기 전에 죽거나 보스가 이미 죽음 → 폭발 없음, 오류 없음. 과제 2 시험.
5. 성좌·화살비·유성우가 사람을 때리거나, 보스 패턴 장판이 보스를 때림 → byPlayer 장판은 적만, 보스 장판은 사람만. 과제 3 시험.

---

## 파일

```
src/core/types.ts        SkillSpec 종류 추가, PlayerSpec.w/e/r/passive, Player 에 mana·버프 칸, Hazard.byPlayer, Shape 'tri', PlayerInput.q·cast
src/core/geom.ts         contains 에 'tri'
src/core/stats.ts        specOf 가 W·E·R·지속 효과·기본 마나 반영
src/core/world.ts        마나 회복, castSkill, 버프(막기·반격·철벽·무적·가속·쌓기), byPlayer 장판 → 적, 뒤로 뛰기
src/core/run.ts          skills { q, w, e, r }, spendSkill(run, k) 에 R 레벨 조건, 마나 물약
src/data/characters.ts   W·E·R·지속 효과 수치
src/data/stats.ts        manaBase, manaRegenBase, rUnlock
src/data/items.ts        마나 물약
src/game/input.ts        W·E·R 버튼, 키, 아이템 줄 위치
src/game/ArenaScene.ts   마나 막대, W·E·R 대기·마나 부족 표시
src/game/CampScene.ts    Q·W·E·R 줄과 [+]
src/game/draw.ts         내 장판은 파란색, 버프 중 테두리
```

## 핵심 타입

```ts
// PlayerInput: attack 을 q 로 바꿈. cast 는 그 조각에 한 번 누른 스킬
export interface PlayerInput { id: number; mx: number; my: number; q: boolean; cast?: 'w' | 'e' | 'r'; item?: number }

export type SkillSpec =
  | { kind: 'shot'; dmg; cd; mana; range; speed; pierce }                       // Q 별똥·관통
  | { kind: 'dash'; dmg; cd; mana; dist; speed; stun }                          // Q 방패 돌진
  | { kind: 'guard'; cd; mana; time; mul }                                      // 방패 막기: time 동안 받는 피해 × mul
  | { kind: 'counter'; dmg; cd; mana; time; range }                             // 반격 자세: time 안에 처음 맞는 피해를 0 으로, 가장 가까운 적에 dmg
  | { kind: 'wall'; dmg; cd; mana; time; mul; blastR; blastPer }                // 철벽: time 동안 × mul, 끝날 때 반경 blastR 에 dmg + 막은 피해 × blastPer
  | { kind: 'zone'; dmg; cd; mana; shape: 'tri' | 'circle'; size; time; tick; range } // 성좌(tri)·화살비(circle): 대상 위치에 byPlayer 장판
  | { kind: 'meteors'; dmg; cd; mana; count; over; spread; r; range }           // 유성우: over 초 동안 count 개, 대상 주변 spread 안 무작위, 한 번씩
  | { kind: 'invuln'; cd; mana; time }                                          // 별의 장막
  | { kind: 'haste'; cd; mana; time; mul }                                      // 바람 걸음
  | { kind: 'backshot'; dmg; cd; mana; dist; speed; arrows; spread };           // 뒤로 뛰며 쏘기: 적 반대로 dist, 적에게 화살 arrows 발
// (모든 칸은 number, shape 만 문자열. dmg 는 이미 레벨·주 능력치 반영)
export type Passive = { kind: 'stack'; per: number; max: number; keep: number } | { kind: 'moveCd'; mul: number } | { kind: 'none' };
// PlayerSpec 에 더함: w?: SkillSpec; e?: SkillSpec; r?: SkillSpec (배우지 않으면 없음); passive: Passive
// Player 에 더함: mana; cds: { w: number; e: number; r: number } (다시 쓸 수 있는 시각);
//   guard?: { until; mul }; counter?: { until; dmg; range }; wall?: { until; mul; dmg; r; per; taken }; hasteUntil; hasteMul; stacks; stackUntil
//   (별의 장막은 기존 shieldUntil 을 씀)
// Hazard 에 더함: byPlayer?: boolean (true 면 보스·졸개만 때림, warn 에 난이도 배율 안 곱함)
// Shape 에 더함: { k: 'tri'; pts: { x: number; y: number }[] }
```

## 수치 (출발점)

```
stats.ts       manaBase 60, manaRegenBase 1.5, rUnlock [5, 10, 15]
guard  지속   방어 +5
       W 방패 막기   guard   mul [0.6,0.55,0.5,0.45,0.4]  time 3   cd 10  mana 30
       E 반격 자세   counter base [60,90,120,150,180] coef 1.2  time 1  range 400  cd 8  mana 25
       R 철벽       wall    base [200,350,500] coef 2.0  time 5  mul 0.2  blastR 300  blastPer 1.0  cd 60  mana 80
astro  지속   쌓기: W·E·R 을 쓸 때마다 스킬 피해 +10%, 최대 5, 마지막으로 쌓고 6초 지나면 0
       W 성좌       zone tri  size 130  base [20,30,40,50,60] coef 0.6  time 3  tick 0.5  range 650  cd 9  mana 40
       E 별의 장막   invuln  time [1.0,1.2,1.4,1.6,1.8]  cd 12  mana 30
       R 유성우     meteors count 10  over 2.5  spread 220  r 90  base [80,120,160] coef 2.0  range 650  cd 60  mana 100
archer 지속   움직이는 동안 Q 대기 × 0.8
       W 바람 걸음   haste   mul [1.3,1.35,1.4,1.45,1.5]  time 4  cd 12  mana 25
       E 뒤로 뛰며 쏘기 backshot dist 200 speed 1000 arrows 3 spread 0.25  base [30,45,60,75,90] coef 1.0  cd 7  mana 30
       R 폭풍 화살비 zone circle size 200  base [25,35,45] coef 0.5  time 3  tick 0.25  range 700  cd 50  mana 90
items.ts       mana 마나 물약 50 (마나 50% 즉시), ItemId 에 'mana'
```

---

### Task 1: 마나와 스킬 쓰기 뼈대

Files: types.ts, stats.ts, world.ts, run.ts, data/stats.ts, data/characters.ts (W·E·R·지속 효과 수치 전부), world.test.ts, mushroom.test.ts, stats.test.ts, run.test.ts, game/input.ts·perf.ts (attack → q 이름만)

규칙
- maxMana = manaBase + 지능 × 12, 회복 = manaRegenBase + 지능 × 0.04. 보스전 시작 때 가득.
- castSkill(w, p, k): 그 스킬이 있고, t ≥ cds[k], mana ≥ 비용이면 효과를 내고 마나를 빼고 cds[k] = t + cd. 대상이 필요한 스킬(counter 빼고 공격형)이 대상을 못 찾으면 쓰지 않음(마나·대기 그대로). 이 과제에서는 guard·invuln·haste 세 종류만 효과를 넣는다(나머지는 과제 2~4).
- spendSkill(run, k): w·e 는 5까지, r 은 레벨 ≥ rUnlock[현재 r 레벨] 일 때만.
- specOf(c, s, levels: { q; w; e; r }) — 셋째 인자가 숫자에서 객체로 바뀜. 레벨 0 인 스킬은 spec 에 없음.

- [ ] 1. 실패하는 시험

```ts
// run.test.ts
test('R 은 5·10·15레벨에', () => {
  const r = newRun('guard', 'hard', 1); r.skillPts = 10;
  r.level = 4; expect(spendSkill(r, 'r')).toBe(false);
  r.level = 5; expect(spendSkill(r, 'r')).toBe(true); expect(spendSkill(r, 'r')).toBe(false);
  r.level = 10; expect(spendSkill(r, 'r')).toBe(true);
  expect(r.skills).toEqual({ q: 1, w: 0, e: 0, r: 2 });
});
// stats.test.ts
test('배우지 않은 스킬은 없음, 마나에 기본값', () => {
  const p = specOf(CHARS.guard, statsOf(CHARS.guard, 1, zero), { q: 1, w: 0, e: 1, r: 0 });
  expect(p.w).toBeUndefined(); expect(p.e?.kind).toBe('counter');
  expect(p.maxMana).toBe(60 + 10 * 12); expect(p.armor).toBeCloseTo(12 * 0.15 + 5);
});
// world.test.ts
const withW = (w: SkillSpec) => ({ ...DEFAULT_SPEC, maxMana: 100, manaRegen: 0, w });
const guardW = { kind: 'guard', cd: 10, mana: 30, time: 3, mul: 0.5 } as const;
test('W: 마나·대기를 쓰고, 모자라면 아무 일 없음', () => {
  const w = createWorld(1, 1, dummy(), { specs: [withW(guardW)] });
  const p = w.players[0];
  run(w, DT, { cast: 'w' });
  expect([p.mana, p.guard?.mul]).toEqual([70, 0.5]);
  run(w, DT, { cast: 'w' });                       // 대기 중
  expect(p.mana).toBe(70);
  p.mana = 10; p.cds.w = 0; p.guard = undefined;
  run(w, DT, { cast: 'w' });                       // 마나 모자람
  expect([p.mana, p.guard]).toEqual([10, undefined]);
});
test('방패 막기: 받는 피해 × mul', () => { /* guard 후 장판 100 → hp 500 - 50 */ });
test('별의 장막·바람 걸음', () => { /* invuln 후 장판 피해 0, haste 1초 이동 거리 = speed × mul */ });
test('마나 회복은 최대까지', () => { /* manaRegen 10, mana 95 → 1초 뒤 100 */ });
```

- [ ] 2. 실패 확인 → 3. 구현 (PlayerInput.attack → q 이름 바꾸고 기존 시험·perf·input 따라 고침) → 4. npm test, typecheck 통과
- [ ] 5. 커밋: feat: 마나와 W·E·R 쓰기 뼈대

### Task 2: 강철 수문장 W·E·R

Files: world.ts, world.test.ts

규칙
- 반격 자세: counter 가 있으면 damage() 가 처음 받는 피해를 0 으로 하고 counter 를 지우며, range 안 가장 가까운 보스·졸개에 dmg (보스 무적이면 0). 없으면 반격 없이 counter 만 지움.
- 철벽: wall 동안 damage() 가 dmg × mul 로 받고 막은 몫(dmg × (1 - mul))을 taken 에 더함. until 이 지나면 반경 r 안 보스·졸개 모두에 wall.dmg + taken × per, 그리고 wall 지움. 그 전에 죽으면 wall 지움(폭발 없음).
- 막기·철벽이 겹치면 배율을 곱한다.

- [ ] 1. 실패하는 시험

```ts
test('반격: 장판 tick 여러 번이어도 첫 피해만 0, 반격 한 번', () => {
  const w = createWorld(1, 1, dummy(1000), { specs: [withE({ kind: 'counter', dmg: 80, cd: 8, mana: 0, time: 1, range: 2000 })] });
  const p = w.players[0];
  run(w, DT, { cast: 'e' });
  addHazard(w, { k: 'circle', x: p.x, y: p.y, r: 50 }, { warn: 0, active: 1, dmg: 10, tick: 0.25 });
  run(w, 0.6);
  expect(w.bosses[0].hp).toBe(920);
  expect(p.hp).toBe(500 - 10 * 2);                 // 첫 tick 은 0, 뒤 두 번은 그대로
});
test('철벽: 5초 뒤 막은 피해만큼 더해 폭발', () => {
  const wall = { kind: 'wall', dmg: 100, cd: 60, mana: 0, time: 5, mul: 0.2, blastR: 2000, blastPer: 1 } as const;
  const w = createWorld(1, 1, dummy(10000), { specs: [withR(wall)] });
  const p = w.players[0];
  run(w, DT, { cast: 'r' });
  addHazard(w, { k: 'circle', x: p.x, y: p.y, r: 50 }, { warn: 0, active: 0.1, dmg: 200 });
  run(w, 5.1);
  expect(p.hp).toBeCloseTo(500 - 40);
  expect(w.bosses[0].hp).toBeCloseTo(10000 - 100 - 160);
});
test('철벽 중 죽으면 폭발 없음', () => { /* wall 후 hp = 1, 큰 장판 → 죽음, 5초 뒤 보스 체력 그대로 */ });
```

(withE, withR 은 Task 1 의 withW 와 같은 모양으로 시험 파일에 둔다.)

- [ ] 2~4. 실패 확인 → 구현 → npm test
- [ ] 5. 커밋: feat: 강철 수문장 W·E·R

### Task 3: 내 장판 (성좌·화살비·유성우)과 별빛 점성술사 지속

Files: types.ts, geom.ts, world.ts, draw.ts, geom.test.ts, world.test.ts

규칙
- addHazard 에 byPlayer 옵션. byPlayer 장판은 warn 에 mods.warn 을 곱하지 않고, 사람 판정에서 빠지고, 보스·졸개 중심이 안에 있으면 같은 규칙(tick / 한 번)으로 dmg. 보스 장판은 보스·졸개를 때리지 않는다(지금과 같음).
- zone: 사거리 안 가장 가까운 적 위치에. tri 는 그 점을 중심으로 반지름 size 인 정삼각형(꼭짓점 하나가 위쪽), circle 은 반지름 size. warn 0, active time, tick.
- meteors: 대상 주변 spread 안 무작위 점(w.rng)에 반지름 r 원을 count 개, i 번째 warn = over × i / count (한 번만 맞음, active 0.2).
- 쌓기(점성술사): W·E·R 을 쓸 때마다 stacks + 1 (최대 max), stackUntil = t + keep. 모든 스킬 피해(Q 포함, 쓰는 순간 계산) × (1 + per × stacks). stackUntil 이 지나면 stacks 0.
- draw.ts: byPlayer 장판은 파란색.

- [ ] 1. 실패하는 시험

```ts
// geom.test.ts
test('삼각형 안·밖', () => {
  const s: Shape = { k: 'tri', pts: [{ x: 0, y: -100 }, { x: 87, y: 50 }, { x: -87, y: 50 }] };
  expect(contains(s, 0, 0)).toBe(true); expect(contains(s, 0, 80)).toBe(false);
});
// world.test.ts
test('내 장판은 보스만 때리고 나는 안 맞음, 보스 장판은 보스를 안 때림', () => {
  const w = createWorld(1, 1, dummy(1000)), p = w.players[0], b = w.bosses[0];
  addHazard(w, { k: 'circle', x: b.x, y: b.y, r: 2000 }, { warn: 0, active: 1, dmg: 50, byPlayer: true });
  addHazard(w, { k: 'circle', x: b.x, y: b.y, r: 2000 }, { warn: 0, active: 1, dmg: 70 });
  run(w, 0.1);
  expect(b.hp).toBe(950); expect(p.hp).toBe(430);
});
test('성좌: 대상 둘레 삼각형, 0.5초마다', () => { /* zone tri 를 쓰고 1.1초 → 보스 체력 -dmg × 3 (0, 0.5, 1.0) */ });
test('유성우: 다 떨어지면 count 개 중 맞은 만큼', () => { /* spread 0 이면 count × dmg */ });
test('쌓기: W 두 번 뒤 Q 피해 1.2배, keep 지나면 1배', () => { /* passive stack per 0.1, W 는 mana 0·cd 0 인 haste. W 두 번 → Q 한 발 맞힘 → 보스 잃은 체력 = q.dmg × 1.2. 7초 기다린 뒤 Q 한 발 → q.dmg × 1 */ });
test('easy 여도 내 장판 예고는 그대로', () => { /* mods.warn 1.5 에서 byPlayer warn 0.5 → warnUntil = t + 0.5 */ });
```

- [ ] 2~4. 실패 확인 → 구현 → npm test
- [ ] 5. 커밋: feat: 내 장판(성좌·화살비·유성우)과 쌓기

### Task 4: 바람 궁수 E 와 지속

Files: world.ts, world.test.ts

규칙
- backshot: 가장 가까운 적의 반대쪽으로 dist 만큼 이동. p.dash 를 그대로 쓰되 noHit: true 칸을 더해, 닿아도 멈추지 않고 맞히지 않는다. 쓰는 순간 그 적에게 화살 arrows 발을 spread 각도로 퍼뜨려 쏨(관통 아님, 사거리 Q 와 같음).
- moveCd: 그 조각에 이동 입력이 있으면 Q 대기 × mul.

- [ ] 1. 실패하는 시험

```ts
test('뒤로 뛰며 쏘기: 적 반대로 200, 화살 3발', () => { /* 보스 위쪽, 쓰고 0.3초 → p.y 가 200 늘고 shots 3 */ });
test('움직이며 쏘면 Q 대기 0.8배', () => { /* passive moveCd, mx 1 로 Q → nextShotAt - t = cd × 0.8 */ });
```

- [ ] 2~4. 실패 확인 → 구현 → npm test
- [ ] 5. 커밋: feat: 바람 궁수 뒤로 뛰며 쏘기·움직이며 쏘기

### Task 5: 판·캠프·마나 물약

Files: types.ts, run.ts, data/items.ts, world.ts, CampScene.ts, run.test.ts, world.test.ts

- RunState.skills = { q, w, e, r }. parseSave 는 skills.w·e·r 이 숫자인지도 본다. 옛 저장(skills 에 q 만)은 읽을 때 w·e·r 을 0 으로 채운다(2a 판을 이어 할 수 있게).
- 마나 물약: 상점 50, 보스전에서 maxMana × 0.5.
- 캠프: Q·W·E·R 네 줄. 줄마다 이름, 레벨, 핵심 수치 한 줄, [+]. R 은 배울 수 없으면 "5레벨부터" 같은 안내.

- [ ] 1. 실패하는 시험: 옛 저장 읽기, 마나 물약 50% 회복
- [ ] 2~4. 실패 확인 → 구현 → npm test
- [ ] 5. 크롬: 캠프에서 W 배우기, R 안내 확인
- [ ] 6. 커밋: feat: 스킬 분배·마나 물약

### Task 6: 보스전 화면

Files: input.ts, ArenaScene.ts, draw.ts

- 버튼(게임 좌표): Q (1140, 590) r 70 그대로, W (985, 640) r 44, E (1015, 520) r 44, R (1115, 455) r 44. 아이템 줄은 y 450 → 375 로 올림(x 1020 + 75 × i). 버튼 진하기 설정을 W·E·R 에도.
- 누르면 다음 read() 한 번만 cast. 키 Q(누르는 동안)·W·E·R, 스페이스 = Q, 이동은 방향키만.
- 배우지 않은 스킬은 아주 흐리게, 마나가 모자라면 파랗게 덮음, 대기는 Q 처럼 어둡게 덮음.
- HUD: 체력 막대 밑에 마나 막대(파랑). 내 장판 파란색, 막기·철벽·장막 중 내 테두리 금색.
- [ ] 1. 고친다 → 2. typecheck, test, build
- [ ] 3. 크롬: 세 캐릭터로 W·E·R 을 하나씩 써 보고(콘솔로 레벨·마나 채움) 그림·대기·마나 확인
- [ ] 4. 커밋: feat: 보스전 W·E·R 버튼과 마나 막대

### Task 7: 기록

- [ ] README, HISTORY, conversations, projects.xlsx 비고, 설계 5.2·5.4·9절에 1 ~ 8 번 결정 반영. 커밋. 사용자에게 합치기·push 를 묻는다.
