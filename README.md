# warcraft_usemap_1208 — 보스 레이드 (가칭)

## JIRA

없음 (취미 프로젝트)

## 목적

워크래프트 유즈맵 보스 잡기 맵의 재미를 휴대폰 웹 2D 로. 캐릭터 10명(힘·지능·민첩 특화, 초반형·후반형) 중 하나를 골라 상점에서 소비 아이템을 사고 스테이지 10개의 보스(각 패턴 8개)를 잡는다. 보스별 드랍표, 난이도 easy / hard / expert, 목숨 2개. 솔로가 기본이고 방 코드로 친구와 최대 4명 멀티. 무료 서비스만 쓴다.

## 현재 상태

- 2026-12-08: 엔진 검토(docs/2026-12-08-engine-review.md) → Phaser 4 확정. 전체 설계 docs/2026-12-08-boss-raid-design.md 승인(첫 공개판 캐릭터 3 + 보스 3, 솔로 위주). 1단계 구현 계획 docs/2026-12-08-phase1-plan.md (과제 7개) 검토 대기. 코드 없음.

## 데이터

없음.

## 모델(출처)

없음. 그림은 AI 원화 → 픽셀아트로 다듬기(설계 12절).

## 폴더 구조

```
warcraft_usemap_1208/
├── README.md, HISTORY.md
├── docs/
│   ├── 2026-12-08-engine-review.md     엔진·멀티 서버 검토
│   ├── 2026-12-08-boss-raid-design.md  전체 설계
│   └── 2026-12-08-phase1-plan.md       1단계(기반·성능 시험) 구현 계획
└── conversations/                      대화 기록 ({날짜}.md 요약, raw/ 원문)
```

## 실행

아직 없음. 예정: Phaser 4 + Vite + TypeScript, 방 서버 Cloudflare Durable Objects, 계정 Supabase, 배포 GitHub Pages.

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\warcraft_usemap_1208
- 서버: 없음
