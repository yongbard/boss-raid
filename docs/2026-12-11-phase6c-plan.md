# 6c 아이템 그림 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

Goal: 아이템 25개(상점 11 + 장비 14)마다 Claude 가 그린 SVG 그림을 정비 상점 카드·가방·장비 칸과 전투 아이템 칸에 보인다.

Architecture: 그림은 src/public/art/items/{id}.svg (viewBox 0 0 96 96). src/game/art.ts 에 불러오기·키 함수, 각 장면은 그림이 있으면 이미지, 없으면 지금 첫 글자.

Tech Stack: Phaser 4.2.1 (load.svg), TypeScript, vitest.

Spec: docs/2026-12-11-phase6c-design.md

## Global Constraints

- 그림 파일 경로 src/public/art/items/{id}.svg, id 는 src/data/items.ts SHOP 키와 src/data/equip.ts EQUIP 키 그대로.
- SVG 는 viewBox="0 0 96 96", 외부 참조(이미지·글꼴·스크립트) 없음.
- 물약 액체 색: 체력 빨강, 마나 파랑, 정화 초록, 보호막 금색, 분노 주황. 같은 병 모양.
- 장비 테두리는 등급 색(RARITY.color).
- 그림을 못 받으면 첫 글자 그대로.
- 물약 5개를 먼저 사용자에게 사진으로 보이고 확인받은 뒤 나머지 20개 (Task 1 끝에서 멈춤).

## Review Focus

1. 그림 파일 이름 오타로 한 아이템만 글자로 나옴 → 모든 SHOP·EQUIP 키에 파일이 있다. Task 2 시험.
2. 가방·전투 칸에서 개수(×n)가 그림에 가려짐 → 개수는 그림 위 층(depth 높게), 칸 오른쪽 아래. Task 1 화면 확인.
3. 정비 화면을 다시 열 때(다시 하기) 그림을 또 받아 깜빡임 → 이미 있는 텍스처는 다시 받지 않는다. Task 1 (loadItems 가 textures.exists 확인).
4. 상점 탭 ↔ 장비 탭을 오갈 때 그림이 다른 탭에 남음 → 탭에 따라 보이기/숨기기를 글자와 같이. Task 1 화면 확인.
5. 잘못 만든 SVG(문법 오류)로 그림이 깨짐 → 모든 SVG 가 XML 로 읽히고 viewBox 가 맞다. Task 1 시험.

---

### Task 1: 불러오기, 들어갈 자리, 물약 5개

Files:
- Modify: src/game/art.ts (loadItems, itemKey)
- Create: src/public/art/items/hp.svg, mana.svg, cleanse.svg, shield.svg, rage.svg
- Create: src/game/items.test.ts
- Modify: src/game/CampScene.ts (preload, 상점 카드, 가방, 장비 줄), src/game/ArenaScene.ts (preload), src/game/input.ts (아이템 칸)

Interfaces:
- Produces:
  - itemKey(id: ShopId | EquipId): string → 'item_' + id
  - loadItems(scene: Phaser.Scene, ids: readonly string[]): void — 없는 텍스처만 scene.load.svg(itemKey(id), 'art/items/' + id + '.svg', { width: 96, height: 96 })

- [ ] Step 1: src/game/items.test.ts (node fs 로 파일 읽기)

```ts
test('아이템 SVG 는 모두 XML 로 읽히고 viewBox 0 0 96 96, 외부 참조 없음', ...)
  // src/public/art/items/*.svg 마다: DOMParser 대신 정규식으로 <svg ... viewBox="0 0 96 96"> 와 </svg> 로 끝남, href="http 없음, <script 없음
test('물약 5개 그림이 있다', ...)  // hp mana cleanse shield rage
```

- [ ] Step 2: npx vitest run src/game/items.test.ts → FAIL (파일 없음)
- [ ] Step 3: 물약 SVG 5개 그리기 (같은 병, 액체 색만 다름, 어두운 동그란 바탕). loadItems·itemKey.
- [ ] Step 4: 자리
  - CampScene preload: loadItems(this, [...상점 키, ...장비 키]). ArenaScene preload: loadItems(this, 상점 키).
  - 상점 카드: 첫 글자 label 자리(y + 34)에 그림 52px, 텍스처가 없으면 글자.
  - 가방·전투 칸: 칸 가운데 그림 44px, 개수 ×n 은 오른쪽 아래 작게(그림 위 층). 빈 칸은 번호 그대로.
  - 장비 줄: 줄 왼쪽(x 690)에 그림 48px, 이름·설명 x 666 → 724.
  - 탭 바꿀 때 그림도 글자처럼 보이기/숨기기.
- [ ] Step 5: npx vitest run, npx tsc --noEmit, npx vite build PASS
- [ ] Step 6: Chrome 에서 정비 화면(상점 카드, 가방에 물약), 전투 아이템 칸 사진. 물약 사진을 사용자에게 보이고 멈춤.
- [ ] Step 7: 커밋 "6c-1: 아이템 그림 불러오기·자리, 물약 5개"

### Task 2: 나머지 20개

Files:
- Create: src/public/art/items/{blink, elixirStr, elixirInt, elixirAgi, book, feather, 장비 14개}.svg
- Modify: src/game/items.test.ts

- [ ] Step 1: 시험 추가 → FAIL

```ts
test('모든 상점·장비 아이디에 그림이 있다', ...) // Object.keys(SHOP), Object.keys(EQUIP) 마다 파일 있음
test('장비 그림 테두리는 등급 색', ...) // 장비 SVG 안에 RARITY[EQUIP[id].rarity].color 문자열이 있음
```

- [ ] Step 2: 20개 그리기 (사용자가 물약에서 고치라고 한 것 반영)
- [ ] Step 3: npx vitest run PASS, Chrome 에서 상점 11 카드·장비 탭(시험용으로 장비 6개 넣고) 사진
- [ ] Step 4: 커밋 "6c-2: 아이템 그림 나머지 20개"

### Task 3: 기록, 배포

- [ ] Step 1: README(현재 상태 6c, 폴더 구조 src/public/art/items, items.test.ts), HISTORY, conversations/2026-12-11.md
- [ ] Step 2: 글꼴 다시 만들기(새 글자 있을 때), vitest·tsc·build PASS
- [ ] Step 3: 스스로 다시 읽기 (에이전트 없음), Review Focus 다섯 줄 확인
- [ ] Step 4: 커밋 "6c-3: 기록", main 에 합쳐 push, Actions 성공·사이트 200
