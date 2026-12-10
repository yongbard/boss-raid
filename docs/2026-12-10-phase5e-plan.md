# 5e UI 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 superpowers:executing-plans 로 한 과제씩. 단계는 체크박스(- [ ]).

목표: 모든 화면을 워크풍 한 결(돌·나무 틀, 금테, 명조, 금색)로 바꾸고, 일시정지 메뉴(나가기·버튼 진하기·조이스틱 설정)를 넣는다.

구조: src/game/ui.ts 에 글꼴·색·버튼(Btn)·틀(panel)·막대(bar)를 모으고 모든 화면이 그것만 쓴다. 일시정지는 src/game/pause.ts 한 곳에서 전투·정비가 같이 쓴다. 조이스틱 판정은 Phaser 없는 src/game/stick.ts 로 빼서 테스트한다.

기술: Phaser 4.2 (WebGL, Graphics 의 fillGradientStyle), TypeScript, vitest(node 환경), fonttools 4.65 (conda env triposr).

설계: docs/2026-12-10-ui-design.md, 본 그림 docs/2026-12-10-ui-mockup/screens.html, battle.html(A 쪽).

## 지킬 것 (모든 과제)

- 누르는 버튼은 게임 좌표(1280×720)로 높이 또는 지름 56 이상. 전투 조작 버튼(input.ts 의 BTN, SKILL_BTN, ITEM_BTN)은 자리·크기 그대로.
- 글꼴 파일 300KB 이하, Gowun Batang 700 한 벌, woff.
- src/game 안의 글자는 모두 ui.ts 의 FONT 로. 끝나면 ui.ts 밖에 scene.add.text 가 없다(perf.ts 는 개발용이라 예외).
- 색 값은 설계 4.1 의 표 그대로.
- 파일은 LF. Python 으로 쓸 때 write_text 말고 write_bytes. md 문서에 인라인 코드·링크 서식 금지.
- 커밋 메시지에 JIRA 번호 없음, 끝에 Co-Authored-By 줄. push 는 사용자가 "push" 할 때만.
- 테스트: npx vitest run (지금 176개). 타입: npx tsc --noEmit. 화면 확인: Chrome 에서 localhost:5173 (vite 가 이미 떠 있음).

## 놓치기 쉬운 것 (Review Focus)

1. 일시정지 메뉴를 누른 손가락이 조이스틱도 시작한다(input.ts 는 장면 전체의 pointerdown 을 받음). 메뉴가 열려 있는 동안 Controls 는 입력을 무시해야 한다 → 과제 3 의 확인.
2. 혼자 전투에서 메뉴를 연 채 창을 닫거나 나가기 → 다음 이어 하기에서 ♥ 하나가 줄어 있어야 한다(지금 fighting 규칙). 나가기가 saveRun 으로 fighting 을 false 로 덮으면 안 된다 → 과제 3 의 확인.
3. 같이 하기에서 메뉴를 연 사람의 게임 시간이 멈추면 방장 보스·통신이 어긋난다. 멀티에서는 update 를 절대 건너뛰지 않는다 → 과제 3 의 확인.
4. 글꼴이 오기 전에 Phaser Text 가 그려지면 시스템 글꼴로 굳는다(Text 는 처음 그릴 때 캔버스에 찍음) → 과제 1 은 글꼴을 다 받은 뒤 new Phaser.Game.
5. 새로 쓴 글자(설명 문구 등)가 줄인 글꼴에 없으면 그 글자만 다른 글꼴로 나온다 → 과제마다 글자를 더했으면 글꼴을 다시 만들고, 마지막 과제에서 한 번 더.

---

### Task 1: 글꼴과 공통 틀 (ui.ts)

파일
- 만듦: src/tools/font_subset.py, src/public/fonts/gowun-batang-700.woff, src/public/fonts/OFL.txt
- 고침: src/game/ui.ts, src/main.ts, src/style.css, src/game/TitleScene.ts, src/game/RoomScene.ts, src/game/CampScene.ts, src/game/ArenaScene.ts, src/game/input.ts, README.md(실행에 글꼴 명령)
- 원본(커밋 안 함): data/fonts/GowunBatang-Bold.ttf, data/fonts/OFL.txt (data/ 는 .gitignore 에 있음)

