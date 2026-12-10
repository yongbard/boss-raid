# 6a 캐릭 전투 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 superpowers:executing-plans 로 한 과제씩. 단계는 체크박스(- [ ]).

목표: 패턴 3~4대에 죽는 하드코어 피해, 한 번 누르면 한 번 나가는 마나 Q, 캐릭 스킬 재구성(Q 기본 + 보조 1 + 공격 2 + 패시브), 자동/실제조준(버튼 끌기), 움직임 역동감.

구조: 규칙은 Phaser 없는 src/core 에서 테스트한다. 피해 등급 숫자는 src/data/hit.ts 한 곳. 조준은 입력 한 조각에 "내 자리 기준 상대 좌표"로 싣고(PlayerInput.aim), 규칙 쪽 src/core/aim.ts 가 방향·자리로 바꾼다. 새 공격 스킬의 결과는 모두 탄(shots) 또는 내 장판(byPlayer 장판)이라 지금 멀티 동기화를 그대로 탄다.

기술: Phaser 4.2, TypeScript, vitest(node 환경).

설계: docs/2026-12-10-phase6a-design.md

## 지킬 것 (모든 과제)

- 피해 등급 (설계 4절, 기준 = 가운데 난이도, 1레벨 바람 궁수 체력 480, 방어 계산 뒤): 작음 약 12%, 보통 약 28%, 절반 50%, 즉사.
- 즉사는 보호막 물약·별걸음 무적으로 막힌다. 난이도 배율과 상관없이 즉사.
- 이동 속도 260. 맞은 뒤 무적 0.5초 그대로.
- 난이도 이름 쉬움 / 보통 / 전문가.
- 파일은 LF. md 문서에 인라인 코드·링크 서식 금지.
- 커밋 메시지에 JIRA 번호 없음, 끝에 Co-Authored-By 줄. 이 프로젝트는 묻지 않고 main 에 push 해도 됨(force push 는 물음).
- 테스트: npx vitest run (지금 179개). 타입: npx tsc --noEmit. 화면: Chrome 에서 localhost:5173 (vite 가 떠 있음).

## 놓치기 쉬운 것 (Review Focus)

1. 즉사 피해를 Infinity 로 두면 멀티에서 장판이 JSON 으로 갈 때 null 이 되어 피해 0 → 즉사가 안 됨. 유한한 큰 수(1e6)로 → 과제 1 시험.
2. 자동조준에서 사거리 안에 적이 없을 때(보스가 땅속, 멀리 있음) 스킬이 아무 일도 안 하면 마나만 쓴 것처럼 느낌. 보는 쪽으로 나가야 한다 → 과제 2 시험.
3. 끌어서 조준하던 손가락이 이동 조이스틱 손가락으로 잡히거나, 조이스틱 손가락이 스킬로 잡히면 안 된다(두 손가락 동시) → 과제 5 화면 확인.
4. 넉백(밀려남)이 내 돌진·도약 중에 끼어들어 도약이 중간에 끊기면 안 된다 → 과제 4 시험.
5. 예전 저장(스킬 레벨 w/e/r)이 새 스킬로 그대로 이어져야 하고 열 때 오류가 없어야 한다 → 과제 3 시험(loadRun 쪽 기존 시험이 통과).

---

### Task 1: 피해 등급과 난이도 이름

파일
- 만듦: src/data/hit.ts, src/core/hit.test.ts
- 고침: src/data/mushroom.ts, src/data/queen.ts, src/data/deep.ts (dmg 값만), src/data/difficulty.ts (hard 이름), 해당 보스 시험 중 숫자에 묶인 것

인터페이스
- export const HIT = { small: number; normal: number; half: number; lethal: 1e6 } — 방어 계산 전 숫자. 궁수 1레벨 방어 배율(armorFactor(18 × 0.15) ≈ 0.861)을 나눠 둔 값: small 67, normal 156, half 279.

패턴 등급표 (이 과제에서 dmg 를 바꿈)
```
버섯왕   p1 포자 구름(틱) small · p2 뿌리 찌르기 normal · p3 꼬마 버섯 small · p4 몸통 박치기 half · p6 포자 폭발(탄) small · p8 숲의 분노 lethal
모래여왕 p1 모래 늪(틱) small · p2 모래 기둥 normal · p3 땅속 잠행 half · p4 풍뎅이(탄) small · p7 회오리(틱) small · p8 매장 lethal
심해군주 p1 촉수 half · p2 먹물 small · p3 소용돌이 가운데(틱) small · p4 물방울 감옥 small/4 (갇혀 있는 동안 0.5초마다라서) · p5 전기 뱀장어 normal · p6 해일 lethal · p7 밀물(틱) small
```

