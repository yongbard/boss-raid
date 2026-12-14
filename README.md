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
- 2026-12-09: 2d 드랍·장비(가지 feat/phase2d, 계획 docs/2026-12-09-phase2d-plan.md): 보스를 잡으면 그 보스의 드랍표에서 장비 1개(30% 로 1개 더). 보스 3 × 장비 4 ~ 5(전설은 expert 만), 장비 6칸(가지면 낌), 겹치거나 가득 차면 골드, 캠프 "장비" 칸에서 팔기. 효과는 능력치형 + 신기루 망토 회피. 결과 화면에 얻은 장비. 2단계(한 판 돌기 솔로) 끝. 시험 141개. 배포됨.
- 2026-12-09: 3a 멀티 한 판(가지 feat/phase3a, 계획 docs/2026-12-09-phase3a-plan.md): 제목 "같이 하기" → 방 만들기(코드 5자리, 링크 보내기) / 코드로 들어가기, 최대 4명, 각자 캐릭터, 방장 난이도. 1스테이지부터 같이, 이기면 각자 캠프 → 모두 준비하면 다음 스테이지. 방장 폰이 보스를 돌리고 각자 자기 캐릭터만 계산(초당 15번 주고받음), 다른 사람 공격은 보이기만. 목숨은 사람마다(팀이 이기면 죽은 사람도 다음 스테이지, 전멸 때 목숨 0 이면 구경). 방 서버 Cloudflare Durable Object(boss-raid). 보스전 중 화면이 10초 가려지면 연결을 끊음(죽은 것으로). 멀티는 저장 안 함. 시험 167개. 배포됨(서버 + 화면).
- 2026-12-10: 5단계 그림 설계(docs/2026-12-10-art-design.md): 싸움 화면의 모든 것을 그림으로, 모양 있는 것은 Gemini 원화 → TripoSR 3D → Blender 뼈대·동작 → 35도 위 정사영 8방향, 경고 표시만 코드. 순서 5a ~ 5d. 5a(가지 art-5a, 계획 docs/2026-12-10-phase5a-plan.md): 버섯왕 3D(대기·돌진·공격), 궁수 그림(모든 사람이 궁수 그림, 캐릭터별은 5b), ?art 없이 기본으로 그림(없으면 도형), 장판 테두리는 그림 위. 시험 173개.
- 2026-12-10: 5b 캐릭터 그림(가지 art-5b): 수문장·점성술사 3D, 세 캐릭터 모두 기술·쓰러짐 동작. 사람마다 자기 캐릭터 그림(같이 하기는 자리마다 고른 캐릭터). 다른 사람의 공격·기술 동작은 아직 안 보임(쏜 시각·쿨타임을 주고받지 않음). 시험 176개.
- 2026-12-10: 5c 보스 나머지 그림(가지 art-5b): 모래 여왕(신기루 가짜도 같은 그림), 심해 군주(촉수 8), 꼬마 버섯, 풍뎅이(모래 여왕 탄), 화살·별똥(쏜 사람 캐릭터로). 물방울 감옥·포자는 코드 그대로. 보스 시트가 커서(여왕·군주 합 12MB) 5d 에서 줄여야 함.
- 2026-12-10: 5d(가지 art-5d): 투기장 바닥 그림 3(보스마다), 그림을 png → webp(화질 85, 눈으로 차이 없음)로 바꿔 26MB → 7.9MB(혼자 한 판 약 3MB), 경고 표시에 어두운 테두리(어느 바닥에서도 보이게), 모래 늪 색을 진하게. 폰에서 프레임·불러오기는 아직 확인 못 함.
- 2026-12-10: 5e UI(가지 ui-5e, 설계 docs/2026-12-10-ui-design.md, 본 그림 docs/2026-12-10-ui-mockup/, 계획 docs/2026-12-10-phase5e-plan.md): 모든 화면을 워크풍(나무 틀·금테·명조 Gowun Batang, 쓰는 글자만 92KB)으로. 전투·정비 오른쪽 위 일시정지 메뉴(계속·버튼 진하기·조이스틱 떠다님/고정·나가기, 같이 하기는 멈추지 않음, 보스전 중 나가기는 패배). 전투 HUD 초상화·틀 있는 막대·보스 이름 위, 정비 화면 칸·카드(카드 골라 사기, 아이템 설명), 제목 바닥 그림·캐릭터 카드, 난이도 이름 쉬움·어려움·전문가. 시험 179개. 폰 확인은 아직.
- 2026-12-10: 6a 캐릭 전투(가지 combat-6a, 설계 docs/2026-12-10-phase6a-design.md, 계획 docs/2026-12-10-phase6a-plan.md): 하드코어 피해 등급(작음 67·보통 156·절반 280·즉사, 기본 궁수가 보통 4대째에 죽음, src/data/hit.ts), 난이도 이름 쉬움·보통·전문가. Q 는 한 번 누르면 한 번·마나 사용. 스킬 재구성(Q 기본 + 보조 1 + 공격 2 + 패시브): 수문장 방패 강타·방패 돌진·대지 가르기·심판의 일격·강철 피부, 점성술사 E 별걸음, 궁수 W 폭발 화살. 조준 자동/실제(버튼 끌기·바닥 미리보기·되돌리면 취소, PC 는 마우스), 이동 260·맞으면 밀려남·기울기·먼지·흔들림. 캐릭 카드에서 초반·후반 뺌. 마나 기본 회복 10. 시험 197개. 폰 확인은 아직. 다음: 6b 보스(꼬마 버섯 빼기·패턴 차별화·즉사 패턴·연출), 6c 아이템 그림.
- 2026-12-11: 6b 보스(가지 boss-6b, 설계 docs/2026-12-11-phase6b-design.md, 계획 docs/2026-12-11-phase6b-plan.md): 보스마다 성격(버섯왕 독 장판이 쌓임, 모래 여왕 숨었다 솟음, 심해 군주 가로지르는 선·물). 즉사 셋을 다르게: 숲의 분노(안전 원 그대로), 매장(땅속에서 쫓아와 세 번 솟음, 계속 움직이면 삶), 해일(틈 둘 있는 물 벽이 두 방향). 꼬마 버섯 → 포자 비(그림자 예고, 독 장판). 패턴마다 쿨타임, 3구간에 들어가면 즉사 먼저, 겹침은 보통 3구간·전문가 2구간부터, 쉬는 시간 0.6 ~ 0.8초. 연출: 예고는 안에서 차오름·보스 색·즉사 빨강 깜빡임, 뿌리·모래 기둥·솟음·촉수·번개·물 벽·포자 덩어리를 도형으로(src/game/fx.ts), 큰 패턴이 가까이 터지면 흔들림. 시험 215개. 폰 확인은 아직. 다음: 6c 아이템 그림.
- 2026-12-11: 6c 아이템 그림(가지 items-6c, 설계 docs/2026-12-11-phase6c-design.md, 계획 docs/2026-12-11-phase6c-plan.md): 상점 11 + 장비 14 = 25개를 Claude 가 SVG 로 그림(src/public/art/items/{아이디}.svg, 어두운 동그란 바탕). 물약은 같은 병에 액체 색(체력 빨강·마나 파랑·정화 초록·보호막 금색·분노 주황), 비약은 색 결정, 장비 테두리는 등급 색. 정비 상점 카드·가방·장비 줄, 전투 아이템 칸에 그림(개수 ×n 은 오른쪽 아래), 그림을 못 받으면 첫 글자. 결과 화면은 그대로. 시험 219개. 폰 확인은 아직.
- 2026-12-11: 7단계 전투 화면 다듬기(가지 effects-7, 설계 docs/2026-12-11-phase7-design.md, 계획 docs/2026-12-11-phase7-plan.md): 모바일 게임처럼. 장판은 흰 SVG 그림(src/public/art/fx/)에 색을 입혀 이미지로: 보스 피해는 빨강, 즉사 진홍 깜빡임 + 해골, 느림 보라·끌림 모래/물·바람 연노랑·먹물 남보라, 안전 원 초록, 내 스킬 청록(src/game/tone.ts). 원은 밝은 테두리 + 가운데서 차오름, 사각형은 테두리 일정(NineSlice) + 흐르는 화살, 다 차기 0.3초 전 깜빡임, 터질 때 번쩍임 + 빛나는 금 자국. 캐릭터는 장판 위, 발밑 고리(나 초록·같은 편 파랑), 1.2배(판정 그대로), 흰 테두리 빛. 내 스킬은 범위 대신 연출(베기·땅 갈라짐·충격파·폭발·화살비·성좌·유성, 빠르게 움직이면 바람 줄기, 순간이동 별가루). 보스 연출(뿌리·포자 덩어리·독 웅덩이·모래 기둥·솟음·촉수·번개·물 벽)도 그림. 그림을 못 받으면 도형. 판정·통신은 그대로(Hazard.fx 에 연출 이름만 더함). 프레임은 전보다 빠름. 시험 225개. 폰 확인은 아직.
- 2026-12-11: 할 일 목록 docs/2026-12-11-backlog.md (계정·기록·순위는 하지 않기로 함). 8단계 설계 docs/2026-12-11-phase8-design.md: 보스마다 공략 패턴 2개(10 ~ 14초, MMORPG 참고), 보이지 않는 그로기 게이지(피해 + 공략 성공 + 기절 스킬, 가득 차면 6초 쓰러짐·받는 피해 2배, 알림), 맞지 않고 깨면 장비 더, Q 너프, 타격감. 8a(가지 combat-8a, 계획 docs/2026-12-11-phase8a-plan.md): Q 쿨 약 3배·피해 2.4배(초당 피해 약 80%)·마나 1.5배, 원거리 Q 사거리 별똥 450·관통 500. 타격감: 보스·졸개가 맞으면 흰 번쩍임·밀림, 피해 숫자(최대 체력 3% 이상은 크고 노랑, 틱은 작게), 큰 타격(틱 아닌 한 번 피해)은 맞은 자리 불꽃·그림 0.05초 멈춤·작은 흔들림·안드로이드 진동(일시정지 메뉴에서 끄기). 시험 228개.
- 2026-12-11: 8b(가지 boss-8b, 계획 docs/2026-12-11-phase8b-plan.md): 보스마다 공략 패턴 2개(체력 60% 에 공략 1, 25% 에 공략 2, 쉬움은 공략 1 만, 쿨 45초, 시작 때 이름 알림, 다음 조각 예고는 앞 조각이 터질 때 보임). 버섯왕 포자 심장(안·밖 번갈아 + 뿌리 십자)·숲의 분노 세 번(안전 원 3 → 2 → 1), 모래 여왕 모래 나선(바깥 고리부터 기둥, 틈이 돎, 투기장 끌림)·매장 두 번(폭풍 속 더 빠른 둘째 묶음), 심해 군주 회전 촉수(돌다가 반대로, 쫓는 물방울)·해일 네 번. 짧은 패턴 이어 터지기(뿌리 둘, 모래 기둥 셋, 전기 뱀장어 둘). 보이지 않는 그로기 게이지(src/data/groggy.ts: 최대 체력 25% 피해로 가득, 기절 스킬 3배, 공략 성공 +50) → 6초 쓰러짐·받는 피해 2배·"그로기!"·번쩍임·별·진동, 판정은 방장 폰. 공략을 맞지 않고 깨면 "완벽!", 이기면 그만큼(최대 2) 장비 더. 시험 252개.
- 2026-12-11: 재미 기능 후보 docs/2026-12-11-fun-ideas.md (다른 게임 모티브 24개, 추천: 마지막 일격 느리게·결과 등급·보스 대사, 보스 뒤 증강 3택1, 카운터, 쓰러진 친구 살리기).
- 2026-12-11: 9단계 설계 docs/2026-12-11-phase9-design.md (카운터, Path of Exile 2 느낌 룬 30 + 전설 6, 3택1 카드; 9a·9b·9c 로 나눔). 9a(가지 boss-9a, 계획 docs/2026-12-11-phase9a-plan.md): W·E 공격 스킬 쿨·피해 1.5배(수문장 W 12·E 13.5, 점성술사 W 13.5, 궁수 W·E 10.5, 초당 피해·마나 그대로). 카운터: 보스마다 패턴 2개(버섯왕 4·2, 모래 여왕 1·4, 심해 군주 1·5)는 0.8초 준비(발밑 흰 원) → 0.4초 파란 틈(쉬움 0.6), 틈에 W·E 가 맞으면 "카운터!", 패턴 취소, 1.5초 기절, 그로기 게이지 +35. 숫자 src/data/counter.ts, 판정은 방장 폰(손님 피해는 0.15초 더 받음). 시험 267개. 화면은 Chrome 연결이 안 돼 못 봄.
- 2026-12-14: 9b(가지 rune-9b, 계획 docs/2026-12-14-phase9b-plan.md): 룬 15개(갈래·다중·반복·메아리·집중·확산·잔상·착지 충격·불꽃·번개·폭발·분쇄·효율·신속·이어치기, src/data/runes.ts). Q·W·E 홈 3칸, 앞 칸일수록 셈(100/80/60%, 좋은 쪽 숫자만), 태그가 맞는 스킬에만, 같은 룬은 한 스킬에 하나, 쿨 바닥 40%. 판 시작·1·2보스 뒤 3택1 카드(룬), 이기면 룬 2개. 정비 화면 "룬" 탭(가방 룬을 누르고 홈을 누르면 낌, 찬 홈을 누르면 뺌, 바뀐 값 한 줄). 룬 그림은 코드로(갈래 색 동그라미 + 첫 글자), SVG·전설·R 칸·상점 룬·팔기는 9c. 시험 294개.
- 2026-12-14: 9c(가지 phase9c, 계획 docs/2026-12-14-phase9c-plan.md): 룬 15개 더(가속·무거움·귀환·길게·빠른 틱·먼 걸음·서리·처형·기절 강화·카운터 강화·흡혈·마나 흡수·충전·희생·증폭, 일반 19·희귀 11). R 칸 1개에 전설 6(폭주·쌍둥이 별·되감기·그림자 분신·피의 계약·처형자, 판 전체). 3택1 카드 20% 는 판 카드(목숨·황금·강인함·홈 하나 더·룬 꾸러미·단골). 룬 상점(캠프마다 2개, 80·160·400 골드)·팔기(20·40·100). 룬 탭 다시 배치(스킬 4줄·홈 4·가방 16·상점 2·팔기/사기 단추). 룬 그림: 갈래별 바탕 모양(원·마름모·육각·네모·팔각) + 기호 SVG 36(src/tools/rune_svg.py). 시험 319개.

