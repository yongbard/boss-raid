# 8b 공략 패턴과 그로기 계획

> 실행: superpowers:executing-plans (한 세션에서 직접, 마지막에 검토). 단계는 체크 상자.

목표: 설계 docs/2026-12-11-phase8-design.md 3절(공략 패턴), 4절(그로기), 5절(맞지 않고 깸 → 추가 장비).

구조: 그로기·공략 진행은 보스 값(Boss)에 두어 지금 보스 동기화로 손님에게 간다. 판정(게이지, 공략 끝, 그로기 시작)은 방장 폰만(w.follower 아님). 공략 패턴이 만든 장판·탄은 thinkWith 가 패턴을 돌린 직후 새로 생긴 것에 mech 표시를 붙여 구분한다(패턴 코드마다 붙이지 않음). 완벽(무피격)은 폰마다 자기 사람만 센다. 회전 촉수는 시각으로 각도를 계산해 폰마다 같다.

기술: Phaser 4.2.1, TypeScript, vitest. 가지 boss-8b, 끝나면 main 에 합치고 push.

## 지켜야 할 것

- 공략 번호: 버섯왕 [9 포자 심장, 8 숲의 분노 세 번], 모래 여왕 [9 모래 나선, 8 매장 두 번], 심해 군주 [9 회전 촉수, 10 해일 네 번]. 심해 군주 8(대소용돌이)은 3구간 보통 패턴으로 남김(쉬움 제외 그대로).
- 공략 1: 체력이 phase2(0.6) 이하가 되면 다음 패턴. 공략 2: phase3(0.25) 이하 + mods.finale 이면 다음 패턴(공략 1 을 아직 안 썼으면 공략 1 먼저). 둘 다 쿨 45초, 그 뒤 구간 안에서 무작위 후보. 쉬움은 공략 2 없음. 둘 다 solo. 어느 보스든 공략 진행 중이면 다른 보스도 공략을 고르지 않음(분열).
- 조각 피해: 공략 1 절반(HIT.half), 공략 2 즉사(HIT.lethal) — 회전 촉수 물방울·포자 심장 등 공략 1 의 모든 조각 절반, 공략 2 의 마지막 조각만이 아니라 설계 3절 표대로(숲의 분노 세 번 모두 즉사, 매장 두 번은 지금처럼 앞 솟음 절반·마지막 즉사, 해일 네 번 모두 즉사).
- 그로기 data(src/data/groggy.ts): GROGGY = { full: 100, perHp: 400, stunMul: 3, mechBonus: 50, time: 6, dmgMul: 2, mechCd: 45, perfectMax: 2 }. 게이지 += dmg / maxHp × perHp × (기절이면 stunMul). 그로기 중 안 참, 시작하면 0.
- 공략 성공 = 공략이 끝났을 때 시작 때 살아 있던 사람이 모두 살아 있음 → +mechBonus.
- 가득 찼는데 공략 진행 중이거나 숨어 있으면 기다렸다가 끝나면(나오면) 그로기.
- 그로기: groggyUntil = t + 6, stunUntil 도 그때까지, 돌진 취소, 받는 피해 ×2 (hurt 에서, dmg 사건은 곱하기 전 값).
- 완벽: 공략 동안 내 사람이 mech 장판·탄에 닿지 않고 살아서 끝남 → p.perfect + 1. 이기면 min(perfect, 2) 번 장비를 더 굴림.
- 알림(설계 4절): "그로기!" 1초 + 화면 번쩍임 + 보스 어둡게·기울기·머리 위 도는 별(끝나기 1초 전 깜빡) + 진동 60ms. 공략 시작 때 이름 1.2초. 완벽 "완벽!" 작은 글자. 그로기 중 숫자 주황 0xff8a20, 크기 +8, 큰 타격.
- md 문서에 인라인 코드·링크 서식 금지, 파일은 LF.

## 검토 때 볼 것

1. 같이 하기 손님: 보스 값 동기화로 이름·그로기 알림이 뜨고, 손님이 받은 회전 촉수가 방장과 같은 각도(시각 계산), 손님 자기 완벽이 세어짐.
2. 체력이 한 번에 0.6 과 0.25 를 함께 넘음(큰 R) → 공략 1 다음 공략 2, 둘 다 빠지지 않음.
3. 공략 도중 보스가 죽거나 분열 → 남은 mech 가 판정을 막지 않음(죽은 보스 값은 사라짐, 분열 쌍둥이는 mech 를 물려받지 않음).
4. 쉬움: 공략 1 만, 숫자 배율은 그대로(난이도 bossDmg).
5. 숨은 여왕에게 피해가 안 들어가므로(땅속) 게이지도 안 참, 나온 뒤 기다리던 그로기.

---