- [ ] 1. 시험 (src/core/hit.test.ts): 기본 능력치 궁수(specOf(CHARS.archer, statsOf(CHARS.archer, 1, {0,0,0}), {q:1,w:0,e:0,r:0})) 한 명 세계에서 addHazard 로
  - '보통 3대는 버티고 4대째 죽는다': normal 장판 3개(각각 다른 시각) → alive, 4번째 → !alive.
  - '절반 2대에 죽는다'.
  - '즉사는 체력과 상관없이, 쉬움에서도': mods = DIFFICULTY.easy, maxHp 5000 인 spec → lethal 한 번에 죽음.
  - '즉사도 보호막 중에는 막힌다': shieldUntil = 10 → 살아 있음.
  - '즉사 장판은 JSON 을 거쳐도 즉사': JSON.parse(JSON.stringify(hazard)).dmg === HIT.lethal.
- [ ] 2. npx vitest run src/core/hit.test.ts → 보통 4대·절반·즉사 시험이 실패(지금 숫자가 작음).
- [ ] 3. hit.ts 를 만들고 등급표대로 세 보스 데이터의 dmg 를 HIT 로 바꾼다. DIFFICULTY.hard.name = '보통'.
- [ ] 4. npx vitest run → 모두 통과. 보스 시험이 옛 숫자(예: 60, 200)를 직접 쓰면 데이터 값을 읽게 고친다.
- [ ] 5. 커밋 "6a-1: 패턴 피해 등급(작음·보통·절반·즉사), 난이도 이름 보통"

### Task 2: 조준과 한 번 누르는 Q

파일
- 만듦: src/core/aim.ts, src/core/aim.test.ts
- 고침: src/core/types.ts, src/core/world.ts, src/core/world.test.ts, src/core/mushroom.test.ts, src/core/sync.test.ts(쓰면), src/game/perf.ts, src/data/player.ts(DEFAULT_SPEC q.mana 0 유지)

인터페이스 (뒤 과제가 씀)
- type CastKey = 'q' | SkillKey
- PlayerInput = { id; mx; my; cast?: CastKey; aim?: { x: number; y: number }; item?: number } — q 불리언은 없앤다. aim = 내 자리 기준 상대 좌표(세계 단위). 없으면 자동조준.
- aim.ts
  - reach(s: SkillSpec): number — 스킬이 닿는 거리 (range, 없으면 dist, 없으면 len).
  - areaR(s: SkillSpec): number — 자리 스킬의 둥근 범위 반지름, 방향 스킬은 0.
  - isPoint(s: SkillSpec): boolean — zone·meteors·leap 은 자리, 나머지는 방향.
  - aimAt(w: World, p: Player, s: SkillSpec, aim?: { x: number; y: number }): { x: number; y: number } — 겨눈 자리(세계 좌표). aim 이 있으면 p + aim(길이는 reach 로 자름). 없으면 reach 안 가장 가까운 보스·졸개 자리(돌진·도약은 거리 무관). 그것도 없으면 p + (dirX, dirY) × reach.
- world.ts: Q 는 cast === 'q' 이고 nextShotAt 이 지났고 마나 ≥ q.mana 일 때만, 마나를 빼고 쏜다. 대상이 없어도 aimAt 쪽으로 나간다. W·E·R 의 zone·meteors·backshot 도 aimAt 을 쓰고 "대상 없음 → 안 씀(false)"을 없앤다.

- [ ] 1. 시험 (aim.test.ts):
  - '겨눈 자리는 reach 로 잘린다': aim (2000, 0), reach 700 → p.x + 700.
  - '자동: 사거리 안 가장 가까운 적': 보스 둘 중 가까운 쪽 자리.
  - '자동: 적이 없으면 보는 쪽': 보스 hiddenUntil = 99, dirX 0 dirY -1 → (p.x, p.y - reach).
