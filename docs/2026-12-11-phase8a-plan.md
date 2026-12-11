# 8a Q 너프와 타격감 계획

> 실행: superpowers:executing-plans (한 세션에서 직접, 마지막에 검토). 단계는 체크 상자.

목표: 설계 docs/2026-12-11-phase8-design.md 6절(Q 너프)과 7절(타격감). 8b(공략 패턴 + 그로기)는 이 뒤 따로 계획.

구조: Q 는 data 숫자만 바꾼다(사거리는 aim.ts·world.ts 가 이미 s.range 를 읽음). 타격감은 core 가 내보내는 dmg 사건에 "틱 피해" 표시 하나를 더하고, 그리기 쪽이 사건을 받아 번쩍임·숫자·흔들림·진동을 낸다. 판단 규칙(큰 타격인지, 숫자 색·크기)은 Phaser 없는 파일에 두고 시험한다.

기술: Phaser 4.2.1, TypeScript, vitest. 가지 combat-8a, 끝나면 main 에 합치고 push (이 프로젝트는 묻지 않고 push).

## 지켜야 할 것

- Q 표 (설계 6절 그대로): 수문장 강타 cd 0.7 → 2.0, base 40/60/80/100/120 → 96/144/192/240/288, coef 1.0 → 2.4, mana 8 → 12. 점성술사 별똥 cd 0.5 → 1.5, base 15/25/35/45/55 → 36/60/84/108/132, coef 2.4 → 5.76, mana 8 → 12, range 650 → 450. 궁수 관통 cd 0.45 → 1.4, base 25/35/45/55/65 → 60/84/108/132/156, coef 1.5 → 3.6, mana 7 → 11, range 700 → 500.
- 큰 타격 = 장판 틱이 아닌 한 번 피해 (탄, 한 번 터지는 장판, 돌진). 그로기 중 모든 타격도 큰 타격이지만 그로기는 8b.
- 숫자: 큰 피해 = 한 번 피해가 그 보스 최대 체력의 3% 이상 → 크고 노랑. 그 밖은 흰색 보통 크기.
- 번쩍임 0.06초, 히트스톱 0.05초(그림만, game step 은 멈추지 않음).
- 진동: 큰 타격 10ms, navigator.vibrate 가 있을 때만, 설정이 켜져 있을 때만 (기본 켜짐).
- 같이 하기: 숫자·흔들림·멈춤·진동은 내 타격만. 번쩍임은 보스 체력이 줄면 누구 것이든.
- 숫자 최대 24개, 넘으면 가장 오래된 것을 다시 씀.
- md 문서에 인라인 코드·링크 서식 금지, 파일은 LF.

## 검토 때 볼 것

1. 내 틱 장판(궁수 화살비·점성술사 성좌) 수십 번에 숫자·흔들림이 쏟아지지 않는다 — 틱은 작은 흰 숫자만, 흔들림·멈춤·진동 없음.
2. 손님 폰: 다른 사람 피해는 숫자로 안 나온다 (보스 체력 감소에 내 피해가 늦게 섞여 와 가를 수 없음). 번쩍임만.
3. 일시정지 메뉴가 열려 있을 때 진동 설정을 바꾸면 다음 타격부터 적용, 저장이 막힌 브라우저(사생활 보호 창)에서도 오류 없음.
4. 가짜 보스(신기루)·물방울 감옥(졸개)을 때려도 같은 타격감, 이미 죽은 대상의 늦은 사건은 무시.
5. 보스가 숨어 있을 때(땅속) 번쩍임·숫자를 그리지 않는다.

---

### 과제 1: Q 너프

파일
- 고침: src/data/characters.ts (세 캐릭터 q 줄)
- 시험: src/core/stats.test.ts (q.cd 기대값), 깨지는 다른 시험

- [ ] 1. 시험 먼저: src/core/stats.test.ts 에 "Q 너프: 쿨·피해·마나·사거리" 시험을 더한다. CHARS 의 각 q 가 위 표의 cd·base·coef·mana·range 와 같은지, 그리고 1레벨 기준 Q 초당 피해(base[0] / cd)가 예전 값의 0.75 ~ 0.85 배인지 (표의 반올림 때문에 수문장 0.84, 점성술사 0.80, 궁수 0.77).
- [ ] 2. 돌려서 실패 확인: npx vitest run src/core/stats.test.ts → 새 시험 실패.
- [ ] 3. characters.ts 의 q 세 줄을 표대로 고친다.
- [ ] 4. 전체 시험: npx vitest run → 예전 숫자를 박아 둔 시험(stats.test.ts 15줄 0.45 / 1.18 등)이 깨지면 새 숫자로 고친다. 고친 시험마다 무엇이 바뀌었는지 기록(ledger)에 한 줄.
- [ ] 5. 커밋 "8a-1: Q 너프(쿨 길게, 한 방 세게, 원거리 사거리 줄임)".

### 과제 2: 타격 사건과 판단 규칙

파일
- 고침: src/core/types.ts (dmg 사건에 tick?: true), src/core/world.ts (304줄 틱 hurt 에 표시)
- 새로: src/game/hitfeel.ts, src/game/hitfeel.test.ts
- 시험: src/core/world.test.ts

