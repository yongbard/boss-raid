# 엔진 검토 (2026-12-08)

모바일 웹 2D 협동 보스전(캐릭터 10, 보스 10 × 패턴 8, 최대 4인, 세밀한 픽셀아트)에 쓸 엔진을 고른다.
조건: 무료, 폰 브라우저(아이폰 사파리 포함)에서 빠르게 열림, Cloudflare Durable Objects 방 서버와 규칙 코드 공유, 코드는 Claude 가 쓴다.

## 1. 후보와 현재 상태 (2026-12 확인)

```
엔진            최신          언어         편집기   웹 결과물(빈 프로젝트)       비고
Phaser 4        4.2.1 (7월)   TypeScript   없음     약 1.2MB (엔진 js)           2026-04 정식 출시, 새 렌더러
Phaser 3        3.x           TypeScript   없음     약 1.2MB                     예제 가장 많음, 앞으로는 4 중심
PixiJS 8        8.20 (8월)    TypeScript   없음     약 450KB                     그리기 전용, WebGPU 지원
Godot 4.5       4.5           GDScript     있음     wasm 20~40MB (압축 4~10MB)   iOS 웹 소리 문제 보고
Defold          1.12.x        Lua          있음     약 1.06MB                    웹 결과물 가장 작음
Cocos Creator   3.8.8 (LTS)   TypeScript   있음     수 MB                        2025-12 뒤 버전 고정
Kaplay          -             TypeScript   없음     작음                         쉬움, 성능 약함
```

제외: Construct 3(유료 구독), Unity 웹(무겁고 폰 웹에서 느림), GameMaker(비상업 무료지만 웹 내보내기 제약·서버 코드 공유 불가).

## 2. 이 게임에서 중요한 것과 엔진별 평가

평가 기준
- 가. 폰에서 처음 열기: 친구에게 주소만 보내면 바로 열려야 한다.
- 나. 이펙트 성능: 4명 스킬 + 보스 패턴(탄막·장판)이 한 화면에 겹친다.
- 다. 서버와 규칙 공유: 스킬·데미지·드랍 확률·보스 패턴 순서를 방 서버(Cloudflare Worker, JavaScript)와 같은 코드로 쓰면 어긋남이 없다.
- 라. Claude 가 다루기: 코드만으로 만들 수 있는지, 편집기 파일을 고쳐야 하는지.
- 마. 픽셀아트: 확대해도 번지지 않게(가장 가까운 점 보간), 스프라이트 시트 애니메이션.
- 바. 자료: 막혔을 때 찾을 예제·문서 양.

```
              가.열기  나.이펙트  다.서버공유  라.Claude  마.픽셀  바.자료
Phaser 4      좋음     좋음       가능         좋음       좋음     보통(새 버전)
Phaser 3      좋음     보통       가능         좋음       좋음     아주 많음
PixiJS 8      아주좋음 아주좋음   가능         보통       좋음     많음
Godot 4.5     나쁨     좋음       불가         나쁨       좋음     많음
Defold        아주좋음 좋음       불가         나쁨       좋음     적음
Cocos Creator 보통     좋음       가능         나쁨       좋음     중국어 위주
Kaplay        좋음     나쁨       가능         좋음       보통     적음
```

## 3. 엔진별 장단점

Phaser 4
- 장점: 장면 전환·입력·소리·충돌(Arcade 물리)·카메라·파티클·트윈이 다 들어 있다. 게임 기능을 따로 만들 일이 가장 적다.
- 장점: 새 렌더러(RenderNode)와 GPU 스프라이트가 있어 대량의 탄·이펙트에 유리하다. 필터(빛, 흐림, 색 변경)가 모든 오브젝트에 같은 방식으로 붙어서 보스 패턴 연출(시간 정지 = 화면 흑백, 등)이 쉽다.
- 장점: npm 패키지 안에 AI 에이전트용 안내(skills 폴더)를 함께 싣는다. Claude 가 최신 API 를 틀리지 않게 하는 데 도움이 된다.
- 단점: 정식 출시 8개월. 인터넷 예제 대부분이 Phaser 3 기준이라 바뀐 부분(마스크 → 필터, Mesh 제거)은 맞춰 읽어야 한다. 이 게임은 기본 스프라이트·텍스트·파티클 위주라 영향이 작다.

Phaser 3
- 장점: 예제와 질문·답이 가장 많다. 가장 검증됐다.
- 단점: 새 기능은 4에만 들어간다. 지금 시작하면서 3을 고를 이유가 적다.