- [ ] 2. 시험 (world.test.ts 에 더함):
  - 'Q 는 한 번 누르면 한 발': cast:'q' 한 조각 → shots 1, 다음 조각 cast 없음 → 그대로 1.
  - 'Q 는 마나를 쓰고, 모자라면 안 나감': q.mana 10, mana 15 → 1발 뒤 mana 5(+회복), 쿨이 지나도 다음 cast:'q' 에 안 나감.
  - '겨눈 쪽으로 쏜다': aim (0, 300) → 탄 vy > 0, vx ≈ 0 (보스는 위쪽에 있어도).
  - '성좌는 겨눈 자리에': zone 시험의 장판 꼭짓점 평균 = p + aim.
- [ ] 3. npx vitest run → 새 시험 실패(PlayerInput.q 를 쓰는 옛 시험은 타입 오류).
- [ ] 4. aim.ts, types.ts, world.ts 구현. 옛 시험의 { q: true } 는 { cast: 'q' } 로 바꾼다(run 이 매 조각 같은 입력을 주므로 누르고 있음과 같음). perf.ts 도 cast: 'q'.
- [ ] 5. npx vitest run, npx tsc --noEmit → 통과. (input.ts 는 과제 5 에서 고치므로 tsc 오류가 남으면 read() 에서 q 대신 cast: 'q' 를 돌려주는 한 줄만 고쳐 둔다.)
- [ ] 6. 커밋 "6a-2: 조준(aim) 규칙, Q 는 한 번 누름·마나"

### Task 3: 캐릭 스킬 재구성

파일
- 고침: src/core/types.ts, src/core/world.ts, src/core/stats.ts, src/data/characters.ts, src/data/stats.ts, src/game/draw.ts(buffed), src/game/TitleScene.ts(카드 글), src/core/world.test.ts, src/core/stats.test.ts

인터페이스
- 없앰: SkillSpec 의 guard, counter, wall, invuln, haste. Player 의 guard, counter, wall, hasteUntil, hasteMul. CharDef 의 tier, armorBonus.
- 더함 SkillSpec
  - { kind: 'wave'; dmg; len; w } — 내 자리에서 겨눈 쪽 사각형 내 장판(warn 0, active 0.1, 한 번). 방패 강타(Q, 짧고 넓게), 대지 가르기(E, 길게).
  - { kind: 'dash'; dmg; dist; speed; stun } — 지금 Q 돌진을 W 로. 겨눈 쪽.
  - { kind: 'leap'; dmg; range; r; stun; speed } — 겨눈 자리로 noHit 돌진, 내려앉을 때 반지름 r 원 내 장판(한 번) + 기절.
  - { kind: 'blink'; dist; time } — 겨눈 쪽으로 dist 순간이동(투기장 안으로 자름) + shieldUntil = t + time.
  - zone 의 tick 을 선택값으로: 없으면 한 번 맞는 장판(폭발 화살).
- QSpec = shot | wave. Passive 에 { kind: 'tough'; mul: number } (받는 피해 × mul).
- Hazard 에 stun?: number — 내 장판이 보스를 맞힐 때 hurt(…, stun).
- Player.dash 에 land?: { dmg; r; stun } — 돌진이 끝나면 그 자리에 원 장판.

캐릭 (출발 숫자, 기준: 강한 스킬 하나 ≈ Q 다섯 번)
```
수문장  Q 방패 강타 wave len 130 w 160, base [40..120] coef 1.0, cd 0.7, mana 8
        W 방패 돌진 dash 지금 숫자, cd 8, mana 20
        E 대지 가르기 wave len 600 w 90, base [150..350] coef 2.5, cd 9, mana 35
        R 심판의 일격 leap range 450 r 180 stun 1.5 speed 1200, base [400,650,900] coef 4, cd 45, mana 80
        패시브 tough 0.9 + pullImmune, 글 '강철 피부: 받는 피해 -10%, 끌어당김 면역'
점성술사 Q 별똥 화살 지금 + mana 8 cd 0.5 · W 성좌 지금 · E 별걸음 blink dist 220 time 0.5 cd 8 mana 25 · R 유성우 지금
궁수    Q 관통 화살 지금 + mana 7 cd 0.45 · W 폭발 화살 zone circle size 110 (tick 없음) time 0.15 range 650, base [120..280] coef 2.0, cd 7, mana 30
        E 뒤로 뛰며 쏘기 지금 · R 폭풍 화살비 지금
마나    STAT.manaRegenBase 1.5 → 6 (Q 만 쉬지 않고 쓰면 약 20초에 바닥)
```