인터페이스 (뒤 과제가 씀)
- FONT: string = "'Gowun Batang', serif"
- COLOR = { gold: '#f2d98c', muted: '#b9a678', warn: '#ff8a70', heart: '#ff6b5a', dark: '#2a1606' }
- type BtnKind = 'wood' | 'gold' | 'red'
- class Btn extends Phaser.GameObjects.Container — setText(s: string): this, setKind(k: BtnKind): this, setEnabled(on: boolean): this. 크기는 글자 + 여백, 단 opts.w/opts.h 가 있으면 그 크기. 높이 최소 56. 누르면 80ms 어두워지고 2px 내려앉음. onClick 은 지금처럼 pointerdown 에서.
- button(scene, x, y, text, onClick, size = 26, kind: BtnKind = 'wood', opts?: { w?: number; h?: number }): Btn — 지금 이름·인자 순서 유지.
- label(scene, x, y, text, size = 24, color = COLOR.gold): Phaser.GameObjects.Text — FONT, 검은 그림자(2px).
- panel(scene, x, y, w, h): Phaser.GameObjects.Graphics — 왼쪽 위 기준. 틀 바탕 그라데이션, 금테 3, 안쪽 어두운 줄 2, 그림자. scrollFactor 0.
- bar(g: Phaser.GameObjects.Graphics, x, y, w, h, frac: number, top: number, bottom: number): void — 금테 2 + 어두운 바탕 + 위→아래 그라데이션 채움. frac 은 0~1 로 자름.

- [ ] 1. 원본 받기: Google 공식 저장소에서 GowunBatang-Bold.ttf 와 OFL.txt 를 data/fonts 에 받는다.
```
curl -L -o data/fonts/GowunBatang-Bold.ttf https://github.com/google/fonts/raw/main/ofl/gowunbatang/GowunBatang-Bold.ttf
curl -L -o data/fonts/OFL.txt https://github.com/google/fonts/raw/main/ofl/gowunbatang/OFL.txt
```
  확인: ttf 가 수 MB, file 명령이 TrueType 라고 함.

- [ ] 2. src/tools/font_subset.py 작성. 쓰임: python src/tools/font_subset.py (인자 없음). 하는 일:
  - src 아래 .ts 와 index.html 의 글자를 모두 모은다(한글 음절 AC00~D7A3 만) + ASCII 20~7E + 기호 ♥★◀▶❚◉×·—…→↓ + 공백.
  - fontTools.subset 으로 data/fonts/GowunBatang-Bold.ttf 를 그 글자만 담아 flavor='woff' 로 src/public/fonts/gowun-batang-700.woff 에 쓴다. OFL.txt 를 src/public/fonts 로 복사.
  - 스스로 확인: 모은 글자 중 원본 cmap 에 없는 것을 출력하고, 결과 파일이 300KB 를 넘으면 assert 로 멈춘다. 글자 수와 크기를 출력.
- [ ] 3. 실행: PYTHONUTF8=1 C:/Users/USER/anaconda3/envs/triposr/python.exe src/tools/font_subset.py → "없는 글자" 가 비어 있고 크기 300KB 이하.
- [ ] 4. src/style.css 에 @font-face (family 'Gowun Batang', weight 700, src url(fonts/gowun-batang-700.woff)). src/main.ts 는 document.fonts.load('700 24px "Gowun Batang"') 를 기다린 뒤(최대 3초, 실패해도 진행) new Phaser.Game.
- [ ] 5. ui.ts 를 위 인터페이스로 다시 쓴다. BTN_COLOR, BTN_ON 은 없앤다.
- [ ] 6. 부르는 곳 고치기: setBackgroundColor(BTN_ON/BTN_COLOR) → setKind('gold'/'wood'), setPadding → opts.w/h, setAlign 은 지움(Btn 글자는 가운데), disableInteractive → setEnabled(false). ArenaScene 의 add.text 5곳과 input.ts 의 text() 는 FONT 를 쓰게(ArenaScene 은 label 로). 가장 중요한 버튼은 kind 'gold': 시작, 출발, 준비, 방 만들기, 결과 화면의 다음 버튼. 나가기 버튼은 'red'.
- [ ] 7. 확인: npx tsc --noEmit 오류 0, npx vitest run 176 통과, grep 으로 ui.ts·perf.ts 밖에 add.text 없음. Chrome 에서 제목·정비·전투 화면이 명조·나무 버튼으로 나오고 새로고침 첫 화면부터 명조인지(Network 에서 woff 한 번).
- [ ] 8. README "실행"에 글꼴 다시 만들기 명령, "폴더 구조"에 src/public/fonts 와 src/tools/font_subset.py. 커밋 "5e-1: 명조 글꼴(쓰는 글자만), 공통 버튼·틀".

