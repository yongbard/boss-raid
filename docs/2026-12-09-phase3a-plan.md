# 3a단계 멀티 한 판 구현 계획

> For agentic workers: REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 superpowers:executing-plans. 단계는 체크박스(- [ ]).

목표: 방 코드(또는 링크)로 최대 4명이 모여 각자 캐릭터를 고르고, 1스테이지부터 같이 보스를 잡는다. 이기면 각자 캠프(분배·상점)를 거쳐 모두 준비하면 다음 스테이지, 3스테이지를 깨면 클리어. 목숨은 사람마다 따로(설계 4절).

구조: 서버(Cloudflare Worker + Durable Object 방 하나 = 방 코드 하나)는 자리 번호를 주고 메시지를 나머지 사람에게 그대로 돌린다. 게임은 계산하지 않는다. 방장 폰이 보스를 돌리고(보스·졸개 상태 + 새로 생긴 장판·탄을 초당 15번), 각 폰은 자기 캐릭터만 계산해 위치·체력·준 피해·쏜 탄을 초당 15번 보낸다. 다른 사람 캐릭터는 "인형"(remote)으로 받은 위치 쪽으로 부드럽게 움직인다. 맞았는지는 맞은 사람 폰이, 이겼는지는 방장 폰이 정한다. 솔로 코드는 그대로 두고, World·Player 에 표시(follower, remote, ghost)를 더해 같은 step 을 쓴다.

설계: docs/2026-12-08-boss-raid-design.md 3·4·6.1·10절. 서버 방식은 f1_race_261203 의 Durable Object(웹소켓 잠자기 API, wrangler)를 따른다.

## 정한 것 (사용자 2026-12-09)

- 3단계를 3a·3b 로 나눈다. 3a 는 1스테이지부터 시작해 깨면 다음 스테이지로 이어 가는 멀티 한 판 전체.
- 3b 후보(3a 를 폰으로 해 본 뒤 정함): 끊긴 사람 다시 들어오기, 방장 넘기기, 무료 한도 넘음 안내 문구 다듬기, 4명 실기기 시험에서 나온 것.

## Claude 가 정한 것 (제안, 바꿀 수 있음)

```
항목                 정한 값
방 코드              영문 대문자·숫자 5자리, 헷갈리는 글자(I O 0 1) 뺌. 입력은 대문자로 바꾸고 공백 뺌
들어가기             링크(주소 ?room=코드)를 열거나, "코드로 들어가기"에서 코드 입력(window.prompt)
인원                 최대 4명. 판을 시작한 방에는 새로 못 들어감
난이도               방장이 고름. 캐릭터는 각자(같은 캐릭터 허용), 처음 값 바람 궁수
보내는 횟수          초당 15번 (설계 15 ~ 20). 방장은 자기 상태와 보스 상태를 한 메시지에
보스 체력            기본 × (1 + 0.7 × (싸우는 인원 - 1)) (설계 6.1)
판 시드              방장이 정함. 각자의 판 시드 = 방 시드 + 자리 × 7919 (드랍을 사람마다 따로 굴림, 설계 8.1)
보스전 중 죽음       구경. 팀이 이기면: 목숨 -1, 처치 골드의 50%, 경험치는 받고(레벨을 같이 맞추려고) 처치 골드·드랍은 없음,
                     목숨이 0개였으면 1개로 다음 스테이지 (설계 4절)
전멸                 모두 목숨 -1·골드 50%, 같은 스테이지 다시. 목숨 0개인 사람은 끝까지 구경(캠프에서 기다림, 보스전은 보기만).
                     모두 0개면 판 끝
방장이 나감          방이 닫힘. 모두 "방장이 나갔습니다" → 처음으로 (설계 10절)
다른 사람이 나감     그 사람은 죽은 것으로 치고, 준비를 기다리지 않음
저장                 멀티는 저장하지 않음 (설계 3절). 솔로 저장은 그대로
다른 사람 공격       보이기만 함(ghost). 피해는 쏜 사람 폰이 계산해 방장에게 보냄
연결 유지            30초마다 "ping" 글, 서버가 자동으로 "pong" (잠든 방을 깨우지 않고 요청 수에 안 셈)
서버 주소            빌드 변수 VITE_SERVER_URL (배포: wss://boss-raid.dydqkem.workers.dev). 없으면 ws://{지금 주소의 호스트}:8787
```

