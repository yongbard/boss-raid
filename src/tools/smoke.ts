// 방 서버 확인: npm run smoke [-- 서버 주소] (기본 ws://127.0.0.1:8787). 하나라도 틀리면 exit 1
// Node 24 내장 WebSocket 만 쓴다 (다른 파일 import 없음)
export {}; // 맨 위 await 를 쓰려고 모듈로
const BASE = process.argv[2] ?? 'ws://127.0.0.1:8787';
type Msg = { t: string; [k: string]: unknown };

class Client {
  ws: WebSocket;
  got: Msg[] = [];
  private waiters: (() => void)[] = [];
  closed = false;
  constructor(code: string, create: boolean) {
    this.ws = new WebSocket(`${BASE}/ws/${code}${create ? '?create=1' : ''}`);
    this.ws.onmessage = e => { if (e.data !== 'pong') this.got.push(JSON.parse(String(e.data))); this.wake(); };
    this.ws.onclose = () => { this.closed = true; this.wake(); };
  }
  private wake() { for (const w of this.waiters.splice(0)) w(); }
  /** t 인 메시지가 올 때까지 (2초) */
  async next(t: string): Promise<Msg> {
    const end = Date.now() + 2000;
    for (;;) {
      const i = this.got.findIndex(m => m.t === t);
      if (i >= 0) return this.got.splice(i, 1)[0];
      if (Date.now() > end) throw new Error(`${t} 안 옴 (받은 것: ${JSON.stringify(this.got)})`);
      await new Promise<void>(r => { this.waiters.push(r); setTimeout(r, 100); });
    }
  }
  send(m: Msg) { this.ws.send(JSON.stringify(m)); }
}

const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
let fails = 0;
async function check(name: string, f: () => Promise<void>) {
  try { await f(); console.log(`ok   ${name}`); } catch (e) { fails++; console.log(`FAIL ${name}: ${(e as Error).message}`); }
}
const eq = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`); };

const room = code();
const host = new Client(room, true);
let guest!: Client;
await check('만들기 → welcome 0번 방장', async () => { const m = await host.next('welcome'); eq([m.seat, m.host], [0, true]); });
await check('같은 코드로 또 만들기 → taken', async () => { eq((await new Client(room, true).next('error')).why, 'taken'); });
await check('들어가기 → 1번, 방장이 join 받음', async () => {
  guest = new Client(room, false);
  const m = await guest.next('welcome'); eq([m.seat, m.host, m.seats], [1, false, [0, 1]]);
  eq((await host.next('join')).seat, 1);
});
await check('1번 메시지가 from 1 로 방장에게', async () => { guest.send({ t: 'pick', char: 'guard' }); eq(await host.next('pick'), { t: 'pick', char: 'guard', from: 1 }); });
await check('ping → pong', async () => {
  const got = new Promise<string>(r => { const old = guest.ws.onmessage; guest.ws.onmessage = e => { if (e.data === 'pong') r('pong'); else old?.call(guest.ws, e); }; });
  guest.ws.send('ping');
  eq(await Promise.race([got, new Promise(r => setTimeout(() => r('none'), 2000))]), 'pong');
});
await check('없는 코드 → none', async () => { eq((await new Client(code(), false).next('error')).why, 'none'); });
await check('5번째 → full', async () => {
  const more = [new Client(room, false), new Client(room, false)];
  for (const c of more) await c.next('welcome');
  eq((await new Client(room, false).next('error')).why, 'full');
  for (const c of more) c.ws.close();
  await host.next('leave'); await host.next('leave');
});
await check('begin 뒤 들어오기 → started', async () => {
  host.send({ t: 'begin', seed: 1, diff: 'hard', picks: {} });
  await guest.next('begin');
  eq((await new Client(room, false).next('error')).why, 'started');
});
await check('방장 나감 → 남은 사람 closed', async () => {
  host.ws.close();
  await guest.next('closed');
});
console.log(fails ? `${fails}개 실패` : '모두 ok');
process.exit(fails ? 1 : 0);
