# 9a W·E 쿨과 카운터 계획

> 실행: superpowers:executing-plans (한 세션에서 직접, 마지막에 검토). 단계는 체크 상자.

목표: 설계 docs/2026-12-11-phase9-design.md 5절. 룬(9b·9c)은 따로.

구조: 쿨은 data 숫자만. 카운터는 보스 값 하나(b.counter: 준비·틈·패턴 번호)를 thinkWith 가 세우고, 피해가 어느 스킬(q·w·e·r)에서 왔는지를 hurt 까지 실어 보내 방장 폰이 판정. 성공 시각(b.counterAt)도 보스 값이라 손님 폰은 hostSnap 으로 그대로 받고, 화면은 그 값이 바뀐 것을 보고 알림(그로기와 같은 방식).

기술: Phaser 4.2.1, TypeScript, vitest. 가지 boss-9a, 끝나면 main 에 합치고 push.

## 지켜야 할 것

- 쿨·피해 1.5배: 수문장 W(cd 8 → 12)·E(9 → 13.5), 점성술사 W(9 → 13.5), 궁수 W(7 → 10.5)·E(7 → 10.5). base 와 coef 도 × 1.5. 마나·점성술사 E·Q·R 그대로.
- 카운터 숫자(src/data/counter.ts): prep 0.8, window 0.4, easyWindow 0.6(mods.warn > 1 이면), stun 1.5, gauge 35, guest 0.15, rest 0.7.
- 카운터 패턴: 버섯왕 [4 돌진, 2 뿌리 줄], 모래 여왕 [1 늪, 4 풍뎅이 떼], 심해 군주 [1 촉수 내려침, 5 전기 뱀장어]. 모두 1·2구간에서 쓸 수 있고 공략 아님, 보스가 보임.
- 카운터 스킬: 키 w·e 의 피해만. 틱 장판(성좌)은 그 대상에게 첫 틱만. 기절 스킬로 맞혀도 카운터면 카운터 기절이 덮음(긴 쪽).
- 준비하지 않음: 어느 보스든 공략 중(b.mech), 그로기 중. (기절·땅속이면 think 가 안 돌아 원래 안 됨)
- 겹침 구간에서 카운터 차례에는 겹침 패턴을 안 붙임.
- 판정은 방장 폰만(!w.follower). 손님이 보낸 w·e 피해는 틈 끝 + guest 까지 받음. 패턴은 같이 하기(remote 인 사람이 있음)면 틈 끝 + guest 에, 혼자면 틈 끝에 나옴.
- md 에 인라인 코드·링크 서식 금지, 파일은 LF.

## 검토 때 볼 것

1. 카운터 준비 중 보스가 기절(방패 돌진 0.5초)하면: think 가 안 돌아 틈이 지나가고, 기절이 풀리면 미뤄 둔 패턴이 바로 나옴 — 시험.
2. 준비 중 그로기가 시작되면 카운터 준비는 버리고(패턴도 안 나옴) 그로기 뒤 새로 고름 — 시험.
3. 준비 중 공략 구간(60%)에 들어가면: 준비를 끝내고(틈 판정) 그 다음 차례에 공략 — 지금 thinkWith 순서 그대로, 시험 하나.
4. 분열한 쌍둥이(버섯왕)는 각자 준비. 하나를 카운터해도 다른 하나는 그대로.
5. 손님 폰은 b.counter 를 받아 그리기만, 자기 피해로 판정하지 않음 — sync 시험.

---

### 과제 1: W·E 쿨 1.5배

파일
- 고침: src/data/characters.ts
- 시험: src/core/stats.test.ts

