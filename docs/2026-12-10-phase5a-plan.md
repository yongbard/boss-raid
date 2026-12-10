# 5a 버섯왕 시험 + 공통 틀 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 superpowers:executing-plans 로 작업 단위마다 진행한다. 단계는 체크 상자(- [ ])로 표시한다.

목표: 사람 모양이 아닌 버섯왕도 3D → 8방향 그림이 되는지 확인하고, 게임이 ?art 깃발 없이 이름별 그림(캐릭터·보스)을 기본으로 쓰게 한다. 궁수 시험을 main 으로 가져온다.

구조: Blender 스크립트를 공통(모델 불러오기·원화 입히기·외곽선·카메라·찍기)과 대상별(뼈대·동작)로 나눈다. 시트는 동작마다 한 장(줄 = 방향, 칸 = 프레임)으로 만들어 폰 텍스처 한계(4096)를 지킨다. 게임은 동작 판단을 순수 함수(src/game/look.ts)로 빼서 시험하고, 그림 불러오기(src/game/art.ts)가 없으면 지금 도형으로 그린다.

기술: Phaser 4 + Vite + TypeScript + vitest, Blender 5.3.1 휴대용, TripoSR(conda env triposr), Pillow(conda env triposr).

설계: docs/2026-12-10-art-design.md (이 계획은 그 6절 1번)

## 전체 제약

- 텍스처 한 장은 가로·세로 4096 픽셀 이하.
- 그림이 없거나 불러오기에 실패해도 도형으로 돌아간다.
- 동작 판단은 세계가 움직였을 때만(화면 100 ~ 240Hz, 세계 60Hz).
- 경고 표시(장판 테두리)는 그림보다 위에 그린다.
- 그림이 바닥에 닿는 넓이 = 판정 원(버섯왕 MUSHROOM.r 70, 사람 PLAYER.r 20).
- 렌더링은 Blender -t 10 (로컬 코어 절반).
- 원화·3D·렌더링 결과는 data/art/{이름}/ (git 제외), 게임용 시트만 src/public/art/.
- Python 은 C:\Users\USER\anaconda3\envs\triposr\python.exe, PYTHONUTF8=1.
- Blender: C:\Users\USER\blender\blender-5.3.1-windows-x64\blender.exe
- md 문서에 인라인 코드·링크 서식 금지. 커밋에 JIRA 번호 금지. push 는 사용자가 "push" 라고 한 뒤에만.

## 검토 때 볼 것

1. 그림 파일이 없거나 깨졌을 때(src/public/art 에서 빼 봄) → 오류 없이 도형으로 그린다. 작업 5 의 확인 단계.
2. 화면이 240Hz 일 때 걷기·대기 깜빡임 → look.test.ts 의 "세계가 안 움직인 장면" 시험.
3. 버섯왕 그림이 그 뒤(화면 위쪽) 장판을 가림 → 장판 테두리를 그림 위 층에 그림. 작업 5 의 확인 단계(스크린숏).
4. 폰 텍스처 한계 → dirs.py 가 4096 넘으면 assert 로 멈춤.
5. 다시 하기(장면 다시 열기) → 이미 불러온 그림은 다시 불러오지 않고, 새 Drawer 가 스프라이트를 새로 만든다. 작업 5 의 확인 단계.

---

### 작업 1: 사용자 — 버섯왕 원화 (다른 작업과 나란히)

- [ ] 사용자에게 아래 문구와 궁수 원화(data/art/archer/front.png)를 Gemini 에 같이 넣어 달라고 한다. 받은 그림은 data/art/mushroom/front.png 로 둔다.

```
첨부한 궁수 그림과 같은 화풍(칠한 판타지 게임 캐릭터 원화, 부드러운 명암, 또렷한 외곽)으로
"버섯왕" 보스를 그려 줘. 커다란 붉은 갓에 흰 점, 굵은 줄기 몸통, 갓 아래 얼굴(눈·입), 짧은 팔과 뭉툭한 발.
정면에서 본 모습 한 장, 몸 전체가 잘리지 않게, 무기·소품 없이, 단색 흰 배경, 그림자·바닥 없이.
```

### 작업 2: Blender 스크립트를 공통·사람으로 나누기

