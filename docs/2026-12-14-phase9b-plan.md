# 9b 룬 틀, 룬 15개, 3택1 계획

> 실행: superpowers:executing-plans (한 세션에서 직접, 마지막에 검토). 단계는 체크 상자.

목표: 설계 docs/2026-12-11-phase9-design.md 6절 중 9b 몫. 홈·순서·태그·룬 15개(표의 *)·3택1(룬 카드만)·보스 드랍 룬 2개·캠프 룬 칸. 전설·R 칸·상점 룬·팔기·판 카드·홈 하나 더는 9c.

구조
- 룬 데이터 src/data/runes.ts, 규칙 src/core/runes.ts. 숫자 룬은 specOf 에서 스킬 값을 바꾸고, 행동 룬은 스킬 값에 mod(SkillMod)를 달아 world.ts 가 스킬 종류와 상관없이 한 번 처리.
- 피해 출처를 key 하나에서 src(Src = 스킬 키 + 쓴 사람 + mod)로 넓혀, 맞았을 때 효과(불꽃·번개·폭발·분쇄·이어치기)를 hurt 한곳에서.
- 판 상태 RunState.runes(가방·홈·고른 수), 3택1 은 시드로 굴려 저장.

기술: Phaser 4.2.1, TypeScript, vitest. 가지 rune-9b, 끝나면 main 에 합치고 push.

## 지켜야 할 것

- 홈: Q·W·E 3칸 (R 칸은 9c). 같은 룬은 한 스킬에 하나. 칸 배율 [1, 0.8, 0.6] (넷째 0.5 는 9c 홈 하나 더).
- 칸 배율은 "좋은 쪽 숫자"만. 대가와 발 수 같은 행동은 그대로.
- 쿨 바닥: 룬을 다 합쳐도 쿨은 데이터 쿨 × 0.4 아래로 안 감.
- 9b 룬 15 (숫자는 출발값, 괄호 = 칸 배율을 받는 값)

```
아이디   이름       등급  태그(하나라도)   제외   내용
fork     갈래       일반  투사체                 +1발(부채꼴), 각 피해 × 0.75
multi    다중       희귀  투사체                 +2발(부채꼴), 각 피해 × 0.6
repeat   반복       희귀  투사체 범위      이동   0.4초 뒤 같은 곳에 한 번 더, 피해 × (0.6)
echo     메아리     일반  범위                   내 장판이 1초 뒤 같은 자리에서 다시, 피해 × (0.5)
focus    집중       일반  범위                   크기 × 0.65, 피해 × (1 + 0.4)
spread   확산       일반  범위                   크기 × (1 + 0.5), 피해 × 0.8
trail    잔상       일반  이동                   지나간 길에 1.5초 장판(틱 0.5), 틱 피해 = 기준 × (0.3)
quake    착지 충격  일반  이동                   움직임이 끝난 자리에 원 r120, 피해 = 기준 × (0.6)
burn     불꽃       일반  공격                   맞은 대상 3초 동안 피해 × (0.3) 를 0.5초마다 나눠
bolt     번개       희귀  공격                   맞고 0.3초 뒤 그 자리 r60 낙뢰, 피해 × (0.4)
blast    폭발       일반  투사체                 맞은 자리 r80 폭발, 피해 × (0.5)
crush    분쇄       희귀  공격                   그로기 게이지 × (1 + 0.5), 피해 × 0.9
thrift   효율       일반  모두                   마나 × (1 - 0.4)
haste    신속       희귀  모두                   쿨 × (1 - 0.25), 피해 × 0.85
link     이어치기   희귀  공격           Q      맞히면 Q 쿨 초기화
```

