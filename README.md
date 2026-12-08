# warcraft_usemap_1208 — 보스 레이드 (가칭)

## JIRA

없음 (취미 프로젝트)

## 목적

워크래프트 유즈맵 보스 잡기 맵의 재미를 휴대폰 웹 2D 로. 캐릭터 10명(힘·지능·민첩 특화, 초반형·후반형) 중 하나를 골라 상점에서 소비 아이템을 사고 스테이지 10개의 보스(각 패턴 8개)를 잡는다. 보스별 드랍표, 난이도 easy / hard / expert, 목숨 2개. 솔로가 기본이고 방 코드로 친구와 최대 4명 멀티. 무료 서비스만 쓴다.

## 현재 상태

- 2026-12-08: 엔진 검토(docs/2026-12-08-engine-review.md) → Phaser 4 확정. 전체 설계 docs/2026-12-08-boss-raid-design.md 승인(첫 공개판 캐릭터 3 + 보스 3, 솔로 위주). 1단계 구현 계획 docs/2026-12-08-phase1-plan.md (과제 7개).
- 2026-12-08: 1단계 구현(가지 feat/phase1). 도형 캐릭터 하나(바람 궁수 기본 공격) vs 버섯왕 패턴 8개, 조이스틱·공격 버튼·키보드, 승리·패배·다시 하기, ?perf=1 성능 시험 모드. 시험 30개. 최종 검토 반영 뒤 main 에 합침(로컬). 배포: https://yongbard.github.io/boss-raid/ (공개 레포 https://github.com/yongbard/boss-raid, main push 시 Actions 가 시험·빌드·배포). 남음: 아이폰 13 성능·터치 확인(사용자).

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
│   └── 2026-12-08-phase1-plan.md       1단계(기반·성능 시험) 구현 계획
├── src/                          Vite 루트
│   ├── index.html, main.ts, style.css   화면 시작점, 세로 화면 안내
│   ├── core/                     규칙 (순수 TypeScript, Phaser 모름, *.test.ts 는 vitest 시험)
│   │   ├── types.ts              World·Player·Boss·Hazard·Bullet·Add·Shot·입력·사건
│   │   ├── world.ts              createWorld, step(1/60초 조각): 이동·공격·장판·탄·졸개·승패
│   │   ├── geom.ts               장판 모양 안에 있는지, 투기장 안으로 밀기
│   │   ├── mushroom.ts           버섯왕 패턴 1~8, 체력 구간별 고르기
│   │   ├── clock.ts              실제 프레임 → 조각 수 (한 프레임 최대 0.1초)
│   │   └── rng.ts                시드 난수 (blade_duel 과 같음)
│   ├── data/                     수치만: arena.ts, player.ts, mushroom.ts
│   └── game/                     Phaser 장면
│       ├── ArenaScene.ts         보스전 장면, 카메라, 위쪽 막대, 승리·패배 화면
│       ├── draw.ts               상태 → 도형 (탄은 이미지 400개 돌려 씀)
│       ├── input.ts              조이스틱(왼쪽 절반)·공격 버튼·키보드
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

- 주소 옵션: ?pattern=N (버섯왕 패턴 N 만 반복, 확인용), ?perf=1 (성능 시험: 사람 4, 탄 300, 왼쪽 위에 초당 프레임·가장 긴 프레임·20ms 넘은 프레임 수)
- PC 조작: WASD 또는 방향키 이동, 스페이스 공격
- 앞으로: 방 서버 Cloudflare Durable Objects, 계정 Supabase(jamo-word 프로젝트 공유, raid_ 표)

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\warcraft_usemap_1208
- 서버: 없음