### Task 2: 조이스틱 설정과 고정 조이스틱

파일
- 만듦: src/game/stick.ts, src/game/stick.test.ts
- 고침: src/game/settings.ts, src/game/input.ts

인터페이스
- settings.ts: type StickMode = 'float' | 'fixed'; stickMode(): StickMode (기본 'float', 저장 키 'boss-raid-stick', 저장이 막히면 기본); setStickMode(m: StickMode): void
- stick.ts: STICK_R = 90; STICK_HOME = { x: 200, y: 560 }; stickStart(mode: StickMode, x: number, y: number): { x: number; y: number } | null — 떠다님이면 x < 640 일 때 그 자리, 고정이면 STICK_HOME 에서 STICK_R × 1.6 안일 때 STICK_HOME, 아니면 null.
- input.ts: Controls 에 setAlpha(a: number): void, setBlocked(on: boolean): void 추가 (과제 3 이 씀). blocked 이면 read() 가 이동 0·Q 없음·cast/item 없음을 돌려주고 pointerdown 을 무시한다.

- [ ] 1. stick.test.ts 작성
```ts
test('떠다님: 왼쪽 절반은 누른 자리, 오른쪽 절반은 없음', () => {
  expect(stickStart('float', 300, 400)).toEqual({ x: 300, y: 400 });
  expect(stickStart('float', 700, 400)).toBeNull();
});
test('고정: 기본 자리 둘레(반지름 144)만, 시작점은 늘 기본 자리', () => {
  expect(stickStart('fixed', 200 + 140, 560)).toEqual({ x: 200, y: 560 });
  expect(stickStart('fixed', 200 + 150, 560)).toBeNull();
  expect(stickStart('fixed', 500, 200)).toBeNull();
});
test('설정: 저장소가 없으면 떠다님, 바꾸면 기억', () => { /* globalThis.localStorage 를 Map 으로 흉내 내고 지우고 확인 */ });
```
- [ ] 2. npx vitest run src/game/stick.test.ts → 없는 모듈로 실패.
- [ ] 3. stick.ts, settings.ts 구현. input.ts 의 STICK_R 은 stick.ts 것을 쓰고, pointerdown 의 조이스틱 조건을 stickStart(stickMode(), p.x, p.y) 로 바꾼다(모드는 Controls 를 만들 때 한 번 읽고, setStickMode 뒤에는 과제 3 이 다시 읽게 setMode 로 넘김 — 또는 매번 stickMode() 를 읽어도 됨, 둘 중 짧은 쪽).
- [ ] 4. input.ts draw: 손을 떼고 있을 때도 STICK_HOME 에 흐린 조이스틱(바탕 원 + 손잡이, 금빛 #c9a35a, 지금 진하기 × 0.5). 누르고 있으면 지금처럼 그 자리.
- [ ] 5. 확인: vitest 전체 통과. Chrome 에서 ?pattern=1 로 고정 모드(콘솔에서 localStorage.setItem('boss-raid-stick','fixed') 후 새로고침) — 기본 자리 근처만 움직이고 먼 곳은 안 움직임.
- [ ] 6. 커밋 "5e-2: 조이스틱 떠다님/고정 설정, 손 뗐을 때도 흐리게".

### Task 3: 일시정지 메뉴

파일
- 만듦: src/game/pause.ts
- 고침: src/game/ArenaScene.ts, src/game/CampScene.ts (정비 화면의 버튼 진하기 버튼은 지움)

인터페이스
- pause.ts: class PauseMenu — constructor(scene: Phaser.Scene, opts: { shared: boolean; host: boolean; onExit: () => void; confirm: string | null; onToggle?: (open: boolean) => void; onAlpha?: (a: number) => void; onStick?: (m: StickMode) => void }). 오른쪽 위 (1236, 44) 에 ❚❚ 버튼(64×64, wood)을 만들고, PC 의 Esc 로도 연다. open(), close(), isOpen: boolean.
  - confirm 이 null 이면 나가기를 누르는 즉시 onExit. 아니면 확인 창(그 글 + [나가기](red) [취소]).
  - shared 이면 제목 아래 "같이 하기 중에는 게임이 멈추지 않습니다".
  - 깊이 400 이상(결과 화면 200, 끊김 300 보다 위). 뒤를 검정 60% 로 덮고, 덮개가 아래 장면으로 가는 누름을 막는다.
- 확인 글 (설계 4.3 그대로)
  - 혼자 전투: "나가면 이번 보스전은\n패배 (♥ 하나 잃음)입니다"
  - 같이 하기: "방에서 나갑니다" + 방장이면 "\n방이 모두에게 끝납니다"
  - 혼자 정비: null

- [ ] 1. pause.ts 작성: 계속하기(gold), 설정 칸(버튼 진하기 ◀ 값 ▶ — nextUiAlpha 를 쓰되 ◀ 는 반대 방향이 필요하면 settings.ts 에 prevUiAlpha 추가; 조이스틱 떠다님 | 고정 두 칸, 고른 쪽 gold), 나가기(red). 본 그림 screens.html 1번의 자리.
- [ ] 2. ArenaScene: 구경이 아니면 PauseMenu 를 만든다. onToggle(open) → controls.setBlocked(open), 혼자면 this.paused = open. update 에서 혼자이고 paused 이면 advanceFrame·step 을 건너뛴다(그리기는 함). 멀티면 절대 건너뛰지 않는다. onAlpha → controls.setAlpha. 결과 화면이 뜨면(showResult) ❚❚ 를 숨긴다.
  - 혼자 onExit: scene.start('title') 만. saveRun 을 부르지 않는다(저장된 fighting=true 가 다음 이어 하기에서 패배로 정리됨).
  - 멀티 onExit: session.net.close() 후 scene.start('title').
  - ?perf, ?pattern 으로 바로 들어온 판(run 없음)도 메뉴는 있고 나가기는 확인 없이 제목으로.
- [ ] 3. CampScene: 위 띠 오른쪽에 PauseMenu(confirm 은 혼자면 null, 멀티면 위 글). 혼자 onExit: scene.start('title'). 멀티: net.close() 후 제목. 정비 화면 아래의 버튼 진하기 버튼을 지운다. 목숨 0 구경 화면에도 메뉴(나가기만 쓸모 있음).
- [ ] 4. 확인 (Chrome)
  - 혼자 ?pattern 이 아닌 보통 판: 메뉴 열면 보스·탄 멈춤, 닫으면 이어짐. 메뉴 버튼을 누른 손가락으로 조이스틱이 생기지 않음(Review Focus 1).
  - 혼자 전투 나가기 → 확인 → 제목 → 이어 하기: ♥ 하나 줄어 있음(Review Focus 2).
  - 같이 하기(창 둘, 하나는 ?room=코드): 방장 창에서 메뉴를 열어도 손님 창의 보스가 계속 움직임(Review Focus 3). 손님이 나가면 방장 화면에서 그 사람이 죽은 것으로.
  - 정비에서 나가기 → 제목, 이어 하기로 같은 상태.
  - Esc 로 열고 닫힘. 버튼 진하기·조이스틱을 바꾸고 닫으면 바로 반영.
- [ ] 5. vitest·tsc 통과. 커밋 "5e-3: 일시정지 메뉴 (계속·버튼 진하기·조이스틱·나가기)".

### Task 4: 전투 화면

파일: 고침 src/game/ArenaScene.ts (drawHud, create 의 HUD 부분), src/game/input.ts (draw 의 겉모습)

인터페이스: 과제 1 의 bar, label, panel, FONT. 초상화는 그 캐릭터의 idle 시트에서 정면(dir8(0, 1) 방향) 첫 칸.

- [ ] 1. 왼쪽 위 (설계 4.2): 초상화 동그라미 지름 84 금테 (58, 56) 가운데 — 그림이 없으면(도형 판) 캐릭터 이름 첫 글자. 체력바 (108, 24, 250×20) 초록 #7ee07a→#2f8a2c, 마나바 (108, 50, 250×13) #7aaef0→#2c4f9a(마나 없는 캐릭터는 안 그림), 그 아래 "Lv n  ♥ ♥" (♥ 는 COLOR.heart).
  - 초상화 마스크는 Graphics 원으로 setMask(createGeometryMask). 마스크가 Phaser 4 에서 말썽이면 원 안에 그림을 작게 놓고 금테만 위에 그려도 됨.
- [ ] 2. 위 가운데: 보스 이름 label 28 (640, 8) 가운데 → 보스 체력바 (380, 46, 520×24) #f0604a→#8a1c10 → 분노 글 (640, 84) COLOR.warn 18. 구경 중 글은 (640, 110).
- [ ] 3. input.ts draw: Q 는 붉은 동그라미(#a83a24→#3a0d06 느낌을 단색 두 겹으로) + 금테 4, W·E·R·아이템은 나무 동그라미 + 금테. 안의 글자: Q 는 기술 이름(예 "관통 화살"), W·E·R 은 기술 이름을 두 줄로(공백에서 나눔, 공백 없으면 그대로), 오른쪽 아래 구석에 키 글자 15. 대기 부채꼴·마나 부족 파랑·안 배움 흐림은 지금 규칙 그대로. 기술 이름은 Controls 를 만들 때 넘긴다: new Controls(scene, names: Record<'q'|'w'|'e'|'r', string>).
- [ ] 4. 확인: Chrome 에서 세 캐릭터 × 버섯왕 한 번씩(?boss 가 아닌 보통 판), 본 그림 battle.html A 와 비교. 보스 그림이 이름을 가리지 않음. 경고 표시가 위 HUD 에 더 가려지지 않음(위 띠 높이 100 안). ?perf=1 에서 프레임이 전과 같은 수준(20ms 넘는 프레임 비율).
- [ ] 5. 커밋 "5e-4: 전투 화면 HUD·조작 버튼 워크풍".

### Task 5: 정비 화면

파일: 고침 src/game/CampScene.ts, src/data/items.ts (SHOP 에 text 추가), src/data/difficulty.ts (과제 6 과 같이 해도 됨)

인터페이스
- SHOP: Record<ShopId, { name: string; price: number; text: string }>. 설명은 ITEM 값에서 만든다:
```
hp       최대 체력의 40% 회복
mana     최대 마나의 50% 회복
cleanse  느림·끌림·먹물·감옥을 풀고 3초 동안 막음
shield   3초 동안 모든 피해를 막음
rage     30초 동안 피해 ×1.25
blink    보던 쪽으로 180 순간이동
elixir*  힘(지능·민첩) +2, 바로 적용
book     경험 +100
feather  목숨 +1 (스테이지마다 1개)
```
  숫자는 ITEM 에서 템플릿으로 넣는다(값이 바뀌면 같이 바뀌게). 정화·순간이동의 실제 동작은 src/core 의 아이템 처리를 읽고 맞춘다.

- [ ] 1. 배치는 screens.html 2번 그대로: 위 띠 panel(12, 10, 1256, 60), 왼쪽 panel(12, 82, 620, 540), 오른쪽 panel(644, 82, 624, 540), 아래 가방·출발.
  - 위 띠: "스테이지 n / 3 · {난이도 이름}", 지난 결과 또는 다음 보스, ♥, "◉ 골드", ❚❚(과제 3).
  - 왼쪽: 초상화(과제 4 와 같은 방법) + 이름 Lv + 경험 막대(bar) / 능력치 칸(힘·지능·민첩, 주 능력치 ★, + 는 gold 56×56) + 옆 칸 체력·방어·마나·초당 / 스킬 4 동그라미(지름 64, 배운 것은 진하게, 단계는 점 다섯, + 는 gold 56×56, R 잠김이면 "n레벨부터") / 지속 효과 한 줄(muted).
  - 스킬 줄의 피해·대기·마나(지금 skillLine)는 동그라미를 누르면 설명 띠(아래 2)에 보여 준다.
  - 오른쪽: 탭 상점 | 장비 n/6. 상점 카드 4열(140×120 안팎), 동그라미 + 이름 + "◉ 가격". 돈이 모자라면 흐림.
  - 카드를 누르면 골라짐(금빛 테두리) + 오른쪽 칸 아래 띠(높이 64)에 "이름 — 설명" 과 사기 버튼(gold, "◉ 가격", 높이 56). 사기를 누를 때마다 하나 삼, 못 사면 이유(WHY)를 띠에.
  - 장비 탭: 6줄 카드(이름 등급 색, 설명 muted, 팔기 버튼 높이 56). 새것은 ★. 팔기 두 번 빨리 누름 막기(sellLock)는 그대로.
  - 아래: "가방" + 동그라미 4(지름 58, 아이템 첫 글자 ×개수, 빈 칸은 번호 흐리게) / 출발 ▶(gold 228×72) 또는 준비.
- [ ] 2. 띠 하나(설명·알림 겸용): 장비를 얻었거나 판 금액 알림도 여기로(지금 msg).
- [ ] 3. 글자를 더했으므로 font_subset.py 다시 실행, 없는 글자 0.
- [ ] 4. 확인: Chrome 에서 혼자 판 정비 화면을 screens.html 2번과 비교. 사기·팔기·능력치·스킬 찍기가 전처럼 되고 저장됨(새로고침 후 이어 하기). 같이 하기 정비(준비 → 준비함). 버튼 높이 56 이상(Chrome 콘솔에서 Btn 크기 확인하거나 눈으로).
- [ ] 5. vitest·tsc 통과. 커밋 "5e-5: 정비 화면 칸·카드 배치, 아이템 설명".

### Task 6: 제목 화면과 난이도 이름

파일: 고침 src/game/TitleScene.ts, src/data/difficulty.ts, src/game/RoomScene.ts(난이도 글자만)

- [ ] 1. DIFFICULTY 의 name 을 쉬움, 어려움, 전문가로. 화면에 난이도를 쓰는 곳(제목 버튼, 방 버튼·글, 정비 위 띠)은 키 대신 DIFFICULTY[d].name. 저장·통신은 키 그대로.
- [ ] 2. TitleScene.preload: 세 캐릭터 idle 시트(loadArt)와 floor_mushroom. 배경은 바닥 그림 1400 크기를 가운데에 + 가장자리로 갈수록 어두운 덮개(가운데 35% → 가장자리 85% 검정, 동심 원 몇 겹으로 충분).
- [ ] 3. 배치는 screens.html 3번: 제목 label 84 (640, 40), 난이도 이어 붙인 버튼 셋 150×56, 캐릭터 카드 3장(panel 250×270, 정면 대기 그림, 이름, "주 능력치 · 시기 · Q 이름" muted) — 카드 전체가 누르는 곳, 고른 카드는 금빛 테두리, 아래 이어 하기 | 시작(gold 260×76) | 같이 하기. 저장이 없으면 이어 하기 없이 둘을 가운데로.
- [ ] 4. 확인: Chrome 에서 screens.html 3번과 비교, 고르기·시작·이어 하기·같이 하기 동작, ?room=코드 링크로 바로 방에 들어가는 것 그대로. 글꼴 다시 만들기(없는 글자 0).
- [ ] 5. vitest(난이도 키를 쓰는 테스트가 그대로 통과)·tsc. 커밋 "5e-6: 제목 화면(바닥 그림·캐릭터 카드), 난이도 이름 한글".

### Task 7: 나머지 화면, 마무리, 기록

파일: 고침 src/game/RoomScene.ts, src/game/ArenaScene.ts(showResult, 끊김 화면), src/game/CampScene.ts(end, 구경), README.md, HISTORY.md, conversations/2026-12-10.md

- [ ] 1. 방 화면·결과 화면·끊김·판 끝 화면: 배치는 그대로, 가운데 내용을 panel 로 감싸고 제목 글은 label(크게, 승리는 COLOR.gold, 패배는 COLOR.heart). 방의 나가기 버튼은 red.
- [ ] 2. font_subset.py 마지막 실행, 없는 글자 0, 300KB 이하.
- [ ] 3. 전체 확인: vitest 176 + 새 테스트 통과, tsc 0, npm run build 성공(dist 에 fonts/gowun-batang-700.woff 포함). Chrome 에서 설계 6절의 목록을 한 번씩. 폰 확인은 사용자 몫으로 남김.
- [ ] 4. README(현재 상태 5e, 폴더 구조, 실행), HISTORY(5e 항목: 시각, 한 일, 글꼴 크기, 결과 파일), conversations/2026-12-10.md(결정·결과). 커밋 "5e-7: 방·결과 화면 틀, 기록".