- 기준 피해: 스킬 피해(dmg), 없으면(별걸음) Q 피해.
- 크기: wave 는 폭 w, zone 은 size, leap·meteors 는 r. shot 은 크기 없음.
- 맞았을 때 효과: 불꽃은 틱 장판에도, 번개·폭발·이어치기는 틱이 아닌 맞음만. 효과로 생긴 피해(화상·낙뢰·폭발)는 다시 효과를 부르지 않음.
- 스킬 태그: shot 투사체 공격 / backshot 투사체 이동 공격 / wave 범위 공격 / dash 이동 공격 기절 / leap 이동 범위 공격 기절 / blink 이동 / zone 범위 공격(틱이면 + 지속) / meteors 범위 공격.
- 3택1: 판 시작(스테이지 0 캠프)과 1·2보스를 이긴 뒤 캠프에서 한 번씩(r.runes.picked < r.stage + 1, 최대 3). 카드 3장은 서로 다른 룬, 내 캐릭터 Q·W·E 중 하나라도 낄 수 있는 것, 시드 = r.seed × 7 + r.stage. 희귀 무게 1/3. 고를 때까지 다른 버튼 막힘. 같이 하기도 같음(저장만 안 함).
- 보스 드랍 룬: 이기면 2개(무게 같음), 가방으로, r.last.runes. 결과 화면·캠프 알림에 이름.
- 캠프: 오른쪽 탭에 "룬" 더함. Q·W·E 줄마다 홈 3칸 + 바뀐 값 한 줄, 아래 가방. 가방 룬을 누르면 고름(설명 띠), 홈을 누르면 낌(차 있으면 바꿔 끼고 빼낸 룬은 가방으로). 고른 것 없이 찬 홈을 누르면 빼서 가방으로. 낄 수 없는 홈은 어둡게. 순서는 빼고 다시 끼워 바꿈.
- 룬 그림: 코드로 그림(갈래별 색 동그라미 + 이름 첫 글자 + 등급 테두리). SVG 는 9c 에서.
- md 에 인라인 코드·링크 서식 금지, 파일은 LF.

## 검토 때 볼 것

1. 같이 하기: 손님 룬의 추가 화살은 탄으로 보내져 보이고, 화상·낙뢰는 손님 폰이 dmg 사건으로 보냄. 분쇄 배율은 사건에 실어 방장 게이지에 듦 — sync 시험.
2. 반복·메아리가 카운터에 닿으면: 반복 W 도 key w 라 카운터 가능(같은 스킬). 의도대로.
3. 저장: 망가진 runes(모르는 아이디, 칸 수 틀림, 못 끼는 자리)는 지우거나 가방으로, 옛 저장은 빈 것.
4. 반복 중 스킬이 다시 눌려도 반복은 하나만 기다림(덮어씀).
5. 프레임: 화살비 + 불꽃(틱마다 화상) 에서 화상 목록이 끝없이 늘지 않음(3초 지나면 지움).

---

### 과제 1: 룬 데이터와 숫자 적용

파일
- 새로: src/data/runes.ts, src/core/runes.ts, src/core/runes.test.ts
- 고침: src/core/types.ts (SkillMod, SkillSpec 에 mod?), src/core/stats.ts (specOf 에 runes 인자)

주고받는 것
- 내놓음: RuneId, RUNES: Record<RuneId, { name; rarity: 'common' | 'rare'; tags: Tag[]; not?: Tag[]; text }>, SLOT_MUL = [1, 0.8, 0.6], CD_FLOOR = 0.4.
- 내놓음: skillTags(s: SkillSpec): Tag[], canSlot(id: RuneId, s: SkillSpec | SkillDef 의 kind, key): boolean.
- 내놓음: applyRunes(s: SkillSpec, ids: (RuneId | null)[], baseCd: number, qDmg: number): SkillSpec — 새 객체, mod 에 행동 값.
- 내놓음: SkillMod = { extra?: number; repeat?: number; echo?: number; trail?: number; quake?: number; burn?: number; bolt?: number; blast?: number; gauge?: number; link?: true; base?: number }.
- 내놓음: specOf(c, s, lv, m, runes?: Partial<Record<'q' | 'w' | 'e', (RuneId | null)[]>>).

- [ ] 1. 시험 먼저 (runes.test.ts)
  - "집중 첫 칸: 크기 0.65, 피해 1.4 / 셋째 칸: 피해 1.24, 크기 그대로 0.65".
  - "확산·효율·신속 칸 배율": 확산 둘째 칸 크기 × 1.4 피해 × 0.8, 효율 첫 칸 마나 × 0.6, 신속 첫 칸 쿨 × 0.75 피해 × 0.85.
  - "쿨 바닥 0.4": 신속 셋에 해당하는 쿨(같은 룬 금지라 신속 하나 + 데이터 쿨을 작게 준 가짜) → baseCd × 0.4 아래로 안 감.
  - "갈래·다중은 발 수와 각 피해": 갈래 + 다중 → extra 3, 피해 × 0.75 × 0.6.
  - "태그": 갈래는 shot·backshot 만, 반복은 dash·blink·backshot 안 됨, 이어치기는 Q 안 됨, 잔상은 dash·leap·blink·backshot, 효율은 모두.
  - "행동 값 칸 배율": 반복 둘째 칸 repeat 0.48, 번개 첫 칸 bolt 0.4, 분쇄 셋째 칸 gauge 1.3 피해 × 0.9.
  - "specOf 가 홈을 적용": 궁수 Q [갈래, null, null] → q.mod.extra 1.