## 메시지 (src/net/protocol.ts)

```
서버 → 한 사람   welcome { seat, host, seats }       들어감. seats = 지금 방에 있는 자리들(나 포함)
                 error { why: taken | none | full | started | bad }   그리고 소켓 닫음
서버 → 나머지    join { seat }, leave { seat }, closed (방장이 나가서 방이 닫힘)

사람 → 나머지 (서버가 from = 보낸 자리를 붙여 돌림)
  pick  { char }                                  누구나 → 방장
  lobby { diff, picks: { [seat]: CharId } }       방장 → 모두 (누가 들어오거나 고를 때마다)
  begin { seed, diff, picks }                     방장 → 모두: 판 시작 → 각자 newRun → 캠프. 서버는 이것을 보고 방을 잠금
  ready { stage, out }                            캠프에서 준비. out = 목숨 0개(구경)
  fight { stage, seed, fighters: seat[] }         방장 → 모두: 보스전 시작. fighters = 싸우는 자리(구경 빼고), 이 순서가 World 의 사람 번호
  tick  { me?: PeerState, snap?: HostSnap }       보스전 중 초당 15번. snap 은 방장만, me 는 싸우는 사람만
  end   { win }                                   방장 → 모두: 보스전 끝
  over  { }                                       방장 → 모두: 모두 목숨 0개, 판 끝
```

## 전체 제약

- 돈을 쓰지 않는다. Cloudflare 무료(Durable Objects 는 SQLite 방식만 무료), 같은 계정(dydqkem@gmail.com, f1-race 와 같음).
- 솔로는 그대로: 기존 시험 141개가 그대로 통과하고, 같은 시드면 같은 결과.
- core 는 화면·서버를 모른다(Phaser·WebSocket 없음). 숫자는 data 에.
- 서버 코드는 src/server, 루트 tsconfig 에서 빼고 src/server/tsconfig.json 으로 따로 타입 확인(f1_race 와 같음).
- 서버 배포(npx wrangler deploy), GitHub 레포 변수 설정, push 는 하기 전에 사용자에게 묻는다.
- 작업 가지 feat/phase3a.

## 검토 초점

1. 한 사람 폰이 잠기거나 앱을 바꿔 소켓이 끊김 → 그 사람은 죽은 것으로 치고 남은 사람끼리 계속, 캠프에서 그 사람 준비를 기다리지 않음. Task 4 시험(campDecision 에 나간 사람) + Task 6 크롬 확인.
2. 방장이 나감 → 나머지 모두 "방장이 나갔습니다" 뒤 처음으로. Task 3 smoke.
3. 두 사람이 거의 같은 때 보스를 잡음 → 승리는 방장 폰에서 한 번만, 방장 아닌 폰은 보스 체력이 0 아래로 가도 혼자 이기지 않음. Task 1 시험.
4. 물방울 감옥에 갇힌 사람이 정화 물약 → 방장 폰에서도 감옥이 없어짐(안 그러면 다음 상태에 다시 갇힘). Task 1·2 시험.
5. 코드를 소문자·공백 섞어 입력하거나 없는 코드 → 바르게 고쳐 들어가거나 "방이 없습니다". Task 3 시험(normalizeCode) + smoke.

---

### Task 1: 규칙(core) — 인형·따라 하는 폰·준 피해 사건·멀티 목숨

Files: src/core/types.ts, src/core/world.ts, src/core/run.ts, src/data/items.ts, src/core/world.test.ts, src/core/run.test.ts