- [ ] 1. 시험 (world.test.ts, 옛 guard·counter·wall·invuln·haste 시험은 지움):
  - '방패 강타는 앞 사각형 안 적만 한 번': 보스를 앞 100 에 → hp 감소, 뒤 100 에 둔 보스는 그대로.
  - '심판의 일격: 겨눈 자리로 가서 내려앉으며 원 피해와 기절': 끝난 뒤 p 가 겨눈 자리 근처, 보스 hp 감소, stunUntil > t.
  - '별걸음: 겨눈 쪽 순간이동, 그동안 피해 없음': 위치 dist 만큼, 바로 겹친 장판(보통) → hp 그대로.
  - '폭발 화살: 한 번만 맞음': 0.5초 동안 보스 hp 가 base 피해만큼 한 번 줄어듦.
  - '강철 피부: 받는 피해 × 0.9'.
  - 넉백 없음 확인은 과제 4.
- [ ] 2. 시험 (stats.test.ts): specOf(CHARS.guard,…) 의 q.kind === 'wave', w.kind === 'dash'. 카드에 쓰는 CHARS 에 tier 가 없다(타입으로 충분하면 생략).
- [ ] 3. npx vitest run → 새 시험 실패.
- [ ] 4. 구현. draw.ts 의 buffed 는 shieldUntil 만. TitleScene 카드 둘째 줄은 주 능력치만(힘 등). CampScene 패시브 줄은 passiveText 를 그대로 씀.
- [ ] 5. npx vitest run, npx tsc --noEmit → 통과. run.test.ts 의 저장 불러오기 시험이 그대로 통과(Review Focus 5).
- [ ] 6. 커밋 "6a-3: 캐릭 스킬 재구성(Q 기본·보조 1·공격 2·패시브), 마나 회복"

### Task 4: 움직임 (속도, 밀려남, 기울기·먼지·흔들림)

파일
- 고침: src/data/player.ts(speed 260, knock 값), src/core/world.ts(damage 에 밀려남), src/core/world.test.ts, src/game/draw.ts, src/game/ArenaScene.ts

인터페이스
- PLAYER.knock = 50 (밀려나는 거리), PLAYER.knockSpeed = 700.
- damage(w, p, dmg, ev, invuln, from?: { x: number; y: number }) — 실제로 피해가 들어갔고 p.dash 가 없을 때 from 반대쪽으로 p.dash = { …, left: knock, noHit: true, dmg: 0, stun: 0 }. from: 원 장판 = 가운데, 탄 = 탄 자리, 졸개 = 졸개 자리, 사각형·안전 원·삼각형 = 없음(안 밀림).
- GameEvent hit 에 그대로. 화면은 ArenaScene 이 내 hit 사건에서 cameras.main.shake(120, 0.004 + 0.012 × dmg/maxHp) 와 Drawer.hurt(id, t) 로 0.15초 빨갛게.

- [ ] 1. 시험: '원 장판에 맞으면 가운데 반대쪽으로 밀린다'(0.2초 뒤 거리 ≈ knock), '도약 중에 맞아도 도약은 끝까지 간다'(leap 중 장판 → 도착 자리 그대로), '오른쪽 1초면 260'(기존 시험이 PLAYER.speed 를 읽으므로 그대로 통과).
- [ ] 2. 실패 확인 → 구현 → 통과.
- [ ] 3. 화면(테스트 없음): Drawer 에서 내 사람·다른 사람 그림을 움직이는 x 방향으로 setRotation(±0.08), 걸을 때 발밑 먼지(작은 원 텍스처 'dust' 를 만들어 Phaser 파티클로, 0.08초마다 하나, 0.4초에 사라짐), hurt 중 setTint(0xff6060). 맞을 때 원래 있던 cameras.main.flash 는 흔들림으로 바꾼다.
- [ ] 4. Chrome: 걸을 때 기울기·먼지, 맞을 때 흔들림·빨강·밀려남을 눈으로. perf(?perf=1) 에서 game.step 시간이 5e 기준(3.1~3.3ms)에서 0.5ms 넘게 늘지 않는다.
- [ ] 5. 커밋 "6a-4: 움직임 — 속도 260, 밀려남, 기울기·먼지·흔들림"

### Task 5: 조작 — 끌어서 조준, 조준 설정

