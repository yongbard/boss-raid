# 2d단계 드랍·장비 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:executing-plans (사용자가 "계속"). 단계는 체크박스(- [ ]).

목표: 보스를 잡으면 그 보스의 드랍표에서 장비가 나오고, 장비는 그 판 동안 능력치를 올린다. 캠프에서 장비를 보고 팔 수 있다. 이것으로 2단계(한 판 돌기 솔로)가 끝난다.

구조: 장비 정의와 드랍표는 data/equip.ts, 굴리기·합치기·팔기는 core/equip.ts(순수 함수, 시드 난수). RunState 에 equip(가진 장비 id 목록)을 더하고, playerSpec 이 장비 효과를 더해 PlayerSpec 을 만든다. 장비는 "가지면 낌"(6칸, 따로 끼고 빼기 없음). 새 보스전 규칙은 회피(dodge) 하나뿐이다.

설계: docs/2026-12-08-boss-raid-design.md 7절(드랍 등급), 8.1

## 장비 (설계 8.1 표의 이름을 지키고 효과는 빌더 결정, 수치는 제안)

```
보스      등급   id              이름            효과
버섯왕    일반   sporeCloak      포자 망토        체력 +80
          일반   myceliumRing    균사 반지        초당 체력 회복 +1.5
          희귀   mushroomCrown   버섯 왕관        힘·지능·민첩 +3
          영웅   sporeHeart      포자 심장        체력 +120, 초당 체력 회복 +3
모래 여왕 일반   desertSandals   사막 샌들        이동 속도 +10%
          일반   sandCharm       모래 부적        방어 +4
          희귀   beetleArmor     풍뎅이 갑옷      방어 +6, 체력 +60
          영웅   mirageCloak     신기루 망토      피해를 12% 확률로 피함
          전설   hourglassCrown  모래시계 왕관    재사용 대기 -15%, 힘·지능·민첩 +4
심해 군주 일반   clamShield      조개 방패        방어 +3, 체력 +50
          일반   kelpBelt        해초 허리띠      초당 마나 회복 +1.5
          희귀   inkDagger       먹물 단검        스킬 피해 +12%
          영웅   deepPearl       심해의 진주      초당 마나 회복 +4
          전설   tidalTrident    해일의 삼지창    스킬 피해 +25%
```

## 드랍 규칙

```
굴리기     보스를 잡으면 1개, 30% 로 1개 더. 각각 그 보스 표에서 무게로 고름
무게       일반 40 · 희귀 10 · 영웅 2.5 · 전설 0.5. 희귀 이상은 × 난이도 drop (easy 1, hard 1.5, expert 2). 전설은 expert 만
           → hard 에서 희귀 약 15%, 영웅 약 4% (설계 표와 맞음)
시드       makeRng(stageSeed × 31 + 7): 같은 판·같은 시도면 같은 드랍 (결과에서 바로 저장하므로 새로고침으로 다시 굴릴 수 없음)
겹침·가득  이미 가진 장비이거나 6칸이 차면 그 장비의 판매 가격만큼 골드
팔기       캠프에서 장비 하나를 팔면 판매 가격(일반 40 · 희귀 100 · 영웅 200 · 전설 300) 골드
저장       RunState.equip: 장비 id 배열. 옛 저장은 [] 로, 모르는 id·겹침은 빼고 6개까지만 읽음
```

## 전체 제약

- 2c 제약 그대로. world.ts·mushroom.ts·input.ts·perf.ts·설계 문서는 CRLF, 나머지 LF.
- 장비 효과는 PlayerSpec 으로만 들어간다(보스전 규칙은 dodge 하나만 새로).
- 3스테이지(마지막) 승리에도 드랍은 굴려 결과 화면에 보여 준다(판이 끝나서 쓰지는 못함).
- 작업 가지 feat/phase2d.

## 검토 초점

1. 전설이 expert 아닌 난이도에서 나옴 → Task 1 시험.
2. 같은 장비 두 개, 6칸 넘음 → 골드로 바뀜. Task 1 시험.
3. 망가진 저장의 equip(모르는 id, 문자열 아님, 너무 많음) → 걸러 읽음. Task 1 시험.
4. 장비 효과가 캠프 숫자와 보스전 숫자에서 다름 → 둘 다 playerSpec·runStats 하나로. Task 1 시험.
5. 회피가 보호막·무적보다 먼저 와서 난수를 낭비하거나, 피한 뒤 무적이 안 걸림 → 무적 검사 뒤에 굴리고, 피해도 무적은 걸림. Task 1 시험.

---

### Task 1: 장비 규칙

Files: data/equip.ts(새로), core/equip.ts(새로), core/equip.test.ts(새로), types.ts, stats.ts, run.ts, world.ts, data/difficulty.ts, data/items.ts(RUN.equipSlots), run.test.ts, world.test.ts

- types: EquipMods { str int agi hp armor speed regen manaRegen dmg cd dodge 모두 선택 }, PlayerSpec.dodge?, RunState.equip: EquipId[], last.drops?: EquipId[], last.dropGold?: number.
- equip.ts: equipMods(ids) 합, rollDrops(boss, diff, seed), addDrops(r, ids) → 골드, sellEquip(r, i).
- stats.specOf(c, s, lv, m = {}): 체력·방어·속도·회복·마나 회복·스킬 피해·대기·회피. run.runStats(r) = statsOf + 장비 능력치, playerSpec 이 그것과 장비로.
- run: newRun equip [], winStage 가 굴리고 addDrops, last 에 drops·dropGold. parseSave 가 equip 거름.
- world.damage: 무적 검사 뒤 dodge 굴림.
- 시험: 표 모양(보스마다 일반 2·희귀 1·영웅 1, 여왕·군주 전설 1), 전설은 expert 만(시드 2000개), hard 희귀 이상 비율 15~25%, 같은 시드 같은 드랍, 겹침·가득 → 골드, 팔기, 장비 효과가 spec 에(체력·방어·속도·피해·대기·회피), runStats 에 능력치, 승리하면 drops·equip, parseSave 거르기·옛 저장, 회피(시드 고정으로 피함·무적 걸림·회피 0 이면 rng 안 씀).
- 커밋: feat: 보스 드랍과 장비 (드랍표 3, 장비 효과, 팔기, 회피)

### Task 2: 화면

Files: CampScene.ts, ArenaScene.ts

- 캠프 오른쪽 위 "상점 / 장비 n/6" 두 버튼으로 오른쪽 칸을 바꿈. 장비 칸: 줄마다 이름(등급 색)·효과 글·"팔기 가격" 버튼, 빈 칸은 "[ ]".
- 지난 결과 줄에 얻은 장비(겹쳐서 골드가 됐으면 "+N 골드"). 능력치·체력 숫자는 runStats·playerSpec(장비 포함).
- 보스전 결과 화면 제목 아래에 얻은 장비 이름.
- 크롬: 버섯왕 승리 → 결과에 장비 → 캠프 장비 칸·능력치 오름 → 팔기 → 골드.
- 커밋: feat: 캠프 장비 칸과 팔기, 결과에 얻은 장비

### Task 3: 기록

- README·HISTORY·conversations·projects.xlsx, 설계 8.1 에 위 표 반영. 최종 검토. push 는 묻는다.