Interfaces (뒤 과제가 씀):
- Player.remote?: { x: number; y: number } — 있으면 다른 폰이 계산하는 인형, 값은 받은 위치(따라갈 목표)
- World.follower?: boolean — 방장 아닌 폰
- Shot.ghost?: boolean, Hazard.ghost?: boolean — 다른 사람 공격, 보이기만
- GameEvent 에 { type: 'dmg'; target: number; dmg: number; stun?: number } — 이 폰의 사람이 보스·졸개(target = id)에 준 피해
- hurt(w, t, dmg, ev, stun?) 를 export: 보스·졸개 피해는 모두 여기로(쏘기, 돌진, 장판, 철벽, 반격), bossInvulnerable 처리, dmg 사건을 넣음, stun 이 있으면 보스 stunUntil = max(지금 값, w.t + stun)
- worldMods(r: RunState, fighters = 1): bossHp 에 × (1 + RUN.multiHp × (fighters - 1)), RUN.multiHp = 0.7
- winDead(r: RunState): 팀이 이겼는데 나는 죽음

- [ ] Step 1: 실패하는 시험을 쓴다 (world.test.ts, run.test.ts)
  - "쏜 탄·돌진·장판이 dmg 사건을 낸다": 버섯왕 앞에 사람을 두고 Q 를 눌러 step → 사건 중 type 'dmg', target = 보스 id, dmg > 0 이 있다. 방패 돌진(수문장 spec)은 stun > 0.
  - "remote 인 사람은 맞지 않고 회복하지 않는다": 사람 2명, 1번에 remote = {x,y} 와 hp 50, 그 자리에 탄 → step 뒤 1번 hp 50, hit 사건 없음. 0번은 맞음.
  - "follower 는 보스 체력이 0 아래여도 이기지 않는다": follower = true, 보스 hp = 1, 사람 앞에 두고 Q → 결과 'playing', 보스 목록 길이 1, bossDown·win 사건 없음.
  - "ghost 탄·장판은 피해를 주지 않는다": 보스 위치에 ghost 탄과 ghost 장판(byPlayer) → 보스 hp 그대로, dmg 사건 없음.
  - "정화 물약이 나를 가둔 감옥을 dmg 사건으로 없앤다": trap = 0 인 졸개, 정화 칸 사용 → 그 step 뒤 졸개 없음, dmg 사건 target = 그 졸개 id, 같은 step 에서 사람 위치가 감옥 자리로 묶이지 않음.
  - "worldMods 인원": fighters 4 → bossHp 가 1명일 때의 3.1배(소수 6자리).
  - "winDead": 목숨 1인 판 → 목숨 1(0 → 1), stage + 1, attempt 0, 경험치 오름, 골드 + 처치 골드 × 0.5, equip 그대로, last = { win: true, gold, exp, drops: [] }. 3스테이지에서는 state 'cleared'.
  - 기존 loseStage·winStage 시험은 그대로 통과.
- [ ] Step 2: npm test → 새 시험 실패 확인
- [ ] Step 3: 구현
  - world.step: 사람 회복·철벽 끝·장판/탄/졸개 피해·죽음 판정에서 remote 는 건너뜀. 끝 부분(보스 지우기, bossDown, win/lose)은 follower 면 건너뜀(졸개 지우기는 그대로).
  - 쏘기 판정은 ghost 탄이면 맞힘 검사 없이 움직이고 사라지기만. 내 장판 → 보스 고리는 ghost 장판 건너뜀.
  - useItem 정화: 감옥 졸개를 filter 로 지우지 말고 hurt(w, a, a.hp, ev). 감옥 묶기(bubble 찾기)는 hp > 0 인 것만.
  - dashStep 에 ev 인자. damage → 반격도 hurt 에 ev.
  - run: loseStage 앞부분(골드 50%, 목숨 -1)을 die(r) 로 떼고 loseStage = die + attempt + 끝 검사(동작 같음). winDead = die + addExp(그 스테이지 경험치) + 목숨 최소 1 + stage 다음 + cleared 검사 + last.
- [ ] Step 4: npm test, npm run typecheck 통과
- [ ] Step 5: 커밋 "feat: 멀티 규칙 — 인형·따라 하는 폰·준 피해 사건·팀 승리 때 죽은 사람"

### Task 2: 상태 주고받기(core/sync.ts)

Files: src/core/sync.ts(새로), src/core/sync.test.ts(새로), src/data/net.ts(새로: SEND_HZ 15, CLOCK_SNAP 0.25, SMOOTH 12, TELEPORT 200)