Files:
- Create: src/tools/blend/common.py, src/tools/blend/human.py (rig_anim.py 를 git mv 한 뒤 나눔)
- Move: src/tools/sheet.py, src/tools/render8.py → archive/tools/ (더는 안 씀)
- 브랜치: spike/art-archer 끝에서 art-5a 를 만든다 (git switch -c art-5a)

Interfaces (Produces, common.py):
- args() -> (tsr: Path, art: Path, out: Path, opt: dict[str, str]) — 지금 rig_anim.py 의 인자 읽기
- load(tsr: Path, art: Path) -> SimpleNamespace(obj, me, co, x, y, z, nrm, visible, img_to_mesh, img_ai, ai_uv) — 불러오기·키 2·발 z=0·점 합치기·줄이기·원화 입히기·재질(외곽선 재질 포함). 지금 rig_anim.py 의 "모델"부터 "재질"까지
- split_prop(m, px: list[tuple[float, float]]) -> bpy object | None — 지금의 활 떼어 내기. 떼어 낸 뒤 m 의 co·x·y·z 를 다시 채운다
- outline(obj, thickness: float) — 뒤집힌 껍질 Solidify
- render(root, pose: Callable[[str, float], None], anims: dict[str, int], out: Path, size: int, elev: float, preview: bool) — 장면·빛·카메라·8방향 찍기. camera.json 에 size, groundX, groundY 와 새 값 ppu(렌더링 픽셀 / Blender 1), radius(쉬는 자세 몸의 가로 최대 반지름, Blender 단위)를 쓴다. ortho_scale = max(2.7, 모델 가로·세로 최대 폭 × 1.3)

human.py 는 common 을 import 하고(sys.path 에 자기 폴더를 넣음) 손발 찾기·망토·뼈대·무게·자세(idle·walk·attack)만 가진다. 명령 모양은 그대로:
blender.exe -b -t 10 -P src/tools/blend/human.py -- {TripoSR 폴더} {원화} {out} [--bow ...]

- [ ] 나누기 전 기준: data/art/archer/anim3 (지금 rig_anim.py 결과)
- [ ] 나눈 뒤 같은 명령(--bow 점은 HISTORY 2026-12-09 다듬기 항목과 같음)으로 data/art/archer/anim4 에 찍는다
- [ ] 확인: 192장 모두에서 anim3 과 anim4 의 픽셀 차이 평균이 1(0 ~ 255) 미만. Pillow ImageChops.difference 로 한 줄 스크립트. camera.json 에 ppu, radius 가 있다
- [ ] 커밋: "그림: Blender 스크립트를 공통·사람으로 나눔, 안 쓰는 도구 보관"

### 작업 3: 시트를 동작마다 한 장으로

Files:
- Modify: src/tools/dirs.py, src/tools/showcase.py
- Modify: src/public/art/archer.png → archer_idle.png, archer_walk.png, archer_attack.png + archer.json

Interfaces (Produces):
- {out}_{동작}.png: 줄 = 방향 0 ~ 7, 칸 = 그 동작의 프레임. 모든 동작이 같은 frameWidth·frameHeight·기준점
- {out}.json: { frameWidth, frameHeight, dirs: 8, anims: { 이름: { frames } }, originX, originY }
- dirs.py 옵션: --height H (지금처럼 키) 또는 --r R (camera.json 의 radius × ppu 가 게임 R 픽셀이 되게 줄임). 둘 중 하나만
- 저장 전에 assert 로 각 png 가 4096 이하인지 확인

- [ ] 궁수 시트를 anim4 에서 --height 112 로 다시 만든다. 이전 archer.png 는 git rm
- [ ] showcase.py 를 새 형식으로 고치고 --r 옵션이 있으면 판정 원(반지름 R)을 발 자리에 그린다
- [ ] 확인: showcase.py 로 data/art/archer/showcase.gif 를 다시 만들어 이전 것과 같은 모양인지 본다(Read 로 프레임 몇 장)
- [ ] 커밋: "그림: 시트를 동작마다 한 장으로 (폰 텍스처 4096 한계)"

### 작업 4: 동작 판단을 순수 함수로 (look.ts)

Files:
- Create: src/game/look.ts, src/game/look.test.ts

