# 6b 보스 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

Goal: 보스마다 성격이 드러나게 즉사 패턴 둘(매장·해일)과 꼬마 버섯 자리(포자 비)를 새로 짜고, 패턴 쿨타임·3구간 즉사·겹침으로 리듬과 난이도를 올리고, 장판 예고와 맞는 순간을 코드 그림으로 보이게 한다.

Architecture: 규칙은 src/core (Phaser 없음, vitest). 쿨타임·3구간 즉사·겹침은 공통 thinkWith(src/core/boss.ts) 한곳에서. 새 패턴은 지금 부품(장판, 탄 줄, 숨기)을 다시 쓰고, 부족한 것은 장판 필드 둘(stalk, carry)과 연출 이름(fx)만 더한다. 그림은 src/game/fx.ts 새 파일에서 Graphics 도형 + 지금 먼지 입자로.

Tech Stack: Phaser 4.2.1, TypeScript, Vite, vitest.

Spec: docs/2026-12-11-phase6b-design.md

## Global Constraints

- 그림 파일을 새로 만들지 않는다. 연출은 Phaser Graphics 와 지금 있는 'dust' 입자 텍스처(색만 바꿈)로.
- 탄막 패턴(포자 폭발, 풍뎅이 떼, 회오리)의 규칙은 바꾸지 않는다. 풍뎅이는 공통 탄 줄 함수로 옮기기만 하고 결과(시험)는 같다.
- 프레임 계산 중앙값 5ms 이하 (지금 2.7ms, src/game/perf.ts).
- 피해 등급은 src/data/hit.ts 의 HIT 만 쓴다.
- 쉬움(easy)은 즉사 패턴 없음(finale false) 그대로.
- 파일은 LF. md 문서에 인라인 코드·링크 서식 금지. 커밋 메시지에 JIRA 번호 금지.
- 숫자 출발값 (설계 4·5절)
  - 쿨: 버섯왕 1:6 2:5 3:8 4:10 5:10 6:8 8:40 / 모래 여왕 1:7 2:5 3:10 4:8 5:15 6:20 7:10 8:40 / 심해 군주 1:8 2:10 3:12 4:15 5:7 6:40 7:20 8:40. 분열(버섯 7)은 쿨 없음(지금처럼 한 번).
  - 쉬는 시간 gap: 버섯왕 0.8, 모래 여왕 0.7, 심해 군주 0.6.
  - 겹침: 보통은 3구간부터, 전문가는 2구간부터.

## Review Focus

1. 분열 뒤 두 버섯왕이 쿨 기록(readyAt)을 같은 객체로 나눠 쓰면 한쪽이 쓴 패턴이 다른 쪽에도 쿨이 걸림 → 둘은 따로여야 한다. Task 1 시험.
2. 매장 도중 사람이 모두 쓰러지거나 한 명만 남으면 솟음이 엉뚱한 곳(0,0)으로 가거나 멈춤 → 산 사람이 없으면 그 자리에서 멈추고 보스는 마지막 솟음 자리로 나온다. Task 3 시험.
3. 해일 두 벽의 틈이 투기장 밖에만 생겨 피할 곳이 없음 → 틈은 항상 투기장 안(가운데에서 ARENA_R - 100 안)에 생긴다. Task 4 시험.
4. 멀티 손님 폰에서 연출 이름(fx)·쫓는 속도(stalk)·탄 fx 가 빠짐 → 방장 snap 에 실려 간다. Task 5 시험.
5. 3구간에 들어갔을 때 즉사 패턴을 이미 못 쓰는 상황(안전 원이 남음, 쉬움)이면 막혀서 아무 패턴도 안 나옴 → 쓸 수 없으면 평소처럼 고른다. Task 1 시험.

---

### Task 1: 쿨타임, 3구간 즉사, 겹침 구간, 쉬는 시간

Files:
- Modify: src/core/types.ts (Boss, Mods)
- Modify: src/core/boss.ts (thinkWith)
- Modify: src/core/mushroom.ts, src/core/queen.ts, src/core/deep.ts (thinkWith 호출, 분열 twin 복사)
- Modify: src/data/mushroom.ts, src/data/queen.ts, src/data/deep.ts (cd, gap)
- Modify: src/data/difficulty.ts, src/core/run.ts (overlap)
- Create: src/core/boss.test.ts
- Modify: src/core/queen.test.ts, src/core/mushroom.test.ts, src/core/deep.test.ts (겹침·순서 시험이 바뀐 규칙에 맞게)