### 과제 1: 그로기 게이지와 공략 판정 (core)

파일: src/data/groggy.ts(새로), src/core/types.ts, src/core/world.ts, src/core/boss.ts, 시험 src/core/groggy.test.ts(새로)

주고받는 것 (내놓음)
- types: Boss 에 gauge?: number; groggyUntil?: number; groggyWait?: boolean; mech?: { n: number; t0: number; until: number; alive: number[] }; mech1Done?: boolean. Hazard·Bullet 에 mech?: true. Hazard 에 spin?: { a0: number; v: number; t0: number; flip: number } (과제 4 가 씀). Player 에 mechHit?: boolean; perfect?: number. World 에 mechSeen?: number.
- boss.ts: groggy(w, b): boolean (w.t < groggyUntil). addGauge(w, b, dmg, stun): void. bossTick(w, b): void — 공략 끝 판정(+mechBonus), 기다리던 그로기 시작. startMech(w, b, n, busy): void — mech 값 기록 + 직전에 생긴 장판·탄에 mech 표시 (thinkWith 의 use 가 부름).
- world.ts: hurt 가 보스면 그로기 배율·addGauge. step 에서 방장 폰이면 보스마다 bossTick(숨음·기절 건너뛰기 전에). trackMech(w): 모든 폰, 공략 시작(mechSeen 바뀜) 때 내 사람들 mechHit = false, 끝날 때 살아 있고 안 맞은 사람 perfect + 1. 사람 판정 고리에서 h.mech / b.mech 에 닿으면 mechHit = true.

- [ ] 1. 시험 먼저 (groggy.test.ts, 더미 보스 maxHp 10000)
  - "최대 체력 25% 를 깎으면 그로기": hurt 2499 → 그로기 아님, +1 → groggyUntil = t + 6, stunUntil 같음, gauge 0.
  - "기절 스킬은 3배로 참": hurt(w, b, 1000, ev, 0.5) → gauge 120 넘어 그로기.
  - "그로기 중 피해 2배, 게이지 안 참": 그로기 중 hurt 100 → hp -200, gauge 0.
  - "공략 성공 +50, 누가 죽으면 없음": mech 를 세우고 until 지나 bossTick → gauge 50. 한 사람 alive=false 면 0.
  - "공략 중 가득 차면 공략이 끝난 뒤 그로기": mech 중 25% 피해 → groggyUntil 없음, groggyWait true → until 지나 bossTick → 그로기.
  - "숨어 있으면 나온 뒤 그로기".
  - "follower 폰은 판정하지 않음": w.follower = true 로 step → bossTick 안 돎(mech 그대로).
  - "완벽: 공략 장판에 안 맞으면 perfect 1, 맞으면 0": mech 장판을 사람 자리 / 먼 자리에 두고 step.
- [ ] 2. 실패 확인: npx vitest run src/core/groggy.test.ts
- [ ] 3. 구현. ThinkOpts 의 finale 는 과제 2 에서 바꾸므로 여기서는 startMech 만 만들고 시험에서 직접 부른다.
- [ ] 4. npx vitest run 전체 통과, 커밋 "8b-1: 그로기 게이지, 공략 판정, 완벽".

### 과제 2: 공략 들어가는 규칙 + 버섯왕 공략 2개

파일: src/core/boss.ts (ThinkOpts.finale → mech: [number, number]), src/core/mushroom.ts, src/data/mushroom.ts, src/core/queen.ts·deep.ts(ThinkOpts 만 바꿈: 여왕 [9, 8], 군주 [9, 10]), 시험 boss.test.ts, mushroom.test.ts

- [ ] 1. 시험 먼저
  - boss.test "2구간에 들어가면 다음은 공략 1(9), 3구간은 공략 2(8), 한 번에 둘 다 넘으면 9 다음 8": 버섯왕 hp 0.5 → [9], mech1Done; hp 0.2 새 세계 → [9] 다음 think → [8].
  - "쉬움은 공략 2 없음, 공략 1 은 있음".
  - "공략 쿨 45": 9 를 쓴 뒤 readyAt[9] = t + 45.
  - "공략은 겹치지 않음": 보통 3구간에서 9·8 이 나온 think 는 길이 1.
  - 지금 시험의 finaleDone = true 로 3구간을 만드는 곳(boss.test 69·83줄, deep.test 167, queen.test 188)에 mech1Done = true 를 더한다.
  - mushroom.test "포자 심장: 보스 둘레 원과 도넛(안전 원 하나)이 번갈아 4번 + 뿌리 십자 2번, 모두 절반": 장판 종류·순서(warnUntil 오름차순)·dmg.
  - "숲의 분노 세 번: 안전 원 3 → 2 → 1, 모두 즉사, 다음 라운드 원은 앞 라운드 모든 원에서 reach 안이고 apart 이상": 시드 20개.
  - "뿌리 찌르기 두 번: 두 번째 줄은 첫 줄과 다른 각도".