- [ ] 1. 시험 먼저: stats.test.ts "W·E 공격 스킬 쿨·피해 1.5배": guard w.cd 12, e.cd 13.5, astro w.cd 13.5, astro e.cd 8, archer w.cd 10.5, e.cd 10.5. 각 스킬 base[0] 이 예전 × 1.5(guard w 105, e 225, astro w 30, archer w 180, e 45), coef × 1.5(1.5, 3.75, 0.9, 3, 1.5), mana 그대로(20, 35, 40, 30, 30).
- [ ] 2. npx vitest run src/core/stats.test.ts → 새 시험 실패.
- [ ] 3. characters.ts 다섯 줄을 고침(base 배열 모두 × 1.5).
- [ ] 4. npx vitest run → 예전 쿨·피해를 박아 둔 시험이 깨지면 새 값으로, 고친 시험마다 기록에 한 줄.
- [ ] 5. 커밋 "9a-1: W·E 공격 스킬 쿨·피해 1.5배".

### 과제 2: 카운터 규칙

파일
- 새로: src/data/counter.ts, src/core/counter.test.ts
- 고침: src/core/types.ts, src/core/boss.ts, src/core/world.ts, src/core/sync.ts, src/core/mushroom.ts·queen.ts·deep.ts (ThinkOpts 에 counter)

주고받는 것
- 내놓음: COUNTER = { prep: 0.8, window: 0.4, easyWindow: 0.6, stun: 1.5, gauge: 35, guest: 0.15, rest: 0.7 }.
- 내놓음: Boss.counter?: { n: number; from: number; until: number } (from = 틈 시작, until = 틈 끝), Boss.counterAt?: number (마지막 성공 시각).
- 내놓음: ThinkOpts.counter: number[].
- 내놓음: GameEvent dmg 에 key?: 'w' | 'e' (w·e 일 때만 넣음).
- 내놓음: hurt(w, t, dmg, ev?, stun?, tick?, key?: CastKey, guest?: boolean). applyDmg 는 guest true 로.
- 내놓음: boss.ts tryCounter(w, b, key, guest): boolean — 틈 안이면 성공 처리.
- 내놓음: Hazard.key?: CastKey, Shot.key?: CastKey, 돌진(p.dash)·도약 착지에 key.

- [ ] 1. 시험 먼저 (counter.test.ts, 버섯왕 한 마리 + 궁수, 보스 nextPatternAt 0, 패턴 4 만 고르게 available 을 고정한 thinkWith 로)
  - "카운터 패턴은 준비 뒤 틈": think 한 번 → b.counter.n === 4, from === t + 0.8, until === from + 0.4, 장판 없음.
  - "틈 안 W 맞힘 → 카운터": 틈 안에서 hurt(…, key 'w') → b.counter 없음, stunUntil === t + 1.5, gauge 가 피해분 + 35, counterAt === t, 이후 until 이 지나도 패턴 4 장판 없음, nextPatternAt === t + 1.5 + 0.7.
  - "틈 밖·Q·R 은 카운터 아님": from 전 w, 틈 안 q, 틈 안 r → counter 그대로, 틈이 끝나면 패턴 4 장판 생김.
  - "성좌 첫 틱만": 틈 전에 깔린 성좌가 틈 안에서 두 번째 틱 → 카운터 아님. 틈 안에 깐 성좌 첫 틱 → 카운터.
  - "쉬움은 틈 0.6": mods.warn 1.5 → until - from === 0.6.
  - "손님 여유": 같이 하기(remote 사람 하나)면 패턴은 until + 0.15 에 나옴. applyDmg 로 온 key w 피해가 until + 0.1 에 → 카운터, until + 0.2 → 아님. 혼자일 때 내 피해 until + 0.1 → 아님.
  - "공략 중·그로기 중엔 준비 안 함": 다른 보스가 mech 중 / 이 보스 그로기 직후 고른 패턴 4 는 바로 나옴.
  - "준비 중 그로기": 준비 중에 게이지가 차 그로기 → counter 버림, 그로기 끝까지 패턴 4 장판 없음.
  - "준비 중 기절": 틈 동안 기절이면 틈이 지나고, 기절이 풀린 첫 think 에 패턴 4 가 나옴.
  - "겹침 구간 카운터 차례엔 겹침 없음": 전문가 2구간, 카운터 패턴 차례 → 틈 끝에 패턴 하나만.
  - "손님 폰은 판정 안 함": follower 월드에서 틈 안 hurt key w → counter 그대로.
  - world.test "w·e 피해 사건에 key": 궁수 W 폭발 화살·E 화살, 수문장 W 돌진 → dmg 사건 key 'w'/'e', Q·R 사건엔 key 없음.