- [ ] 2. 실패 확인: npx vitest run src/core/runes.test.ts
- [ ] 3. 구현. 같은 룬이 한 스킬에 둘이면 둘째는 무시. 못 끼는 룬은 무시(저장 검사가 걸러도 한 번 더).
- [ ] 4. npx vitest run → 전체 통과.
- [ ] 5. 커밋 "9b-1: 룬 데이터와 숫자 적용".

### 과제 2: 룬 행동 (world)

파일
- 고침: src/core/types.ts (Src, World.burns, Player.repeat, Hazard·Shot·dash 의 key → src, dmg 사건에 g?), src/core/world.ts, src/core/sync.ts
- 시험: src/core/runes.test.ts (행동), src/core/sync.test.ts

주고받는 것
- 내놓음: Src = { key: CastKey; by: number; mod?: SkillMod }. hurt(w, t, dmg, ev?, stun?, tick?, src?: Src, guest?, g?: number). 사건 dmg 에 key(w·e), g(게이지 배율 ≠ 1 일 때).
- 내놓음: World.burns: { target: number; per: number; next: number; until: number; by: number }[], Player.repeat?: { at: number; k: CastKey; aim?: Aim; mul: number }.

- [ ] 1. 시험 먼저 (기존 runes.test 에 더함, 궁수·수문장·점성술사 spec 에 룬을 끼워 보스 하나 dummy 로)
  - "갈래: 화살 2발, 각 피해 0.75", "다중 + 갈래: 4발".
  - "반복: 0.4초 뒤 같은 쪽으로 한 번 더, 피해 0.6 (폭발 화살 W)", "반복 기다리는 중 다시 쓰면 하나만".
  - "메아리: 폭발 화살 장판이 1초 뒤 같은 자리, 피해 0.5".
  - "잔상: 방패 돌진 길에 장판, 1.5초, 틱 0.5", "착지 충격: 별걸음 끝 자리 원 r120 피해 = Q 피해 × 0.6".
  - "불꽃: 맞고 3초 동안 0.5초마다, 합이 피해 × 0.3, 3초 뒤 목록 비움".
  - "번개: 0.3초 뒤 r60 피해 × 0.4", "폭발: 관통 화살 맞은 자리 r80 × 0.5", "효과 피해는 효과를 다시 부르지 않음(불꽃 + 번개 함께: 낙뢰가 화상을 안 만듦)".
  - "분쇄: 게이지가 × 1.5 (피해는 0.9)", "이어치기: W 가 맞으면 Q 쿨(nextShotAt) 지금으로".
  - sync.test "손님 분쇄 피해의 게이지 배율이 방장에 듦": 손님 dmg 사건 g 1.5 → applyDmg 로 방장 게이지가 1.5 배.
- [ ] 2. 실패 확인.
- [ ] 3. 구현: castQ·applySkill 이 src 를 만들어 장판·탄·돌진에 붙임(9a 의 key 자리를 src 로). 발 수는 shot·backshot 에서 부채꼴(사이 0.15 라디안). 반복은 Player.repeat 로 0.4초 뒤 같은 스킬을 마나·쿨 없이 mul 배로(applySkill·castQ 에 배율 인자). 메아리는 byPlayer 장판을 만들 때 warn 1 짜리 같은 장판 하나 더(echo 배). 잔상·착지 충격은 dash(돌진·뒤로 뛰기·도약)가 끝날 때와 별걸음 직후. 맞았을 때 효과는 hurt 안에서 src.mod 로(효과 피해는 src 없이 tick 표시로 보내 다시 안 부름). 화상은 step 에서 next 마다 hurt(…, tick true).
- [ ] 4. npx vitest run → 전체 통과(9a 시험의 key 기대는 그대로).
- [ ] 5. 커밋 "9b-2: 룬 행동".