주고받는 것
- 내놓음: GameEvent dmg 에 tick?: true. hurt(w, t, dmg, ev, stun, tick?: boolean).
- 내놓음: hitfeel.ts
  - hitStyle(dmg: number, maxHp: number, tick: boolean): { big: boolean; size: number; color: number } — big = !tick. size 크기 28(3% 이상) / 20 / 틱 16. color 노랑 0xffd040(3% 이상) / 흰 0xffffff.
  - HIT_FEEL = { flash: 0.06, stop: 0.05, vibe: 10, maxNums: 24, numLife: 0.7 }

- [ ] 1. 시험 먼저
  - world.test.ts "틱 장판 피해 사건에는 tick 표시": 내 화살비(tick 장판)로 보스를 맞혀 나온 dmg 사건이 모두 tick: true, 폭발 화살(한 번 장판)·관통 화살 사건에는 tick 없음.
  - hitfeel.test.ts: hitStyle(300, 9000, false) → big true, size 28, 노랑. hitStyle(100, 9000, false) → big true, size 20, 흰. hitStyle(300, 9000, true) → big false, size 16.
- [ ] 2. 실패 확인: npx vitest run src/core/world.test.ts src/game/hitfeel.test.ts
- [ ] 3. 구현. 틱 표시는 hurt 의 마지막 인자로, 사건에 tick 이 없을 때는 필드를 안 넣는다(지금 시험의 toContainEqual 이 깨지지 않게).
- [ ] 4. 통과 확인: npx vitest run → 전체 통과. sync.test.ts 의 dmg 비교가 깨지면 원인 확인(필드를 안 넣었으면 안 깨져야 함).
- [ ] 5. 커밋 "8a-2: 타격 사건 틱 표시, 타격감 규칙".

### 과제 3: 타격감 그리기와 진동 설정

파일
- 고침: src/game/draw.ts (Drawer.hit, 번쩍임·밀림·숫자·히트스톱), src/game/ArenaScene.ts (150줄 사건 고리에서 내 dmg 를 Drawer.hit 으로, 큰 타격이면 카메라 흔들림·진동), src/game/settings.ts (vibeOn / setVibeOn, 키 boss-raid-vibe, 기본 켜짐), src/game/pause.ts (진동 켜짐·꺼짐 버튼 한 줄, 조준 줄 아래)

주고받는 것
- 먹음: hitStyle, HIT_FEEL (과제 2), GameEvent dmg 의 target·dmg·tick.
- 내놓음: Drawer.hit(w: World, target: number, dmg: number, tick: boolean): boolean — 대상이 없거나 숨었으면 false, 큰 타격이면 true (부른 쪽이 흔들림·진동).

- [ ] 1. Drawer.hit: 대상(보스 또는 졸개)을 w 에서 찾고, 없거나 hidden 이면 false. 숫자 하나를 대상 위쪽(조금씩 옆으로 흩뜨림)에 띄운다. 큰 타격이면 대상 그림 히트스톱(anims 0.05초 멈춤) + 맞은 자리에 fx_spark 를 decals 로 (없으면 그리지 않음).
- [ ] 2. 번쩍임·밀림: draw 마다 보스 체력이 지난 프레임보다 줄었으면 그 보스 그림을 0.06초 setTintFill(흰색), 내 쪽 반대로 4px 밀렸다 0.1초에 돌아옴. 체력 감소로 보므로 다른 사람 타격도 번쩍인다.
- [ ] 3. ArenaScene: 사건 고리에서 e.type === 'dmg' 이면 (지금 session 으로 보내는 것은 그대로) drawer.hit 을 부르고, true 면 cameras.main.shake(80, 0.003) 과 vibeOn() 이고 navigator.vibrate 가 있으면 vibrate(HIT_FEEL.vibe).
- [ ] 4. settings.ts vibeOn/setVibeOn (지금 stickMode 와 같은 꼴), pause.ts 에 "진동" 줄(켜짐·꺼짐 두 버튼, 지금 조준 줄과 같은 꼴, 칸이 모자라면 메뉴 위치만 조정).
- [ ] 5. Chrome 확인(eval(localStorage.h) 도우미): 세 캐릭터로 Q 를 쏴 숫자·번쩍임·불꽃 사진, 궁수 R 화살비 동안 작은 흰 숫자만, 프레임 재기(궁수 전문가 3구간 1800 step, 7단계 끝 값 1.5/2.4·1.3/2.0·1.4/2.1 ms 와 비교, 중앙값 5ms 안).
- [ ] 6. npx vitest run, npm run build 통과.
- [ ] 7. 커밋 "8a-3: 타격감(번쩍임·숫자·불꽃·흔들림·히트스톱·진동)".

### 과제 4: 기록과 배포

- [ ] 1. README.md 현재 상태에 8a 한 줄, 폴더 구조에 hitfeel.ts·hitfeel.test.ts, HISTORY.md 8a 항목(바뀐 숫자, 프레임, 시험 수), conversations/2026-12-11.md 에 이 대화 요약. 새 글자가 있으면 글꼴 다시 만듦(지금 방식).
- [ ] 2. npx vitest run, npm run build.
- [ ] 3. 커밋 "8a-4: 기록", main 에 합치고 push, Actions 성공과 사이트 200 확인, push 기록 커밋.