- [ ] 2. 실패 확인.
- [ ] 3. 구현
  - data MUSHROOM: cd 에 9: 45, 8: 45. p9 = { r: 260, safe: 180, gaps: [1.8, 1.5, 1.3, 1.1], first: 1.2, active: 0.3, root: { len: 600, w: 110, warn: 0.9, gap: 0.8 }, dmg: HIT.half, busy }. p8 = 지금 값 + rounds: [{ count: 3, r: 85, warn: 2.2 }, { count: 2, r: 75, warn: 1.8 }, { count: 1, r: 70, warn: 1.6 }], hop: { reach: 360, apart: 180 }, spores: 6.
  - 포자 심장: 보스 자리 고정. 안 = circle r260, 밖 = safe circles [{ 보스 자리, r180 }]. 차례로 warn 이 누적(first, +gaps). 끝나고 rect 4개(보스에서 0·90·180·270도), 0.8초 뒤 45도 돌린 4개.
  - 숲의 분노 세 번: 1라운드 safeSpots(지금처럼). 다음 라운드 원은 투기장 within 안 무작위 후보 중 앞 라운드 모든 원 중심에서 hop.reach × min(1, warn 배율) 안, apart 이상 (200번 안에 못 찾으면 apart 를 0 으로). 라운드는 앞 라운드 active 가 끝나는 순간 시작. 2·3 라운드 동안 그 라운드 안전 원 밖에 포자 비 덩어리(p3 와 같은 모양) spores 개.
  - 뿌리 찌르기 두 번째 줄: 첫 줄 각도 ± 30도(무작위 부호), delay 0.6초 뒤.
  - thinkWith: 3구간·2구간 진입 판정을 mech 로, use 가 공략이면 startMech.
- [ ] 4. 통과, 커밋 "8b-2: 공략 들어가는 규칙, 버섯왕 포자 심장·숲의 분노 세 번".

### 과제 3: 모래 여왕 공략 2개

파일: src/core/queen.ts, src/data/queen.ts, 시험 queen.test.ts

- [ ] 1. 시험 먼저
  - "모래 나선: 고리 5개(반지름 540 → 180), 고리마다 틈 하나, 틈 각도가 고리마다 같은 쪽으로 돌고, 바깥 고리부터 터짐, 마지막 가운데 r160 절반 + 여왕이 가운데로 나옴, 투기장 전체 끌림(늪의 절반)".
  - "나선 틈에 서 있으면 안 맞음": 고리마다 터지는 순간 그 고리 틈 가운데에 사람을 두고 step → 맞지 않음.
  - "매장 두 번: 솟음 여섯, 3번째는 절반, 6번째만 즉사, 둘째 묶음이 더 빠름, 모래 폭풍이 깔림".
  - "모래 기둥 세 번: 기둥이 사람을 따라오다 굳음(stalk)".
- [ ] 2. 실패 확인.
- [ ] 3. 구현
  - data QUEEN: cd 9: 45, 8: 45. p9 = { rings: [540, 450, 360, 270, 180], pillarR: 55, gapN: 2(빠지는 기둥 수), turn: 0.9(고리마다 틈이 도는 라디안), every: 0.9, first: 1.4, active: 0.3, pull: 45, core: 160, dmg: HIT.half, busy }. 기둥 수 = ceil(2πR / (2 × pillarR)).
  - 모래 나선: 여왕 숨음(hiddenUntil = 가운데 솟음 예고 끝), 투기장 전체 circle r ARENA_R pull, 가운데 솟음에 carry.
  - 매장 두 번: 지금 매장 셋(마지막도 절반, carry 없음) + 끝난 직후 셋(stalk 520, every 0.8, 마지막 즉사 + carry). w.fogUntil = 끝까지. (설계는 둘째 묶음만 폭풍이지만 폭풍 시작 시각을 따로 두면 동기화 값이 늘어남 → 공략 전체에 폭풍, ledger Ruling)
  - 모래 기둥: 세 묶음(0, 0.9, 1.8초 뒤), 기둥마다 stalk { v: 300, until: warnUntil - 0.4 }.
- [ ] 4. 통과, 커밋 "8b-3: 모래 여왕 모래 나선·매장 두 번".

### 과제 4: 심해 군주 공략 2개

파일: src/core/deep.ts, src/data/deep.ts, src/core/world.ts (spin 각도), 시험 deep.test.ts