Interfaces:
- Produces:
  - Boss 에 readyAt?: Record<number, number> (패턴 → 다시 쓸 수 있는 시각), finaleDone?: boolean.
  - Mods.overlap?: 2 | 3 (이 구간부터 겹침, 없으면 겹치지 않음). difficulty: hard overlap 3, expert overlap 2, easy 없음.
  - thinkWith(w, b, available, run, gap, o: { phase2: number; phase3: number; solo: number[]; cd: Record<number, number>; finale: number }) — overlap 인자를 o 로 바꿈. finale 은 셋 다 8.
  - 데이터: MUSHROOM.cd, QUEEN.cd, DEEP.cd (Record<number, number>, 위 Global Constraints 값).

- [ ] Step 1: src/core/boss.test.ts 에 실패하는 시험

```ts
test('쿨이 안 끝난 패턴은 고르지 않는다', ...)
  // 버섯왕 1구간, b.readyAt = {1: 99, 2: 99, 3: 99}, lastPattern 0, w.rng 아무거나 → 고른 패턴(pattern 이벤트) === 4
test('모두 쿨이면 쿨이 가장 먼저 끝나는 것', ...)
  // readyAt = {1: 50, 2: 30, 3: 40, 4: 60}, w.t 10 → 2
test('쓴 패턴은 w.t + cd 까지 쿨', ...)
  // 고른 n 에 대해 b.readyAt[n] === w.t + M.cd[n]
test('3구간에 들어가면 다음 패턴은 즉사(8), 한 번만', ...)
  // hard, hp 0.2, finaleDone 없음 → 8, finaleDone true. 다음 think 에서 8 은 쿨 40
test('즉사를 못 쓰면(쉬움, 안전 원 남음) 평소처럼 고른다', ...)
  // easy hp 0.2 → 8 아님, 패턴 이벤트는 나옴
test('보통 3구간은 패턴 둘, 2구간은 하나 / 전문가 2구간 둘', ...)
  // pattern 이벤트 개수 (모래 여왕, finaleDone true 로 즉사 우선 끄고)
test('분열한 두 버섯왕의 쿨은 따로', ...)
  // runPattern 7 뒤 twin.readyAt !== b.readyAt (객체가 다름), b 가 쓴 패턴이 twin.readyAt 에 없음
```

- [ ] Step 2: npx vitest run src/core/boss.test.ts → FAIL (readyAt·cd 없음)
- [ ] Step 3: 구현
  - thinkWith: avail 에서 w.t >= (b.readyAt?.[n] ?? 0) 인 것만. 비면 avail 중 readyAt 이 가장 작은 것. 3구간(b.hp/b.maxHp <= o.phase3) 이고 !b.finaleDone 이고 avail 에 o.finale 이 있으면 그것을 고르고 finaleDone = true. 고른 패턴은 readyAt[n] = w.t + (o.cd[n] ?? 0).
  - 겹침: w.mods.overlap 이 3 이면 3구간, 2 면 2구간(b.hp/b.maxHp <= o.phase2)부터. 겹쳐 고르는 패턴에도 쿨을 적용하고 기록.
  - 분열 twin: readyAt: { ...b.readyAt }.
  - mushroom 의 availablePatterns 안 max 계산을 phaseMax 로 바꾸지 않는다 (건드리지 않음).
- [ ] Step 4: npx vitest run → 새 시험 PASS. 깨진 기존 시험 고치기:
  - queen.test 'hard 3구간·expert 1구간은 패턴 하나' → 'hard 2구간·expert 1구간은 하나' 로, 'expert 3구간 둘' 은 그대로 둘.
  - '같은 시드면 같은 순서' 시험들은 기대 순서를 다시 적지 말고 두 번 돌려 같음만 보는지 확인(이미 그렇다면 그대로).
  - 쉬는 시간이 바뀌어 시각을 적어 둔 시험이 깨지면 M.gap 을 읽게 고친다.
- [ ] Step 5: npx tsc --noEmit, npx vitest run 모두 PASS
- [ ] Step 6: 커밋 "6b-1: 패턴 쿨타임, 3구간 즉사 먼저, 겹침 구간(보통 3·전문가 2), 쉬는 시간 줄임"

### Task 2: 버섯왕 포자 비 (꼬마 버섯 없앰), 연출 이름 필드

Files:
- Modify: src/core/types.ts (Hazard.fx, Hazard.warnFrom)
- Modify: src/core/world.ts (addHazard 가 warnFrom = w.t, o.fx 받기)
- Modify: src/data/mushroom.ts (p3), src/core/mushroom.ts (case 3)
- Modify: src/core/mushroom.test.ts (패턴 3 시험 바꿈)
- Modify: src/game/ArenaScene.ts:68 ('minion' 불러오기 뺌), src/game/draw.ts:72 (꼬마 버섯 그림 분기 뺌)
- Move: src/public/art/minion.json, minion_attack.webp, minion_idle.webp, minion_walk.webp → archive/art_webp/