- [ ] 2. 실패 확인: npx vitest run src/core/counter.test.ts src/core/world.test.ts
- [ ] 3. 구현
  - thinkWith: 맨 앞에서 b.counter 가 있으면 그로기면 버림, 아니면 패턴 시각(until 또는 until + guest) 전엔 return, 지나면 use(n) 하고 busy × warn + gap 뒤 다음. 패턴을 고를 때 공략이 아닌 n 이 o.counter 에 있고 아무 보스도 mech 가 아니면 쿨만 세우고(ready) b.counter 를 세워 return (겹침 안 붙임, pattern 사건은 실제로 나올 때).
  - tryCounter: !w.follower, b.counter 있음, from ≤ t ≤ until(+ guest 이면 COUNTER.guest) 이면 counter 지움, stunUntil = max(기존, t + stun), gauge 에 35 를 addGauge 와 같은 규칙으로 더함(가득 차면 그로기/기다림), counterAt = t, nextPatternAt = t + stun + rest, charge 지움.
  - hurt: isBoss 이고 key 가 w·e 면 tryCounter. 사건에 key(w·e 만).
  - 키 싣기: castSkill 이 applySkill 에 k 를 넘기고 zone·wave·meteors 장판·backshot 탄·dash·leap 착지에 key. Q 는 'q'. 틱 장판은 그 대상의 첫 틱(lastTick 에 없을 때)만 key 를 넘김.
  - sync applyDmg: hurt(…, d.tick, d.key, true).
  - mushroom·queen·deep: ThinkOpts 에 counter (위 번호).
- [ ] 4. npx vitest run → 전체 통과. 깨지는 보스 시험(패턴 4 가 바로 나오길 기대하던 것 등)은 원인을 보고, 카운터 때문이면 그 시험의 보스를 카운터 없는 패턴으로 돌리거나 시각을 맞춤. 고친 시험마다 기록에 한 줄.
- [ ] 5. 커밋 "9a-2: 카운터 규칙".

### 과제 3: 카운터 화면

파일
- 고침: src/game/draw.ts (보스 준비·틈 모습), src/game/ArenaScene.ts (alerts 에 "카운터!")

- [ ] 1. draw.ts: 보스 그림마다 b.counter 가 있으면 — 준비(t < from): 보스 발밑에 흰 원이 0 → 보스 크기로 차오름(알파 0.5), 그림을 위아래로 조금 눌림(scaleY 0.92). 틈(from ≤ t ≤ until): 그림 setTint(0x40a0ff) 채움 + 파란 고리. 끝나면 되돌림(그로기 dazed 와 겹치지 않게 카운터가 먼저 끝남).
- [ ] 2. ArenaScene.alerts: 어느 보스든 counterAt 이 새로 바뀌면 "카운터!" (COLOR 파랑 계열, 52, 0.9초), 카메라 flash 파랑 120ms, vibeOn 이면 vibrate(40). 그로기 알림과 같은 프레임이면 그로기가 이김(그로기가 뒤에 씀).
- [ ] 3. Chrome 확인(localhost:5199, eval(localStorage.h)): 수문장으로 ?pattern= 없이 버섯왕, 돌진 준비 → 틈 → W 로 카운터 사진(준비·틈·카운터! 세 장). 궁수 프레임(전문가 3구간 1800 step) 8b 값 1.4/2.7 근처.
- [ ] 4. npx vitest run, npm run build.
- [ ] 5. 커밋 "9a-3: 카운터 모습과 알림".

### 과제 4: 기록과 배포

- [ ] 1. README 현재 상태 9a 한 줄, 폴더 구조 data 에 counter, core 에 counter.test. HISTORY 9a 항목. conversations/2026-12-11.md 요약. 새 글자(카운터)가 있으면 글꼴 다시 만듦.
- [ ] 2. npx vitest run, npm run build.
- [ ] 3. 커밋 "9a-4: 기록", main 에 합치고 push, Actions 성공과 사이트 200 확인.