- [ ] 1. 시험 먼저
  - "회전 촉수: 보스에서 마주 본 rect 둘, 각도 = a0 + v × 지난 시각, flip 뒤 반대로 돈다, 같은 시각이면 두 세계(방장·손님 따로 만든 것)의 각도가 같음".
  - "회전 촉수 뒤를 따라가면 안 맞음": 촉수 뒤 90도 자리를 각도대로 따라 움직이며 step → hp 그대로(물방울 제외: 물방울은 이 시험에서 지움).
  - "회전 촉수 물방울: 사람을 따라오다 굳음, 절반".
  - "해일 네 번: 물 벽 네 줄, 방향이 모두 다름, 틈 2·2·2·1, 시작 간격 1.2·1.0·0.9 (× 예고 배율), 모두 즉사".
  - "전기 뱀장어 두 번: 둘째 묶음은 같은 방향 spacing/2 어긋남".
- [ ] 2. 실패 확인.
- [ ] 3. 구현
  - world.ts step: spin 이 있는 rect 장판은 매 step 에 angle = spinAngle(h, w.t) (export, a0 + v × (min(t, flip) − t0) − v × max(0, t − flip)).
  - data DEEP: cd 9: 45, 10: 45. p9 = { len: 1300, w: 90, v: 0.7, flipAt: 5, time: 10, warn: 1.0, tick: 1.0, drops: { count: 5, every: 1.6, r: 80, stalk: 300, lock: 0.5, warn: 1.2 }, dmg: HIT.half, busy }. p10 = { ...p6, gaps: [2, 2, 2, 1], starts: [0, 1.2, 2.2, 3.1], busy }.
  - availableDeep: 10 은 finale 일 때만, 6·8·10 은 물 벽이 지나가는 중이면 빠짐(지금 규칙에 10 더함).
- [ ] 4. 통과, 커밋 "8b-4: 심해 군주 회전 촉수·해일 네 번".

### 과제 5: 보상과 화면

파일: src/core/run.ts (winStage(r, perfect = 0)), src/core/types.ts (RunState.last.perfect?), src/game/hitfeel.ts (hitStyle 에 groggy 인자), src/game/draw.ts (그로기 보스 모습, 회전 촉수 끝 깜빡임 flip 1초 전, 그로기 숫자), src/game/ArenaScene.ts (알림: 공략 이름, 그로기!, 완벽!, 결과 화면 "완벽 공략"), 시험 run.test.ts, hitfeel.test.ts

- [ ] 1. 시험 먼저
  - run.test "완벽 횟수만큼 장비를 더 굴리고 2 에서 멈춤, 지면 없음": winStage(r, 3) 의 drops + dropGold 개수 = winStage(r, 0) 개수 + 2 (같은 시드), last.perfect = 2.
  - hitfeel.test "그로기 중 숫자는 주황, 크기 +8, 틱도 큰 타격".
- [ ] 2. 실패 확인.
- [ ] 3. 구현
  - 공략 이름 (data 에, 보스마다): 버섯왕 9 "포자 심장" 8 "숲의 분노", 여왕 9 "모래 나선" 8 "매장", 군주 9 "회전 촉수" 10 "해일". 알림 글: "{보스 이름}의 {공략 이름}!" 화면 가운데 위쪽 1.2초.
  - ArenaScene: 프레임마다 보스의 mech.t0 / groggyUntil 가 새 값이면 알림(방장·손님 같은 길). 그로기: cameras.main.flash(150), 진동 60ms(설정 켜짐일 때). 내 사람 perfect 가 늘면 "완벽!" 0.8초.
  - draw.ts: 그로기 중 보스 그림 tint 0x777777, 기울기 0.25, 머리 위에 fx_spark 3개가 돌고 끝나기 1초 전 깜빡임. Drawer.hit 의 숫자는 그로기면 dmg × dmgMul.
  - 결과 화면: last.perfect 가 있으면 얻은 장비 줄 위에 "완벽 공략 ×n" (금색).
- [ ] 4. npx vitest run, npm run build, 커밋 "8b-5: 그로기 알림·모습, 완벽 보상".

### 과제 6: 확인, 기록, 배포

- [ ] 1. Chrome(localhost:5199/ — /boss-raid/ 아님): 보스마다 공략 둘을 강제로(runPattern 을 thinkWith 의 use 처럼 startMech 와 함께) 불러 사진, 그로기 알림·모습 사진, 프레임(궁수 전문가 3구간, 8a 1.6/2.8 · 1.4/2.4 · 1.5/2.7 와 비교, 중앙값 5ms 안). 읽히지 않는 패턴은 숫자를 고치고 ledger.
- [ ] 2. README 현재 상태·폴더 구조(groggy.ts, groggy.test.ts), HISTORY, conversations, 글꼴 다시 만듦.
- [ ] 3. 커밋, main 합치고 push, Actions·사이트 200, push 기록.