PixiJS 8
- 장점: 가장 가볍고 빠르다. WebGPU 도 된다.
- 단점: 그리기만 한다. 장면 관리·충돌·입력·애니메이션 상태·소리를 직접 만들거나 라이브러리를 붙여야 해서 일이 Phaser 보다 2~3배.
- 이 게임 규모에서는 Phaser 4 의 성능으로 충분해서 이 장점을 쓸 일이 적다.

Godot 4.5
- 장점: 정식 게임 엔진. 편집기에서 보면서 만들고, 나중에 앱(안드로이드·iOS)으로 내기 쉽다.
- 단점: 웹 결과물이 압축해도 4~10MB, 폰에서 wasm 로딩·실행이 느리다. 4.5 개발판에서 iOS 웹 소리 사용 시 1~3분 뒤 튕김 보고가 있다(GitHub 이슈 107390).
- 단점: GDScript 라 방 서버와 규칙 코드를 같이 쓸 수 없다. 장면(.tscn) 파일을 Claude 가 글로 고칠 수는 있지만 확인이 어렵다.

Defold
- 장점: 웹 결과물이 가장 작고(빈 프로젝트 약 1MB) 폰에서 빠르다. 클라우드 빌드로 앱도 쉽다.
- 단점: Lua 라 서버와 규칙 공유 불가. 편집기 의존이 크고 자료가 적다.

Cocos Creator 3.8
- 장점: TypeScript, 모바일에 강하다.
- 단점: 편집기 없이는 사실상 못 만든다. 3.8.8(2025-12) 뒤 버전이 고정됐다. 자료가 중국어 위주.

Kaplay
- 장점: 가장 배우기 쉽다.
- 단점: 4인 + 탄막 보스전에서 성능·기능이 모자랄 수 있다.

## 4. 결론

추천: Phaser 4 (4.2.x) + Vite + TypeScript.
- 이유: 기능이 다 들어 있어 만들 양이 가장 적고, 서버와 같은 언어로 규칙을 공유하고, 코드만으로 만들어 Claude 가 다루기 좋고, 폰에서 가볍다.
- 차선: PixiJS 8. Phaser 4 에서 성능이 모자라다고 확인되면 그때 그리기 부분만 바꾼다. 처음부터 고를 이유는 없다.
- 위험: Phaser 4 가 새 버전이라 예제가 3 기준인 경우가 많다. 1단계에서 아이폰 사파리로 "보스 1 + 탄 300개 + 캐릭터 4"를 띄워 초당 60프레임이 나오는지 먼저 확인한다.

## 5. 멀티 서버 한도 (Cloudflare Durable Objects 무료)

- 하루 요청 100,000개, 실행 시간 하루 13,000 GB-초.
- 들어오는 WebSocket 메시지는 20개를 1요청으로 센다. 나가는 메시지는 세지 않는다.
- 4명이 초당 20번씩 보내면: 80 메시지/초 → 4 요청/초 → 시간당 14,400 → 하루 약 7시간. 초당 15번이면 약 9시간.
- 실행 시간: 방 하나 128MB 로 계속 깨어 있으면 하루 약 28시간분. 요청 한도가 먼저 찬다.
- 친구 몇 명이 하루 몇 판 하기에는 충분하다. 한도를 넘으면 그날 멀티만 안 되고 솔로는 된다.

## 6. 출처

- Phaser 4.2.1 다운로드: https://phaser.io/download/stable
- Phaser 3 vs 4: https://phaser.io/news/2026/05/phaser-3-vs-phaser-4
- Phaser 3 → 4 옮기기: https://phaser.io/news/2026/04/migrating-from-phaser-3-to-phaser-4-what-you-need-to-know
- Phaser 4 / PixiJS 8 / Kaplay 비교: https://playfox.org/news/html5-engine-2026/
- Phaser vs Defold: https://app.cinevva.com/guides/phaser-vs-defold
- PixiJS vs Phaser 크기: https://www.abratabia.com/pixijs/pixijs-vs-phaser.php
- Godot 웹 내보내기(4.5): https://docs.godotengine.org/en/4.5/getting_started/workflow/export/exporting_for_web.html
- Godot iOS 웹 소리 튕김: https://github.com/godotengine/godot/issues/107390
- Godot wasm 크기: https://forum.godotengine.org/t/wasm-de-compression-is-this-really-working-or-am-i-getting-it-wrong/71728
- Defold 1.12.4 웹 크기: https://gamedev.net/news/3136-defold-newsletter-may-2026/
- Cocos Creator 3.8.8: https://www.cocos.com/en/creator-download
- Durable Objects 요금: https://developers.cloudflare.com/durable-objects/platform/pricing
- Durable Objects 한도: https://developers.cloudflare.com/durable-objects/platform/limits
