# warcraft_usemap_1208 — 보스 레이드 (가칭)

## JIRA

없음 (취미 프로젝트)

## 목적

워크래프트 유즈맵 보스 잡기 맵의 재미를 휴대폰 웹 2D 로. 캐릭터 10명(힘·지능·민첩 특화, 초반형·후반형) 중 하나를 골라 상점에서 소비 아이템을 사고 스테이지 10개의 보스(각 패턴 8개)를 잡는다. 보스별 드랍표, 난이도 easy / hard / expert, 목숨 2개. 솔로가 기본이고 방 코드로 친구와 최대 4명 멀티. 무료 서비스만 쓴다.

## 현재 상태

- 2026-12-08: 엔진 검토(docs/2026-12-08-engine-review.md) → Phaser 4 확정. 전체 설계 docs/2026-12-08-boss-raid-design.md 승인(첫 공개판 캐릭터 3 + 보스 3, 솔로 위주). 1단계 구현 계획 docs/2026-12-08-phase1-plan.md (과제 7개).
- 2026-12-08: 1단계 구현(가지 feat/phase1). 도형 캐릭터 하나(바람 궁수 기본 공격) vs 버섯왕 패턴 8개, 조이스틱·공격 버튼·키보드, 승리·패배·다시 하기, ?perf=1 성능 시험 모드. 시험 30개. 최종 검토 반영 뒤 main 에 합침(로컬). 배포: https://yongbard.github.io/boss-raid/ (공개 레포 https://github.com/yongbard/boss-raid, main push 시 Actions 가 시험·빌드·배포). 폴드 접은 화면 20ms 넘음 0%, 아이폰 사파리 1.8%.
- 2026-12-08: 2단계를 넷으로 나눔(2a 한 판 뼈대 / 2b 나머지 스킬 / 2c 보스 2·3 / 2d 드랍·장비). 사용자 결정: 기본 공격 없음, 스킬만(저레벨은 Q 하나로). 2a 구현(가지 feat/phase2a, 계획 docs/2026-12-08-phase2a-plan.md): 제목(난이도·캐릭터 3) → 캠프(지난 결과·능력치·Q 레벨·상점 7종·가방) → 투기장(Q 하나, 아이템 4칸) → 3스테이지 클리어 또는 목숨 2개 소진. 캠프에서 로컬 저장·이어 하기. 2·3스테이지 보스는 아직 버섯왕(체력 1.6·2.4배). 시험 61개. 배포됨.
- 2026-12-08: 2b 나머지 스킬(가지 feat/phase2b, 계획 docs/2026-12-08-phase2b-plan.md): 캐릭터마다 W·E·R·지속 효과, 마나(기본 60 + 지능), 캠프에서 Q·W·E·R 분배(R 은 5·10·15레벨), 마나 물약, 보스전 W·E·R 버튼·마나 막대. 보스전 도중 창을 닫으면 다음에 열 때 패배. 캠프 버튼 키움, 보스전 버튼 진하기 설정. 시험 87개. 배포됨.
- 2026-12-08: 2c-1 보스 2 모래 여왕(가지 feat/phase2c, 계획 docs/2026-12-08-phase2c1-plan.md): 스테이지마다 보스를 고르는 틀(core/bosses.ts), 여왕 패턴 8, 2스테이지 = 여왕. 장판 끌림·쫓기, 보스 숨기·순간 이동, 가짜 보스, 모래 폭풍. 시험 105개.
- 2026-12-09: 2c-2 보스 3 심해 군주(가지 feat/phase2c2, 계획 docs/2026-12-08-phase2c2-plan.md): 3스테이지 = 심해 군주(패턴 8: 촉수·먹물·소용돌이·물방울 감옥·전기 뱀장어·해일·밀물·대소용돌이). expert 3구간 패턴 겹치기, expert 분노 시간(240초 뒤 받는 피해 증가), 상점 정화 물약. 첫 공개판 보스 3 완성. 시험 128개. 배포됨.
- 2026-12-09: 2d 드랍·장비(가지 feat/phase2d, 계획 docs/2026-12-09-phase2d-plan.md): 보스를 잡으면 그 보스의 드랍표에서 장비 1개(30% 로 1개 더). 보스 3 × 장비 4 ~ 5(전설은 expert 만), 장비 6칸(가지면 낌), 겹치거나 가득 차면 골드, 캠프 "장비" 칸에서 팔기. 효과는 능력치형 + 신기루 망토 회피. 결과 화면에 얻은 장비. 2단계(한 판 돌기 솔로) 끝. 시험 139개.

## 데이터

없음.

## 모델(출처)

없음. 그림은 AI 원화 → 픽셀아트로 다듬기(설계 12절).

## 폴더 구조