Interfaces:
- type Dmg = Extract<GameEvent, { type: 'dmg' }>
- interface PeerState { x; y; hp; maxHp; alive: boolean; shots: Shot[]; zones: HazardData[]; dmg: Dmg[] }
- interface HostSnap { t: number; fogUntil: number; bosses: Boss[]; adds: Add[]; hazards: HazardData[]; bullets: Bullet[] } (hazards·bullets = 지난 snap 뒤 새로 생긴 것만)
- type HazardData = Omit<Hazard, 'hit' | 'lastTick'>
- hostSnap(w: World, sent: WeakSet<object>): HostSnap — byPlayer·ghost 아닌 장판, 모든 탄 중 sent 에 없는 것(넣으며). 보스·졸개는 얕은 복사
- applySnap(w: World, s: HostSnap): void — 보스·졸개 바꿔 끼움, 장판(hit·lastTick 새로)·탄 덧붙임, fogUntil, |w.t - s.t| > CLOCK_SNAP 이면 w.t = s.t
- peerState(w: World, me: number, sent: WeakSet<object>, dmg: Dmg[]): PeerState — 내 사람 값 + sent 에 없는 내 탄(ghost 아님)·내 장판(byPlayer, ghost 아님)
- applyPeer(w: World, id: number, s: PeerState, isHost: boolean): void — remote 목표·hp·maxHp·alive, 탄·장판을 ghost 로 덧붙임, isHost 면 applyDmg
- applyDmg(w: World, list: Dmg[]): void — id 로 보스·졸개 찾아 hurt(사건은 버림). 없는 id 는 무시
- smoothRemotes(w: World, dt: number): void — remote 사람을 목표 쪽으로 min(1, dt × SMOOTH) 만큼, 거리 > TELEPORT 면 바로

- [ ] Step 1: 실패하는 시험 (sync.test.ts)
  - "snap 왕복": 방장 World(버섯왕, 사람 2, 1번 remote)를 패턴이 장판·탄을 낼 때까지 step → hostSnap → JSON.stringify/parse → follower World 에 applySnap → follower 장판 수 = 방장의 보스 장판 수, 탄 수 같음, 보스 hp·위치 같음. 바로 다시 hostSnap 하면 hazards·bullets 빈 배열.
  - "follower 의 내 사람은 받은 탄에 맞고 인형은 안 맞음": follower World 사람 0(나)·1(remote) 같은 자리, 그 자리에 탄 snap → step → hit 사건 playerId 0 만.
  - "방장이 받은 피해": applyPeer(isHost true, dmg [{보스 id, 30, stun 1}]) → 보스 hp -30, stunUntil = t + 1. isHost false 면 그대로. 없는 id 는 오류 없이 무시.
  - "감옥 풀림이 방장에게": follower 에서 정화 → 나온 dmg 사건을 방장 applyPeer → 방장 World 에서 그 졸개가 다음 step 뒤 없음.
  - "다른 사람 탄은 ghost": peerState 의 shots 를 applyPeer → 받은 World 의 그 탄 ghost true, 보스 hp 안 깎임. 같은 sent 로 다시 peerState → shots 빈 배열.
  - "인형 부드럽게": 목표 (100, 0), 현재 (0, 0), smoothRemotes(1/60) 한 번 → 0 < x < 100. 목표 (500, 0) 이면 바로 500.
  - "시계": follower t = 10, snap t = 10.1 → 10 그대로. snap t = 11 → 11.
- [ ] Step 2: npm test → 실패 확인
- [ ] Step 3: 구현 (위 Interfaces 그대로)
- [ ] Step 4: npm test, typecheck 통과
- [ ] Step 5: 커밋 "feat: 멀티 상태 주고받기 (방장 보스 상태, 내 상태, 인형 따라가기)"

### Task 3: 방 서버

Files: wrangler.jsonc(새로), src/server/worker.ts, src/server/room.ts, src/server/seats.ts, src/server/seats.test.ts, src/server/tsconfig.json, src/server/worker-configuration.d.ts(npx wrangler types 로 만듦), src/net/code.ts, src/net/code.test.ts, src/tools/smoke.ts, package.json, tsconfig.json(루트, src/server·src/tools 뺌), .gitignore(.wrangler, .dev.vars)