## 데이터

없음.

## 모델(출처)

- 그림 3D: TripoSR (MIT, stabilityai/TripoSR, 레포 repos/TripoSR, 가중치 캐시 models/hf, conda env triposr). repos/TripoSR 는 tsr/models/isosurface.py(PyMCubes 사용), tsr/bake_texture.py(GPU·CPU 두 줄)를 고쳐 씀.
- Blender 5.3.1 휴대용: C:\Users\USER\blender\blender-5.3.1-windows-x64
- 원화: 사용자가 Gemini 로 만듦. data/art/{이름}/front.png (git 제외)

## 폴더 구조

```
warcraft_usemap_1208/
├── README.md, HISTORY.md, package.json, tsconfig.json, vite.config.ts, .gitignore
├── wrangler.jsonc                Cloudflare Worker·Durable Object 설정 (이름 boss-raid)
├── .github/workflows/pages.yml   main push → 시험·빌드 → GitHub Pages
├── docs/
│   ├── 2026-12-08-engine-review.md     엔진·멀티 서버 검토
│   ├── 2026-12-08-boss-raid-design.md  전체 설계
│   ├── 2026-12-08-phase1-plan.md       1단계(기반·성능 시험) 구현 계획
│   ├── 2026-12-08-phase2a-plan.md      2a단계(한 판 뼈대) 구현 계획, 2단계 나누기
│   ├── 2026-12-08-phase2b-plan.md      2b단계(나머지 스킬) 구현 계획
│   ├── 2026-12-08-phase2c1-plan.md     2c-1단계(보스 2 모래 여왕) 구현 계획
│   ├── 2026-12-08-phase2c2-plan.md     2c-2단계(보스 3 심해 군주, expert 겹치기·분노, 정화 물약) 구현 계획
│   ├── 2026-12-09-phase2d-plan.md      2d단계(드랍·장비) 구현 계획
│   ├── 2026-12-09-phase3a-plan.md      3a단계(멀티 한 판) 구현 계획
│   ├── 2026-12-10-art-design.md        5단계 그림 설계 (원래 설계 12절을 대신함)
│   └── 2026-12-10-phase5a-plan.md      5a단계(버섯왕 시험·공통 틀) 구현 계획
├── src/                          Vite 루트
│   ├── index.html, main.ts, style.css   화면 시작점, 세로 화면 안내
│   ├── core/                     규칙 (순수 TypeScript, Phaser 모름, *.test.ts 는 vitest 시험)
│   │   ├── types.ts              World·Player·Boss·Hazard·Bullet·Add·Shot·입력·사건, 능력치·RunState
│   │   ├── world.ts              createWorld, step(1/60초 조각, 멀티 표시: 인형 remote·따라 하는 폰 follower·보이기만 ghost, 준 피해 dmg 사건): 이동·Q·W·E·R(강타·돌진·도약·별걸음·내 장판·유성우·뒤로 뛰기)·마나·기절·밀려남·아이템·장판·탄·졸개(물방울 감옥)·먹물·분노·승패
│   │   ├── aim.ts                조준: 겨눈 곳(내 자리 기준) 또는 자동(가장 가까운 적, 없으면 보는 쪽), 스킬 닿는 거리·범위 (화면 미리보기도 씀)
│   │   ├── stats.ts              능력치 + 스킬 레벨 → 체력·방어·마나·스킬 값 (PlayerSpec)
│   │   ├── run.ts                한 판 상태: 승패·목숨·골드·경험치·레벨·분배·상점·드랍·장비 능력치(runStats)·룬(3택1·판 카드·상점 룬·팔기·홈)·저장 형식 검사
│   │   ├── geom.ts               장판 모양 안에 있는지, 투기장 안으로 밀기
│   │   ├── boss.ts               보스 공통: 패턴 고르기(thinkWith: 쿨타임·2·3구간 진입 공략 먼저·겹침 구간), 공략 판정(runMech·bossTick), 그로기 게이지(addGauge·groggy), 카운터(tryCounter), 안전 원, 틈 있는 탄 줄(bulletLine: 풍뎅이·해일). 시험 boss.test.ts, groggy.test.ts, counter.test.ts
│   │   ├── bosses.ts             스테이지 boss 이름 → 보스 (BOSSES)
│   │   ├── mushroom.ts           버섯왕 패턴 1~8(3 포자 비), 체력 구간별 고르기
│   │   ├── queen.ts              모래 여왕 패턴 1~8(8 매장: 쫓아오는 솟음 셋)
│   │   ├── deep.ts               심해 군주 패턴 1~8(6 해일: 물 벽 둘)
│   │   ├── equip.ts              장비: 드랍 굴리기(시드), 얻기(겹침·가득은 골드), 팔기, 효과 합
│   │   ├── runes.ts              룬: 스킬 태그, 낄 수 있는지(canSlot), 홈 → 스킬 값(applyRunes: 숫자 + mod 행동). 행동은 world.ts(myZone·moveEnd·onHit·화상·반복). 시험 runes.test.ts
│   │   ├── sync.ts               멀티 주고받기: 방장 보스 상태(hostSnap·applySnap), 내 상태(peerState·applyPeer), 받은 피해(applyDmg), 인형 따라가기
│   │   ├── clock.ts              실제 프레임 → 조각 수 (한 프레임 최대 0.1초)
│   │   └── rng.ts                시드 난수 (blade_duel 과 같음)
│   ├── data/                     수치만: net(주고받기 횟수·인형), arena, player, hit(보스 피해 등급), groggy(그로기 게이지·보상), counter(카운터 준비·틈·기절), runes(룬 30·전설 6·칸 배율·3택1·상점 값·판 카드), mushroom, queen, deep, equip(장비 14·등급·드랍 무게), stats(공통 능력치), characters(캐릭터 3·스킬), difficulty(expert 겹치기·분노), stages(스테이지 3·경험치 곡선), items(판 시작 값·아이템·상점)
│   ├── game/                     Phaser 장면
│   │   ├── TitleScene.ts         제목: 난이도·캐릭터 고르기, 시작, 이어 하기, 같이 하기 (?room=코드 면 바로 방으로)
│   │   ├── RoomScene.ts          같이 하기 방: 만들기·코드로 들어가기, 코드·링크, 자리 4줄, 캐릭터, 방장 난이도·시작
│   │   ├── CampScene.ts          캠프: 지난 결과, 능력치·스킬 분배, 상점 / 장비(팔기) 칸, 가방, 출발 (멀티: 준비, 목숨 0 이면 구경, 판 끝)
│   │   ├── ArenaScene.ts         보스전 장면, 카메라, 위쪽 막대, 승리·패배 → 캠프 / 판 끝·클리어 → 제목 (멀티: 초당 15번 tick, 구경)
│   │   ├── ui.ts                 공통 글꼴(FONT)·색·버튼(Btn, 나무·금·붉은)·틀(panel)·막대(bar) — 워크풍
│   │   ├── save.ts               로컬 저장 (localStorage, 키 boss-raid-run)
│   │   ├── settings.ts           보는 사람 설정: 보스전 버튼 진하기 (키 boss-raid-ui-alpha), 조이스틱 떠다님/고정 (키 boss-raid-stick), 조준 자동/실제 (키 boss-raid-aim), 진동 켜짐/꺼짐 (키 boss-raid-vibe)
│   │   ├── pause.ts              일시정지 메뉴 (오른쪽 위 버튼·Esc): 계속하기·버튼 진하기·조이스틱·조준·진동·나가기(확인 창). 전투·정비가 같이 씀
│   │   ├── stick.ts              조이스틱 시작 판정 (떠다님 = 왼쪽 절반, 고정 = 왼쪽 아래 한 곳), Phaser 없이 시험
│   │   ├── drag.ts               스킬 버튼 끌기 → 방향·거리 비율, 되돌려 놓으면 취소, Phaser 없이 시험
│   │   ├── draw.ts               상태 → 화면: 사람·보스는 그림(없으면 도형), 장판은 효과 그림(decal), 사람은 장판 위·발밑 고리·1.2배·테두리 빛, 내 스킬 연출·빠른 움직임 바람 줄기, 터짐 번쩍임·금 자국·입자·흔들림, 탄은 이미지 400개 돌려 씀
│   │   ├── fx.ts                 보스 장판 연출: fxArt·wallArt(그림) 와 drawFx·drawWall(그림이 없을 때 도형) — 뿌리·포자 덩어리·독 웅덩이·모래 기둥·솟음·촉수·번개, 해일 벽 조각, 보스 색
│   │   ├── tone.ts               장판 색 규칙 toneOf(즉사 → 안전 → 내 스킬 → 먹물 → 끌림 → 바람 → 느림 → 위험), 효과 그림 이름 FX_ART (Phaser 없음, tone.test.ts)
│   │   ├── runeUi.ts             룬 그리기(갈래별 바탕 모양 + 기호 그림 runeMark), 바뀐 값 한 줄, 3택1 덮개(룬·판 카드)
│   │   ├── hitfeel.ts            타격감 규칙 hitStyle(숫자 크기·색, 큰 타격 = 틱 아님), HIT_FEEL 시간·개수 (Phaser 없음, hitfeel.test.ts)
│   │   ├── decal.ts              효과 그림 돌려 쓰기 Decals: img·slice(NineSlice)·tile(TileSprite), 그림이 없으면 false
│   │   ├── fxart.test.ts         효과 SVG 시험: FX_ART 마다 파일, viewBox, 외부 참조 없음
│   │   ├── art.ts                그림 불러오기 (art/{이름}.json + {이름}_{동작}.webp, 없으면 그림 없음), 동그란 초상화, 아이템 그림 loadItems (SVG 를 load.image 로, 없으면 첫 글자)
│   │   ├── items.test.ts         아이템 SVG 시험: 모든 상점·장비 아이디에 파일, viewBox 0 0 96 96, 외부 참조 없음, 장비 테두리 등급 색
│   │   ├── look.ts               그림의 동작·프레임 고르기 (걷기·대기·공격, 8방향)
│   │   ├── input.ts              조이스틱·Q·W·E·R 버튼(기술 이름, 놓을 때 한 번, 끌면 실제조준·바닥 미리보기)·아이템 4칸(스킬 위)·키보드. 버튼 몸체는 그림으로 한 번 구움
│   │   ├── perf.ts               ?perf=1 성능 시험 (봇 3, 탄 300, 초당 프레임·가장 긴 프레임)
│   │   └── frames.ts             프레임 기록 (가장 긴 프레임, 20ms 넘은 수)
│   ├── net/                      방 연결 (Phaser 모름)
│   │   ├── code.ts               방 코드 5자리 (I L O 0 1 뺌), 입력 다듬기
│   │   ├── protocol.ts           메시지 형식, 서버 주소(VITE_SERVER_URL, 없으면 지금 호스트:8787)
│   │   ├── room.ts               connectRoom·createRoom (WebSocket, 30초 ping, 끊기면 lost)
│   │   └── session.ts            멀티 한 판 동안 들고 다니는 것, campDecision(모두 준비 → 싸움 / 모두 구경 → 판 끝)
│   ├── server/                   Cloudflare Worker + Durable Object (src/server/tsconfig.json 으로 따로 타입 확인)
│   │   ├── worker.ts             입구: /ws/{코드}(?create=1), /health
│   │   ├── room.ts               방: 자리 주기, 메시지에 from 붙여 돌리기, 방장 나가면 닫기
│   │   ├── seats.ts              들어올 수 있는지 (taken·none·full·started)
│   │   └── worker-configuration.d.ts   npx wrangler types 로 만듦
│   ├── public/fonts/             게임 글꼴 gowun-batang-700.woff (쓰는 글자만, font_subset.py 가 만듦), OFL.txt(라이선스)
│   ├── public/art/               게임용 그림 시트: {이름}.json, {이름}_{동작}.webp, floor_{보스}.webp(바닥), arrow·star.webp(탄) (사람 idle·walk·attack·cast·death, 줄 = 방향 8, 칸 = 프레임)
│   ├── public/art/items/         아이템 그림 {아이디}.svg 25개 (Claude 가 직접 그림, viewBox 0 0 96 96)
│   ├── public/art/fx/            장판·효과 그림 {이름}.svg 21개 (흰·회색, 게임에서 색 입힘, Claude 가 직접 그림)
│   ├── public/art/runes/         룬 기호 {아이디}.svg 36개 (흰 기호 64px, rune_svg.py 가 만듦)
│   └── tools/
│       ├── font_subset.py        글꼴 줄이기: 코드에 나오는 글자만 담은 woff (300KB 넘으면 멈춤)
│       ├── rune_svg.py           룬 기호 SVG 36개 만들기 → src/public/art/runes/
│       ├── smoke.ts              방 서버 확인 (npm run smoke [-- 주소])
│       ├── blend/common.py       Blender 공통: 모델 불러오기·원화 입히기·소품 떼기·살 붙이기·외곽선·8방향 찍기
│       ├── blend/human.py        사람 뼈대·동작 (대기 6·걷기 12·공격 6·기술 6·쓰러짐 6, --kind 캐릭터, --bow 소품 떼기, --hands 손 자리)
│       ├── blend/mushroom.py     버섯왕·꼬마 버섯 뼈대·동작 (대기 6·돌진 8·공격 6)
│       ├── blend/queen.py        모래 여왕 뼈대·동작 (치마·몸·머리·왕관·팔, 대기 6·이동 8·공격 6)
│       ├── blend/deep.py         심해 군주 뼈대·동작 (촉수 8, 대기 6·이동 8·공격 6, --thick 앞뒤 두께)
│       ├── blend/beetle.py       풍뎅이 (뼈 없이 기어가기 4, --yaw 머리 방향)
│       ├── shot2d.py             탄 원화 2D → 배경 투명·잘라 줄인 webp (--glow 빛 그림, --crop)
│       ├── dirs.py               찍은 프레임 → 동작별 시트 + json (--height 대기 동작의 키 또는 --r 판정 반지름)
│       ├── showcase.py           시트로 게임 규칙대로 보기용 GIF (--r 판정 원)
│       ├── prev_sheet.py         --preview 로 찍은 프레임 한 장으로 (자세 확인용)
│       └── check.py, strip.py    찍은 프레임 모아 보기 (확인용)
├── data/fonts/                  글꼴 원본 GowunBatang-Bold.ttf, OFL.txt (github.com/google/fonts ofl/gowunbatang, git 제외)
├── data/art/{이름}/             원화(front.png), TripoSR 결과(tsr/0), 찍은 프레임(anim/), 보기용 GIF (git 제외)
├── repos/TripoSR, models/hf      3D 만들기 레포·가중치 (git 제외)
├── archive/tools/                안 쓰는 도구: sheet.py(픽셀 시트 자르기), render8.py(정지 8방향)
├── archive/art_png/              webp 로 바꾸기 전 png 시트 (5a ~ 5c)
├── archive/art_webp/             안 쓰는 webp 시트: 꼬마 버섯(6b 에서 뺌)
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
npm run dev:server  로컬 방 서버 (wrangler dev, 포트 8787, 같은 와이파이 폰도 됨)
npm run smoke       방 서버 확인 (기본 ws://127.0.0.1:8787, 다른 주소는 npm run smoke -- 주소)
```