Interfaces:
- Produces:
  - Hazard.fx?: Fx, export type Fx = 'root' | 'drop' | 'puddle' | 'pillar' | 'rise' | 'tentacle' | 'bolt'
  - Hazard.warnFrom: number (예고 시작 시각, 예고 채움 그리기에 씀)
  - addHazard 의 o 에 fx?: Fx
  - MUSHROOM.p3 = { count: 6, within: 250, r: 60, warn: 1.1, delay: 0.1, active: 0.2, dmg: HIT.normal, puddleR: 50, puddle: 3, tick: 0.5, puddleDmg: HIT.small, busy: 1.6 }

- [ ] Step 1: mushroom.test 의 '패턴 3 졸개' 시험을 지우고 실패하는 시험

```ts
test('패턴 3 포자 비: 덩어리 6개가 사람 둘레 within 안, 하나씩 늦게, 떨어진 자리에 독 장판', ...)
  // runPattern(w, b, 3) 뒤 fx 'drop' 장판 6개, 각 중심과 사람 거리 <= within(투기장 안으로 당긴 것 포함),
  // warnUntil 이 delay 씩 늘어남, fx 'puddle' 장판 6개가 같은 중심·r puddleR·tick·active puddle
  // w.adds.length === 0
test('패턴 3: 덩어리에 맞으면 보통, 독 장판 위에 서 있으면 작음씩', ...)
```

- [ ] Step 2: FAIL 확인
- [ ] Step 3: 구현. 덩어리 자리는 모래 기둥(queen case 2)과 같은 방식(사람 순서대로, sqrt 무작위 거리, clampToArena). 독 장판은 덩어리와 같은 warn(+delay)로 만들어 덩어리가 떨어지는 순간 시작.
- [ ] Step 4: 꼬마 버섯 정리: ArenaScene loadArt 에서 'minion' 빼기, draw.ts 졸개 분기에서 'minion' 퍼펫과 C.add 원 그리기 빼기(이제 adds 는 감옥·가짜뿐). 그림 4개를 archive/art_webp/ 로 git mv.
- [ ] Step 5: grep -rn minion src → src 안에 없음. npx tsc --noEmit, npx vitest run PASS
- [ ] Step 6: 커밋 "6b-2: 버섯왕 꼬마 버섯 → 포자 비(그림자 예고, 독 장판), 연출 이름 필드"

### Task 3: 모래 여왕 매장 (쫓아오는 세 번 솟음)

Files:
- Modify: src/core/types.ts (Hazard.stalk, Hazard.carry)
- Modify: src/core/world.ts (stalk 이동, carry 보스 옮기기)
- Modify: src/data/queen.ts (p8), src/core/queen.ts (case 8)
- Modify: src/core/queen.test.ts (8 매장 시험 바꿈)

Interfaces:
- Produces:
  - Hazard.stalk?: number — 예고 동안만 가장 가까운 산 사람 쪽으로 초당 이만큼 (원만). 터지면 멈춤. 산 사람이 없으면 그대로.
  - Hazard.carry?: number — 보스 id. 이 장판이 터지는 순간 그 보스를 장판 가운데로 옮기고 carry 를 지움.
  - QUEEN.p8 = { count: 3, every: 1.0, warn: 1.0, r: 110, lastR: 200, stalk: 200, active: 0.3, dmg: HIT.half, busy: 4.0 } (마지막 dmg 는 HIT.lethal)

- [ ] Step 1: queen.test '8 매장: expert 에서도 사람마다 닿는 안전 원' 을 지우고 실패하는 시험

```ts
test('8 매장: 숨고, 솟음 3개가 every 간격, 마지막만 lastR 즉사, fx rise', ...)
test('8 매장: 가만히 서 있으면 죽는다', ...)       // run 4초, alive false
test('8 매장: 계속 한쪽으로 달리면 산다', ...)      // 투기장 가장자리를 돌며 이동 입력, alive true
test('8 매장: 끝나면 보스는 마지막 솟음 자리에서 보인다', ...)
test('8 매장: 산 사람이 없으면 솟음은 멈추고 보스는 마지막 자리로', ...)  // Review Focus 2
```