파일
- 고침: src/game/settings.ts, src/game/pause.ts, src/game/input.ts, src/game/ArenaScene.ts, src/game/stick.test.ts 옆에 src/game/drag.test.ts(만듦), src/game/drag.ts(만듦)

인터페이스
- settings.ts: type AimMode = 'auto' | 'manual'; aimMode(): AimMode (키 'boss-raid-aim', 기본 'auto'); setAimMode(m).
- drag.ts (Phaser 없음): dragAim(dx: number, dy: number, btnR: number): { x: number; y: number; k: number } | null — 끈 거리 < 20 이면 null(톡), 아니면 단위 방향 x,y 와 k = min(1, 거리 / (btnR × 2)). cancelled(px, py, btn: {x,y,r}, dragged: boolean): boolean — 끌었다가 버튼 안(r)으로 돌아와 놓으면 true.
- Controls
  - Q 도 W·E·R 처럼 누른 손가락을 기억(press: { id, key: CastKey, x0, y0, dragged }). Q 는 누르고 있음이 아니라 놓을 때 한 번.
  - read(id) 가 { cast, aim } 을 돌려준다. aim 은 실제조준이고 끌었을 때만: 방향 × (자리 스킬이면 k × reach, 아니면 reach). reach·isPoint 는 Controls 생성 때 넘겨받는 getSpec(k) 로 aim.ts 를 부름.
  - 끄는 동안 세계 쪽 그래픽(scrollFactor 1)에 미리보기: 방향 스킬 = 내 자리에서 reach 까지 선(폭은 wave 면 w), 자리 스킬 = 그 자리에 areaR 원. 자동조준이면 미리보기 없음.
  - PC: 실제조준이면 키(Q·스페이스·W·E·R)를 누른 순간 마우스 세계 좌표 - 내 자리를 aim 으로.
  - 이동 손가락과 스킬 손가락은 pointer id 로 따로(지금 구조 유지).
- pause.ts: '조준' 줄(자동 | 실제)을 조이스틱 줄 아래 y 496 에. 어두운 상자 높이를 늘리고 나가기를 y 580 으로.
- ArenaScene: Controls 에 getSpec 과 내 사람 자리를 넘기고, controls.draw 의 Q 에도 마나 부족 파랑.

- [ ] 1. 시험 (drag.test.ts): 끈 거리 10 → null, (60, 0) btnR 44 → x 1 y 0 k ≈ 0.68, (200, 0) → k 1, 끌었다 돌아와 버튼 안 → cancelled true, 안 끌고 버튼 안에서 놓음 → false.
- [ ] 2. 실패 확인 → drag.ts·settings.ts 구현 → 통과.
- [ ] 3. input.ts·pause.ts·ArenaScene.ts 고침. npx tsc --noEmit, npx vitest run 통과.
- [ ] 4. Chrome (프레임은 pump 로): 세 캐릭 각각 Q·W·E·R 을 톡/끌기로, 실제조준에서 탄·장판이 끈 쪽에 생김, 자동조준이면 끌어도 보스 쪽. 조이스틱을 잡은 채 스킬 끌기(손가락 둘, 합성 포인터 id 둘). 일시정지에서 조준 설정 바꾸고 다시 열어 남아 있음.
- [ ] 5. 커밋 "6a-5: 끌어서 조준, 조준 자동/실제 설정"

### Task 6: 맞추기와 기록

- [ ] 1. 혼자 1스테이지(보통)를 Chrome 에서 끝까지(pump, 자동조준 Q·W·E·R 반복 입력 스크립트로) 돌려 걸린 시간과 마나가 바닥나는지 본다. 목표 3분 안팎. 많이 벗어나면 Q·스킬 base 만 고치고 이유를 HISTORY 에.
- [ ] 2. 멀티 확인: wrangler dev + 두 탭, 손님의 방패 강타·도약·폭발 화살이 방장 화면에 보이고 보스 체력이 준다.
- [ ] 3. README(현재 상태·조작), HISTORY(6a), conversations/2026-12-10.md 에 적는다. 글꼴: 새 글자가 있으면 python src/tools/font_subset.py 다시.
- [ ] 4. npx vitest run, npx tsc --noEmit, npx vite build 통과 → 커밋 "6a-6: 숫자 맞추기, 기록" → main 에 합치고 push, Actions 확인.