### 과제 3: 판 상태 — 가방·홈·3택1·드랍·저장

파일
- 고침: src/core/types.ts (RunState.runes, last.runes), src/core/run.ts, src/data/runes.ts (드랍·카드 무게)
- 시험: src/core/run.test.ts

주고받는 것
- 내놓음: RunRunes = { bag: RuneId[]; slots: Record<'q' | 'w' | 'e', (RuneId | null)[]>; picked: number }.
- 내놓음: runesOf(r): RunRunes (없으면 빈 것을 만들어 붙임), offerOf(r): RuneId[] | null (고를 차례면 3장), takeOffer(r, i): boolean, slotRune(r, bagIndex, k, slot): boolean, unslotRune(r, k, slot): boolean.
- 내놓음: playerSpec 이 r.runes.slots 를 specOf 에 넘김. winStage 가 룬 2개를 가방에(last.runes).

- [ ] 1. 시험 먼저 (run.test.ts)
  - "판 시작에 3택1, 고르면 가방에 들고 다음은 1보스 뒤": newRun → offerOf 3장, 서로 다름, 모두 궁수가 낄 수 있음 → takeOffer(1) → bag 에 그 룬, offerOf null → winStage → offerOf 3장.
  - "같은 판·같은 스테이지면 같은 카드" (시드).
  - "3번 고르면 끝": stage 2 이후 picked 3 이면 null.
  - "이기면 룬 2개, last.runes".
  - "끼우기·빼기·바꿔 끼기": 가방 → Q 첫 칸, 같은 룬을 같은 스킬 다른 칸에 → false, 못 끼는 스킬(갈래를 궁수 W 폭발 화살) → false, 찬 칸에 다른 룬 → 원래 룬은 가방으로, 빼기 → 가방.
  - "playerSpec 에 홈이 듦".
  - "parseSave 룬 검사": 모르는 아이디는 지움, 칸 수가 3 이 아니면 맞춤, 못 끼는 자리의 룬은 가방으로, 같은 스킬 겹침은 가방으로, runes 없는 옛 저장은 빈 것, picked 는 0 ~ 3 정수.
- [ ] 2. 실패 확인.
- [ ] 3. 구현.
- [ ] 4. npx vitest run.
- [ ] 5. 커밋 "9b-3: 룬 가방·홈·3택1·드랍·저장".

### 과제 4: 캠프 룬 칸, 3택1 화면, 결과 화면

파일
- 새로: src/game/runeUi.ts (룬 동그라미 그리기, 3택1 덮개)
- 고침: src/game/CampScene.ts (탭 셋), src/game/ArenaScene.ts (결과 화면 룬 줄)

- [ ] 1. runeUi.ts: drawRune(g, x, y, r, id) — 갈래 색(모양 0x5ab0ff, 효과 0xff8a40, 자원 0x70d070, 연계 0xd070ff) 동그라미 + 등급 테두리(일반 0xc9a35a, 희귀 0x7cc4ff) + 이름 첫 글자 label. 3택1 덮개: 화면 어둡게 + 카드 셋(룬 동그라미 크게, 이름, 등급, 태그, 설명) 누르면 takeOffer.
- [ ] 2. CampScene: 탭 "상점 / 장비 / 룬"(룬 탭 버튼은 가방 룬 수 표시). 룬 탭 배치는 지킬 것의 캠프 줄대로. 3택1 이 있으면 create 끝에 덮개(골라야 닫힘), 고르면 저장.
- [ ] 3. ArenaScene 결과 화면: 이겼고 last.runes 가 있으면 "룬: 이름, 이름" 한 줄.
- [ ] 4. headless 확인(9a 처럼 CDP 스크립트, localhost:5199): 새 판 → 3택1 사진, 룬 탭(낀 것·가방) 사진, 갈래·반복 화살 전투 사진. vitest, build.
- [ ] 5. 커밋 "9b-4: 캠프 룬 칸·3택1 화면".

### 과제 5: 기록과 배포

- [ ] 1. README(현재 상태 9b, 폴더 구조 runes·runeUi), HISTORY, conversations 요약, 새 글자면 글꼴.
- [ ] 2. vitest, build, 커밋 "9b-5: 기록", main 에 합치고 push, Actions·사이트 200.