- [ ] Step 2: FAIL 확인
- [ ] Step 3: 구현
  - world step 의 회오리 반복에 stalk 를 붙인다: h.stalk 이고 w.t < h.warnUntil 이면 chase 와 같은 이동.
  - 보스 반복 앞에서: carry 장판이 w.t >= warnUntil 이면 그 보스 x,y = 장판 가운데, clampToArena, carry 지움.
  - case 8: 숨기(hiddenUntil = 마지막 솟음 warnUntil), b.charge 지움, 솟음 i 는 산 사람 i % n 의 자리에서 시작, warn = p8.warn + every × i, 마지막에만 carry = b.id.
  - 예고 배율(w.mods.warn)은 addHazard 가 곱하므로 hiddenUntil 도 같은 배율로.
- [ ] Step 4: npx vitest run PASS (queen 전체, 매장 3구간 순서 시험 포함)
- [ ] Step 5: 커밋 "6b-3: 모래 여왕 매장 — 땅속에서 쫓아와 세 번 솟음, 마지막 즉사"

### Task 4: 심해 군주 해일 (틈 있는 물 벽 두 번), 공통 탄 줄

Files:
- Modify: src/core/boss.ts (bulletLine 새로, queen 의 beetles 를 옮김)
- Modify: src/core/queen.ts (beetles → bulletLine)
- Modify: src/core/types.ts (Bullet.fx)
- Modify: src/data/deep.ts (p6), src/core/deep.ts (case 6, availableDeep 의 6 조건)
- Modify: src/core/deep.test.ts (6 해일, 8 대소용돌이 시험 바꿈)

Interfaces:
- Produces:
  - bulletLine(w, angle, from, o: { count: number; spacing: number; r: number; speed: number; gapCount: number; gaps: number; lead: number; dmg: number; fx?: 'water' }): void — 한쪽 밖 lead × 예고 배율 거리에서 반대쪽으로. gaps 개의 틈(각 gapCount 칸), 틈끼리 겹치지 않고 틈 가운데는 투기장 가운데에서 ARENA_R - 100 안.
  - Bullet.fx?: 'water'
  - DEEP.p6 = { count: 17, spacing: 75, r: 45, speed: 330, gapCount: 2, gaps: 2, second: 0.9, lead: 1.0, dmg: HIT.lethal, busy: 3.0 }

- [ ] Step 1: 실패하는 시험 (deep.test)

```ts
test('6 해일: 벽 두 줄(직각), 줄마다 틈 2개, 탄 하나가 즉사, fx water', ...)
test('6 해일: 틈 가운데는 투기장 안(ARENA_R - 100)', ...)   // 시드 20개로
test('6 해일: 첫 벽의 틈에 서 있으면 첫 벽에 안 맞는다', ...)  // 틈 자리로 사람을 옮기고 벽이 지나갈 때까지 돌림
test('8 대소용돌이: 소용돌이 + 뱀장어 + 해일 벽', ...)
```

- [ ] Step 2: FAIL 확인
- [ ] Step 3: 구현. beetles 를 bulletLine 으로 옮길 때 풍뎅이 시험('4 풍뎅이 떼' 두 개)이 그대로 PASS 해야 한다 (gaps 1). 틈 고르기: 가운데 칸 범위 안에서 무작위, 앞 틈과 gapCount+1 칸 이상 떨어질 때까지 다시. availableDeep: 6 은 이제 안전 원이 아니므로 safeUp 조건은 7·8 만, 6 은 벽 탄이 남아 있으면(w.bullets 에 fx water) 제외.
- [ ] Step 4: npx vitest run PASS (queen 풍뎅이 포함)
- [ ] Step 5: 커밋 "6b-4: 심해 군주 해일 — 틈 있는 물 벽 두 번, 탄 줄 함수 공통으로"

### Task 5: 연출 (예고 채움, 맞는 순간 그림, 흔들림)

Files:
- Create: src/game/fx.ts
- Modify: src/game/draw.ts (hazard 그리기, 물 벽 탄, 터짐 감지·입자·흔들림)
- Modify: src/core/mushroom.ts (2 root), src/core/queen.ts (2 pillar, 3 rise), src/core/deep.ts (1 tentacle, 5 bolt) — 연출 이름 붙이기
- Modify: src/core/sync.test.ts

Interfaces:
- Consumes: Hazard.fx, Hazard.warnFrom (Task 2), Hazard.stalk (Task 3), Bullet.fx (Task 4), HIT.
- Produces:
  - fx.ts: export const THEME: Record<'mushroom' | 'queen' | 'deep', number> = { mushroom: 0xa060d0, queen: 0xe09040, deep: 0x30b0c0 }; LETHAL = 0xff2020
  - export function drawFx(g: Phaser.GameObjects.Graphics, w: World, h: Hazard): void — 터진 뒤 0.4초(그리고 drop 은 예고 동안) 모양
  - export function drawWall(g, b: Bullet): void — 물 벽 조각