Interfaces (Produces):
```ts
export interface Look { x: number; y: number; t: number; moving: boolean; act: number; actFrom: number; actUntil: number }
export function newLook(x: number, y: number, t: number, act: number): Look
// 세계가 움직였을 때(t !== l.t)만 moving 을 다시 정한다(0.3 넘게 움직임). act 표시가 바뀌면 actUntil = t + hold, 이미 동작 중이 아니면 actFrom = t
export function updateLook(l: Look, t: number, x: number, y: number, act: number, hold: number): void
export function dir8(dx: number, dy: number): number   // 0 오른쪽, 2 아래, 4 왼쪽, 6 위
// t < actUntil 이고 anims.attack 이 있으면 attack(프레임은 (t - actFrom) × frames / cycle 를 돌림), 아니면 moving 이면 walk(10fps), 아니면 idle(3fps)
export function pick(l: Look, t: number, anims: Record<string, { frames: number }>, cycle: number): { anim: string; frame: number }
```

- [ ] 실패하는 시험을 쓴다 (look.test.ts):
  - '세계가 안 움직인 장면에서는 걷는 중이 그대로다': updateLook(t 0.1, x+4) 뒤 같은 t 로 x 그대로 다시 updateLook → moving true
  - '계속 쏘면 동작을 처음부터 하지 않는다': act 1(t 0) → act 2(t 0.33), hold 0.45 → actFrom 0, actUntil 0.78
  - '쉬었다 쏘면 처음부터': act 1(t 0) → act 2(t 1.0) → actFrom 1.0
  - 'dir8': (1,0)→0, (1,1)→1, (0,1)→2, (-1,0)→4, (0,-1)→6, (1,-1)→7
  - 'pick': 공격 중 attack, frames 6·cycle 0.6 에서 t - actFrom 0.3 → frame 3; 공격 끝나고 moving → walk; 멈춤 → idle
- [ ] 실행: npx vitest run src/game/look.test.ts → FAIL (모듈 없음)
- [ ] look.ts 를 만든다 (지금 draw.ts 의 art() 안 계산을 옮김)
- [ ] 실행: npx vitest run → 모두 PASS
- [ ] 커밋: "그림: 걷기·공격 판단을 순수 함수로 (시험 포함)"

### 작업 5: 게임이 이름별 그림을 기본으로 (사람·보스)

Files:
- Create: src/game/art.ts
- Modify: src/game/draw.ts (ART·?art 지움, art() → 사람·보스 공통 그리기), src/game/ArenaScene.ts (preload·Drawer 생성)

Interfaces:
- Consumes: 작업 3 의 json·png 형식, 작업 4 의 Look·updateLook·dir8·pick
- Produces (art.ts):
```ts
export interface ArtMeta { frameWidth: number; frameHeight: number; dirs: number; anims: Record<string, { frames: number }>; originX: number; originY: number }
export function loadArt(scene: Phaser.Scene, names: string[]): void       // json 키 'art:' + name, 텍스처 키 name + '_' + 동작. 이미 있으면 건너뜀
export function artMeta(scene: Phaser.Scene, name: string): ArtMeta | undefined // 모든 동작 텍스처가 있을 때만
```
- ArenaScene: bossIdOf(data) 로 지금 create 의 보스 고르기를 빼서 preload(this.scene.settings.data)와 create 가 같이 씀. preload 는 loadArt(this, ['archer', 보스 id]).
- Drawer 생성자: new Drawer(scene, boss: BossId) (water 는 boss === 'deep' 으로 안에서)

정할 값:
- 사람: 모두 'archer' 그림. 코드에 "shortcut: 모든 사람을 궁수 그림으로, 5b 에서 캐릭터별로" 주석. act 표시 = p.nextShotAt, hold 0.45, cycle 0.6. 방향은 공격 중이면 보스 쪽, 아니면 p.dirX·dirY.
- 보스: 그림이 있으면 act 표시 = b.nextPatternAt, hold 0.6, cycle 0.6. 방향은 돌진 중(b.charge)이면 돌진 쪽, 아니면 가장 가까운 산 사람 쪽. 돌진으로 움직이면 walk(버섯왕 walk = 돌진 동작). 땅속(hidden)이면 안 그림(지금과 같음).
- 깊이: 스프라이트 depth = 4 + y / 10000 (아래쪽이 앞). 탄 5, 장판 테두리 층 6, 안개 50 은 그대로.
- 장판 테두리 층: graphics 하나를 depth 6 으로 더 두고 hazard(g, w, h, outline) 의 outline 이 true 면 채우기 없이 테두리(2px, alpha 0.9)만 그림. 바닥 층은 지금처럼 채우기+테두리.
- 체력 막대: 그림이 있으면 그림 위끝(y - frameHeight × originY) 위 10px, 없으면 지금 자리.
- 필터 LINEAR, 그림자 타원은 지금처럼(보스는 지름 2r × 0.45 높이).