```
warcraft_usemap_1208/
├── README.md, HISTORY.md, package.json, tsconfig.json, vite.config.ts, .gitignore
├── .github/workflows/pages.yml   main push → 시험·빌드 → GitHub Pages
├── docs/
│   ├── 2026-12-08-engine-review.md     엔진·멀티 서버 검토
│   ├── 2026-12-08-boss-raid-design.md  전체 설계
│   ├── 2026-12-08-phase1-plan.md       1단계(기반·성능 시험) 구현 계획
│   ├── 2026-12-08-phase2a-plan.md      2a단계(한 판 뼈대) 구현 계획, 2단계 나누기
│   ├── 2026-12-08-phase2b-plan.md      2b단계(나머지 스킬) 구현 계획
│   ├── 2026-12-08-phase2c1-plan.md     2c-1단계(보스 2 모래 여왕) 구현 계획
│   ├── 2026-12-08-phase2c2-plan.md     2c-2단계(보스 3 심해 군주, expert 겹치기·분노, 정화 물약) 구현 계획
│   └── 2026-12-09-phase2d-plan.md      2d단계(드랍·장비) 구현 계획
├── src/                          Vite 루트
│   ├── index.html, main.ts, style.css   화면 시작점, 세로 화면 안내
│   ├── core/                     규칙 (순수 TypeScript, Phaser 모름, *.test.ts 는 vitest 시험)
│   │   ├── types.ts              World·Player·Boss·Hazard·Bullet·Add·Shot·입력·사건, 능력치·RunState
│   │   ├── world.ts              createWorld, step(1/60초 조각): 이동·Q·W·E·R(막기·반격·철벽·내 장판·유성우·장막·가속·뒤로 뛰기)·마나·기절·아이템·장판·탄·졸개(물방울 감옥)·먹물·분노·승패
│   │   ├── stats.ts              능력치 + 스킬 레벨 → 체력·방어·마나·스킬 값 (PlayerSpec)
│   │   ├── run.ts                한 판 상태: 승패·목숨·골드·경험치·레벨·분배·상점·드랍·장비 능력치(runStats)·저장 형식 검사
│   │   ├── geom.ts               장판 모양 안에 있는지, 투기장 안으로 밀기
│   │   ├── boss.ts               보스 공통: 패턴 고르기(thinkWith), expert 겹치기·구간·안전 원
│   │   ├── bosses.ts             스테이지 boss 이름 → 보스 (BOSSES)
│   │   ├── mushroom.ts           버섯왕 패턴 1~8, 체력 구간별 고르기
│   │   ├── queen.ts              모래 여왕 패턴 1~8
│   │   ├── deep.ts               심해 군주 패턴 1~8
│   │   ├── equip.ts              장비: 드랍 굴리기(시드), 얻기(겹침·가득은 골드), 팔기, 효과 합
│   │   ├── clock.ts              실제 프레임 → 조각 수 (한 프레임 최대 0.1초)
│   │   └── rng.ts                시드 난수 (blade_duel 과 같음)
│   ├── data/                     수치만: arena, player, mushroom, queen, deep, equip(장비 14·등급·드랍 무게), stats(공통 능력치), characters(캐릭터 3·스킬), difficulty(expert 겹치기·분노), stages(스테이지 3·경험치 곡선), items(판 시작 값·아이템·상점)
│   └── game/                     Phaser 장면
│       ├── TitleScene.ts         제목: 난이도·캐릭터 고르기, 시작, 이어 하기
│       ├── CampScene.ts          캠프: 지난 결과, 능력치·스킬 분배, 상점 / 장비(팔기) 칸, 가방, 출발
│       ├── ArenaScene.ts         보스전 장면, 카메라, 위쪽 막대, 승리·패배 → 캠프 / 판 끝·클리어 → 제목
│       ├── ui.ts                 글자 버튼
│       ├── save.ts               로컬 저장 (localStorage, 키 boss-raid-run)
│       ├── settings.ts           보는 사람 설정: 보스전 버튼 진하기 (키 boss-raid-ui-alpha)
│       ├── draw.ts               상태 → 도형 (탄은 이미지 400개 돌려 씀)
│       ├── input.ts              조이스틱(왼쪽 절반)·Q·W·E·R 버튼·아이템 4칸(스킬 위)·키보드
│       ├── perf.ts               ?perf=1 성능 시험 (봇 3, 탄 300, 초당 프레임·가장 긴 프레임)
│       └── frames.ts             프레임 기록 (가장 긴 프레임, 20ms 넘은 수)
├── .superpowers/                 작업 기록 (git 제외)
└── conversations/                대화 기록 ({날짜}.md 요약, raw/ 원문)
```

## 실행

```
npm install
npm run dev         개발 서버 (같은 와이파이 폰에서 Network 주소로 열 수 있음)
npm test            규칙 시험 (vitest)
npm run typecheck   타입 확인
npm run build       dist/ 로 빌드
```

- 주소 옵션(판 없이 바로 투기장): ?boss=queen 또는 ?boss=deep (보스 고르기, 기본 버섯왕), ?pattern=N (그 보스 패턴 N 만 반복, 확인용), ?perf=1 (성능 시험: 사람 4, 탄 300, 왼쪽 위에 초당 프레임·가장 긴 프레임·20ms 넘은 프레임 수)
- PC 조작: 방향키 이동, Q(누르는 동안)·스페이스, W·E·R 스킬, 1 ~ 4 아이템
- 앞으로: 방 서버 Cloudflare Durable Objects, 계정 Supabase(jamo-word 프로젝트 공유, raid_ 표)

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\warcraft_usemap_1208
- 서버: 없음