- 주소 옵션(판 없이 바로 투기장): ?boss=queen 또는 ?boss=deep (보스 고르기, 기본 버섯왕), ?pattern=N (그 보스 패턴 N 만 반복, 확인용), ?perf=1 (성능 시험: 사람 4, 탄 300, 왼쪽 위에 초당 프레임·가장 긴 프레임·20ms 넘은 프레임 수)
- PC 조작: 방향키 이동, Q·스페이스·W·E·R 스킬(누를 때 한 번, 실제조준이면 마우스 쪽), 1 ~ 4 아이템
- 같이 하기를 로컬에서: npm run dev:server 와 npm run dev 를 같이 켜고 같은 주소를 탭 둘(또는 폰)에서 연다.
- 그림 만들기 (conda env triposr, PYTHONUTF8=1, PY = C:\Users\USER\anaconda3\envs\triposr\python.exe, BL = Blender 경로):

```
HF_HOME=models/hf PY repos/TripoSR/run.py data/art/{이름}/front.png --pretrained-model-name-or-path stabilityai/TripoSR --mc-resolution 384 --bake-texture --texture-resolution 2048 --output-dir data/art/{이름}/tsr
BL -b -t 10 -P src/tools/blend/{human|mushroom|queen|deep|beetle}.py -- data/art/{이름}/tsr/0 data/art/{이름}/front.png data/art/{이름}/anim [--preview 1] [--kind archer|guard|astro] [--bow x,y[,r];...] [--hands rx,ry;lx,ly]
PY src/tools/dirs.py data/art/{이름}/anim --height 112 --out src/public/art/{이름}        (사람)
PY src/tools/dirs.py data/art/{이름}/anim --r 70 --out src/public/art/{이름}             (보스·졸개·탄: 판정 반지름. 버섯왕 70, 여왕 75, 군주 85, 꼬마 버섯 22, 풍뎅이 26)
PY src/tools/shot2d.py data/art/arrow/front.png src/public/art/arrow.webp --width 64
PY src/tools/shot2d.py data/art/star/front.png src/public/art/star.webp --width 72 --crop 0,180,1344,560 --glow
PY src/tools/showcase.py src/public/art/{이름} data/art/{이름}/showcase.gif [--r 70]
```

- 글꼴 다시 만들기 (화면 글에 새 글자를 넣었을 때, conda env triposr): PYTHONUTF8=1 PY src/tools/font_subset.py → "원본에 없는 글자: 없음" 과 크기 확인

- 앞으로: 계정 Supabase(jamo-word 프로젝트 공유, raid_ 표)

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\warcraft_usemap_1208
- 방 서버: Cloudflare Worker boss-raid, wss://boss-raid.dydqkem.workers.dev (계정 dydqkem@gmail.com, f1-race 와 같은 계정, 배포는 npx wrangler deploy). 화면 빌드는 레포 변수 VITE_SERVER_URL 로 주소를 받는다.