- [ ] 구현
- [ ] 실행: npm run typecheck && npm test → 모두 PASS
- [ ] 확인(브라우저, http://localhost:5173/?boss=mushroom): 궁수 그림으로 걷기·쏘기, 버섯왕은 아직 원화가 없으면 도형. 콘솔 오류 없음
- [ ] 확인: src/public/art/archer.json 이름을 잠시 바꿔 열어 보고 도형으로 그려지는지, 되돌림
- [ ] 확인: 죽고 "다시 하기" 로 장면을 다시 열어도 그림이 나온다
- [ ] 커밋: "그림: ?art 없이 이름별 그림을 기본으로 (사람·보스, 없으면 도형), 장판 테두리는 그림 위"

### 작업 6: 버섯왕 3D·동작 (작업 1 의 원화가 온 뒤)

Files:
- Create: src/tools/blend/mushroom.py
- Create: src/public/art/mushroom_idle.png, mushroom_walk.png, mushroom_attack.png, mushroom.json

- [ ] TripoSR:
```
HF_HOME=models/hf PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\triposr\python.exe repos/TripoSR/run.py data/art/mushroom/front.png --pretrained-model-name-or-path stabilityai/TripoSR --mc-resolution 384 --bake-texture --texture-resolution 2048 --output-dir data/art/mushroom/tsr
```
- [ ] 확인: 모양이 버섯인지 본다(common.render 로 idle 1장 8방향 미리보기 또는 render 의 preview). 갓·몸통이 뭉개져 알아볼 수 없으면 여기서 멈추고 사용자에게 보여 준 뒤 다시 정한다(설계 6절)
- [ ] mushroom.py: common 으로 불러오고, 뼈는 높이 비율로 root(바닥) → stem(아래 45%) → cap(위). 무게는 높이에 따라 stem·cap 을 부드럽게 섞음. 자세:
  - idle 6: 갓이 숨쉬듯 세로 0.97 ~ 1.03, 좌우 2도 흔들림
  - walk 8 (돌진): 앞으로 12도 숙이고 통통 튐, 갓 출렁임
  - attack 6: 웅크림(갓 세로 0.85, 내려앉음) → 펴며 솟음(1.1, 위로 0.08)
- [ ] 찍기: blender.exe -b -t 10 -P src/tools/blend/mushroom.py -- data/art/mushroom/tsr/0 data/art/mushroom/front.png data/art/mushroom/anim
- [ ] 시트: dirs.py data/art/mushroom/anim --r 70 --out src/public/art/mushroom
- [ ] 확인: showcase.py --r 70 으로 판정 원과 그림 바닥이 맞는지, 늘어나거나 찢어진 곳이 없는지 본다(Read 로 프레임)
- [ ] 확인(브라우저 ?boss=mushroom): 버섯왕이 사람 쪽을 보고, 패턴마다 공격 동작, 돌진 때 돌진 동작. 뒤쪽 장판 테두리가 보인다
- [ ] 커밋: "그림: 버섯왕 (3D 8방향, 대기·돌진·공격)"

### 작업 7: 기록·main 으로

- [ ] README.md: 현재 상태(5a), 폴더 구조(src/tools/blend, archive/tools, src/public/art), 실행(TripoSR·Blender·dirs.py 명령, env triposr). ?art 이야기는 지움
- [ ] HISTORY.md, conversations/2026-12-10.md 덧붙임
- [ ] npm run typecheck && npm test 통과 확인 후 main 으로 병합(git switch main && git merge --no-ff art-5a)
- [ ] 사용자에게 push 할지 묻는다(무엇이 올라가는지: main 의 커밋들, push 하면 GitHub Pages 배포가 돈다)