Interfaces:
- src/net/code.ts: CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'(I L O 0 1 뺌), CODE_LEN 5, newCode(rnd = Math.random): string, normalizeCode(s: string): string | null (대문자·공백 뺌, 길이·글자 틀리면 null)
- src/server/seats.ts: interface Att { seat: number; host: boolean; started: boolean }; MAX_SEATS 4; admit(now: Att[], create: boolean): { ok: true; seat: number; host: boolean } | { ok: false; why: 'taken' | 'none' | 'full' | 'started' }
- 서버 주소: GET /ws/{코드}(?create=1) → 코드가 normalizeCode 와 같아야 하고 아니면 400. /health → ok
- Room(Durable Object, SQLite 방식): 웹소켓 잠자기 API(acceptWebSocket, serializeAttachment), setWebSocketAutoResponse('ping' → 'pong')

- [ ] Step 1: 실패하는 시험
  - code.test: newCode 는 CODE_CHARS 글자 5개. normalizeCode(' ab c2d ') → 'ABC2D'. 'ABCD' → null, 'ABCD0' → null(0 없음), 'ABCDEF' → null.
  - seats.test: 빈 방 create → seat 0 host. 사람 있는 방 create → taken. 빈 방 join → none. 3명 방 join → 비어 있는 가장 작은 자리(0·2·3 이 있으면 1). 4명 → full. 방장 started → started.