- [ ] Step 1: sync.test 에 실패하는 시험

```ts
test('보스 장판의 fx·stalk·carry 와 탄의 fx 가 손님에게 간다', ...)
  // 방장 world 에 fx 'rise' stalk 200 carry 1 장판, fx 'water' 탄 → hostSnap → JSON → applyHostSnap 뒤 손님 world 에 같은 값
```

- [ ] Step 2: FAIL 이면 sync 에서 빠지는 필드를 고친다 (지금 data()/bullets 는 모든 필드를 넘기므로 PASS 가 날 수 있다. 그러면 RED 없이 지킴 시험으로 두고 기록).
- [ ] Step 3: 연출 이름 붙이기: 뿌리 찌르기 root, 모래 기둥 pillar, 땅속 잠행·매장 rise, 촉수 tentacle, 전기 뱀장어 bolt, 포자 비 drop/puddle (Task 2 에서 붙음).
- [ ] Step 4: draw.ts hazard() 바꾸기
  - 예고: 테두리 + 진행도 p = (w.t - warnFrom) / (warnUntil - warnFrom) 만큼 채움 (원은 반지름 × p, 사각형은 길이 × p). 바닥 채움은 옅게(0.12).
  - 색: 보스 장판은 THEME[this.boss], dmg >= HIT.lethal 이면 LETHAL 에 0.15초 주기 깜빡임. 느림·끌림·먹물·내 장판 색은 지금 그대로.
  - safe(숲의 분노): 바깥 채움을 LETHAL 깜빡임, 안전 원은 빛나는 버섯 갓(밝은 원 + 갓 윤곽).
  - 계속 장판(tick 있음, 터진 뒤): 천천히 도는 점선 호 3개.
  - fx 가 있으면 drawFx 를 위 층(top)에.
- [ ] Step 5: fx.ts 그리기 (모양은 만드는 사람 몫, 설계 7절 표대로): root 뾰족 뿌리 4개, drop 커지는 그림자 + 떨어지는 덩어리, puddle 일렁이는 보라 얼룩, pillar 솟는 모래 기둥, rise 들끓는 모래 점 → 사방 파편, tentacle 굵은 촉수 + 빨판 점, bolt 깜빡이는 지그재그 선, 물 벽 파란 조각 + 흰 거품.
- [ ] Step 6: 터짐 감지: Drawer 가 터진 장판 id 를 기억해 한 번만 먼지 입자(fx 색으로 setTint) 터뜨림. dmg >= HIT.half 이고 내 자리에서 300 + r 안이면 cameras.main.shake(180, 0.008).
- [ ] Step 7: npx tsc --noEmit, npx vitest run, npx vite build PASS
- [ ] Step 8: Chrome 확인 (개발 서버): 보스 셋마다 runPattern 으로 패턴을 하나씩 불러 예고 중·터진 직후 사진. 예고가 읽히는지(어디가 위험한지) 스스로 판정해 기록. perf 중앙값 5ms 이하.
- [ ] Step 9: 커밋 "6b-5: 연출 — 예고 채움·보스 색·즉사 빨강, 뿌리·기둥·솟음·촉수·번개·물 벽, 큰 패턴 흔들림"

### Task 6: 기록, 글꼴, 배포

Files:
- Modify: README.md (현재 상태 6b, 폴더 구조 fx.ts·boss.test.ts·archive/art_webp), HISTORY.md (6b 항목), conversations/2026-12-11.md (새로)
- Modify: src/public/fonts/gowun-batang-700.woff (새 글자가 있을 때만)

- [ ] Step 1: PYTHONUTF8=1 C:/Users/USER/anaconda3/envs/triposr/python.exe src/tools/font_subset.py → "원본에 없는 글자: 없음"
- [ ] Step 2: README·HISTORY·대화 요약 쓰기 (인라인 코드·링크 서식 없이)
- [ ] Step 3: npx vitest run, npx tsc --noEmit, npx vite build PASS
- [ ] Step 4: 스스로 다시 읽기(에이전트 없음): 설계 4~7절을 하나씩 코드와 맞춰 봄, Review Focus 다섯 줄 시험 확인
- [ ] Step 5: 커밋 "6b-6: 기록" 후 main 에 push (이 프로젝트는 묻지 않고 push 허락), Actions 배포 성공·사이트 200 확인