- [ ] Step 2: npm test → 실패 확인
- [ ] Step 3: 구현
  - wrangler.jsonc: name boss-raid, main src/server/worker.ts, compatibility_date 2026-12-01, durable_objects ROOM → Room, migrations v1 new_sqlite_classes ["Room"], observability on.
  - Room.fetch: 웹소켓 업그레이드 아니면 426. admit 거절이면 받아서 error 보내고 닫음. 받으면 welcome, 나머지에게 join.
  - webSocketMessage: 문자열이 아니거나 16KB 넘거나 JSON 객체에 문자열 t 가 없으면 무시. 방장의 begin 이면 방장 Att.started = true. { ...msg, from: seat } 를 나머지 모두에게.
  - webSocketClose·Error: 방장이면 나머지에게 closed 보내고 모두 닫음, 아니면 leave.
  - package.json: devDependencies wrangler(f1_race 와 같은 ^4.170.0), scripts dev:server "wrangler dev --ip 0.0.0.0", typecheck 에 "&& tsc --noEmit -p src/server/tsconfig.json", smoke "node src/tools/smoke.ts".
  - smoke.ts(Node 24 내장 WebSocket, 다른 파일 import 없음, 인자 = 서버 주소, 기본 ws://127.0.0.1:8787): 만들기 → welcome seat 0 host / 들어가기 → seat 1, 방장이 join 받음 / 1번 메시지가 from 1 로 방장에 / 없는 코드 → none / 5번째 → full / begin 뒤 새로 들어오기 → started / 방장 닫기 → 남은 사람 closed. 하나라도 틀리면 exit 1.
- [ ] Step 4: npm test, typecheck 통과. 다른 창에서 npm run dev:server, 그다음 npm run smoke → 모두 ok
- [ ] Step 5: 커밋 "feat: 방 서버 (Durable Object 방, 방 코드, 메시지 돌리기)"

### Task 4: 방 연결과 판 진행(src/net)

Files: src/net/protocol.ts(새로), src/net/room.ts(새로), src/net/session.ts(새로), src/net/session.test.ts(새로)

Interfaces:
- protocol.ts: 위 "메시지" 표의 타입 ServerMsg, PeerMsg(from 붙은 것은 Relayed<PeerMsg>), SERVER_URL
- room.ts: connectRoom(code: string, create: boolean): Promise<Net>. Net { seat: number; host: boolean; seats: Set<number>; send(m: PeerMsg): void; onMsg?: (m: ServerMsg | Relayed<PeerMsg>) => void; close(): void }. welcome 이면 풀림, error 면 why 로 거절, 연결 실패면 'conn'. join·leave 로 seats 고침(그다음 onMsg 도 부름). 30초마다 'ping', 'pong' 은 버림. 만들기는 taken 이면 새 코드로 3번까지(createRoom(): Promise<{ net, code }>)
- session.ts: class Session { net; picks: Map<number, CharId>; diff; run?: RunState; ready: Map<number, { stage: number; out: boolean }> }, campDecision(present: number[], ready: Map<…>): 'wait' | { fight: number } | 'over'

- [ ] Step 1: 실패하는 시험 (session.test.ts, campDecision)
  - 둘 중 하나만 준비 → wait. 둘 다 준비(stage 1) → { fight: 1 }.
  - 0·1·2 중 1이 나감(present 에 없음), 0·2 준비 → fight. 나간 사람의 준비 기록이 남아 있어도 present 만 본다.
  - 모두 out → over. out 한 명 + 준비 한 명(stage 2) → { fight: 2 }(out 의 stage 는 안 봄).
- [ ] Step 2: 실패 확인
- [ ] Step 3: 구현
- [ ] Step 4: npm test, typecheck 통과
- [ ] Step 5: 커밋 "feat: 방 연결과 캠프 준비 판단"

### Task 5: 방 화면(로비)

Files: src/game/RoomScene.ts(새로), src/game/TitleScene.ts, src/main.ts

- 제목에 "같이 하기" 버튼 → RoomScene. 주소에 ?room=코드 가 있으면 제목 대신 바로 그 코드로 들어감(주소에서 room 은 지움, history.replaceState).
- RoomScene: "방 만들기" / "코드로 들어가기"(prompt → normalizeCode, 틀리면 "코드는 5자리입니다"). 들어가면: 방 코드 크게, "링크 보내기"(navigator.share 가 있으면 그것, 없으면 클립보드 복사 후 "복사함"), 자리 4줄("1P 방장 · 바람 궁수", 빈 자리 "-"), 내 캐릭터 3 버튼, 방장만 난이도 3 버튼과 "시작"(혼자여도 됨).
- 방장: pick 을 받거나 join·leave 가 오면 lobby 를 보냄. 시작 → begin 을 보내고 자기도 같은 처리. 모두: begin → session.run = newRun(내 캐릭터, diff, seed + 내 자리 × 7919) → 캠프({ run, session }).
- 오류 글: none "방이 없습니다", full "방이 가득 찼습니다 (4명)", started "이미 시작한 방입니다", conn "서버에 연결하지 못했습니다. 혼자 하기는 됩니다.", closed "방장이 나갔습니다". 아래에 "처음으로".
- [ ] Step 1: 구현
- [ ] Step 2: typecheck. npm run dev:server + npm run dev, 크롬 탭 둘: 탭 1 방 만들기 → 탭 2 링크로 들어감 → 서로 자리·캐릭터가 보임 → 탭 2 캐릭터 바꾸면 탭 1 에 보임 → 시작 → 둘 다 캠프
- [ ] Step 3: 커밋 "feat: 같이 하기 방 화면 (만들기, 코드·링크로 들어가기, 캐릭터·난이도)"

### Task 6: 같이 싸우기(투기장)

Files: src/game/ArenaScene.ts, src/game/draw.ts

- create(data: { run?, session?, fight?: { stage, seed, fighters } }). 멀티면: me = fighters.indexOf(내 자리)(-1 = 구경), World = createWorld(fight.seed, fighters.length, STAGES[fight.stage] 보스, { specs: 나만 playerSpec(run) 나머지 DEFAULT_SPEC, items: 나만, mods: worldMods({ ...run, stage: fight.stage }, fighters.length) }), 내가 아닌 사람은 remote = 처음 자리. 방장 아니면 follower = true, think 는 아무것도 안 함. 저장하지 않음(fighting 안 씀).
- 조각마다: 입력은 내가 살아 있을 때 나만. 나온 dmg 사건은 모아 둠. 프레임마다 smoothRemotes. 1/15초마다 tick { me: peerState (구경이면 없음), snap: 방장이면 hostSnap }.
- 받기: tick → from 자리의 사람에 applyPeer, snap 이면 applySnap(방장 아닌 폰). leave → 그 사람 alive false. end → 방장 아닌 폰의 result. closed → "방장이 나갔습니다" → 처음으로.
- 방장: result 가 정해지면 end 를 한 번 보냄.
- 결과: 구경(state 'over')이면 판 바꾸지 않음. 이기면 내가 살아 있으면 winStage, 죽었으면 winDead. 지면 loseStage. 클리어(cleared)면 "클리어!" → 처음으로(연결 닫음). 아니면 "캠프로" → 캠프({ run, session }).
- 구경(me = -1): 카메라는 보스, 내 체력·마나 막대·조작 버튼 숨김. draw.ts 는 me 가 -1 이어도 안개(먹물·모래 폭풍)에서 멈추지 않게.
- [ ] Step 1: 구현
- [ ] Step 2: typecheck, npm test. 크롬 탭 둘: 둘이 버섯왕 → 서로 움직임·쏜 탄이 보임, 장판이 두 탭에 같은 때 같은 자리, 둘 다 보스를 깎음 → 승리가 두 탭 같이 → 캠프. 한 탭 닫기 → 남은 탭 계속 싸움. 방장 탭 닫기 → 남은 탭 "방장이 나갔습니다"
- [ ] Step 3: 커밋 "feat: 같이 싸우기 (방장이 보스, 각자 내 캐릭터, 다른 사람 공격 보임)"

### Task 7: 멀티 캠프와 판 끝

Files: src/game/CampScene.ts

- create(data: { run, session? }). 멀티면 저장하지 않음. "출발" 대신 "준비"(누르면 ready { stage, out: false }, 글 "준비함 n/m", 다시 누를 수 없음). 목숨 0개(state 'over')면 캠프 대신 "구경 중 — 다른 사람을 기다립니다"만 보이고 바로 ready { out: true }.
- 방장: ready 를 session.ready 에 넣고, join·leave·ready 마다 campDecision(지금 자리들, ready). fight 면 fight { stage, seed: 새 시드, fighters: out 아닌 자리 } 를 보내고 자기도 투기장으로. over 면 over 를 보내고 "판 끝" → 처음으로. 보낸 뒤 ready 비움.
- 모두: fight → 투기장({ run, session, fight }). over → "판 끝" → 처음으로. closed → "방장이 나갔습니다".
- [ ] Step 1: 구현
- [ ] Step 2: typecheck. 크롬 탭 둘: 버섯왕 승리 → 둘 다 캠프 → 한쪽만 준비하면 안 감 → 둘 다 준비 → 모래 여왕. 한쪽이 죽고 다른 쪽이 이김 → 죽은 쪽 목숨 -1·다음 스테이지. 둘 다 죽음 → 같은 스테이지 다시, 목숨 0 인 쪽은 구경 화면. 3스테이지 승리 → 둘 다 클리어
- [ ] Step 3: 커밋 "feat: 멀티 캠프 준비, 다음 스테이지, 구경, 판 끝"

### Task 8: 배포와 기록

Files: .github/workflows/pages.yml(build 에 env VITE_SERVER_URL: ${{ vars.VITE_SERVER_URL }}), README.md, HISTORY.md, docs/2026-12-08-boss-raid-design.md(10절에 "3a 에서 만든 방식" 한 문단), conversations/2026-12-09.md, C:\Users\USER\Desktop\project_index\projects.xlsx

- [ ] Step 1: 사용자에게 묻고 npx wrangler deploy → 주소 wss://boss-raid.dydqkem.workers.dev. npm run smoke -- wss://boss-raid.dydqkem.workers.dev 통과
- [ ] Step 2: 사용자에게 묻고 gh variable set VITE_SERVER_URL --body wss://boss-raid.dydqkem.workers.dev (레포 yongbard/boss-raid)
- [ ] Step 3: README(현재 상태, 폴더 구조에 server·net·tools, 실행에 dev:server·smoke, 경로에 서버 주소), HISTORY, 설계 10절, 대화 요약, projects.xlsx
- [ ] Step 4: 최종 검토(다른 에이전트, 가지 전체). 고친 뒤 npm test·typecheck·build
- [ ] Step 5: 커밋 "docs: 3a 기록". push 는 묻는다. push 뒤 폰 둘로 시험은 사용자
