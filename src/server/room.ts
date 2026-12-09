// 방 하나 = Durable Object 하나 (이름 = 방 코드). 자리를 주고 메시지를 나머지 사람에게 돌린다. 게임은 계산하지 않는다 (설계 10절)
import { DurableObject } from 'cloudflare:workers';
import { admit, type Att } from './seats';

const MAX_MSG = 16 * 1024;

export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 연결 유지: 방을 깨우지 않고 요청 수에도 안 센다
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** 열려 있는 소켓과 자리 (닫히는 중인 것 빼고) */
  private open(except?: WebSocket): { ws: WebSocket; att: Att }[] {
    return this.ctx.getWebSockets().filter(ws => ws !== except && ws.readyState === WebSocket.OPEN)
      .map(ws => ({ ws, att: ws.deserializeAttachment() as Att }));
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const now = this.open();
    const v = admit(now.map(s => s.att), new URL(req.url).searchParams.get('create') === '1');
    const pair = new WebSocketPair();
    if (!v.ok) { // 거절은 잠자기 목록에 넣지 않고 바로 닫음
      pair[1].accept();
      pair[1].send(JSON.stringify({ t: 'error', why: v.why }));
      pair[1].close(4000, v.why);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ seat: v.seat, host: v.host, started: false } satisfies Att);
    pair[1].send(JSON.stringify({ t: 'welcome', seat: v.seat, host: v.host, seats: [...now.map(s => s.att.seat), v.seat] }));
    for (const s of now) s.ws.send(JSON.stringify({ t: 'join', seat: v.seat }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string' || message.length > MAX_MSG) return;
    let m: unknown;
    try { m = JSON.parse(message); } catch { return; }
    if (!m || typeof m !== 'object' || typeof (m as { t?: unknown }).t !== 'string') return;
    const att = ws.deserializeAttachment() as Att;
    if ((m as { t: string }).t === 'begin' && att.host && !att.started) ws.serializeAttachment({ ...att, started: true });
    const out = JSON.stringify({ ...m, from: att.seat });
    for (const s of this.open(ws)) s.ws.send(out);
  }

  async webSocketClose(ws: WebSocket): Promise<void> { this.leave(ws); }
  async webSocketError(ws: WebSocket): Promise<void> { this.leave(ws); }

  /** 방장이 나가면 방을 닫는다 (설계 10절), 아니면 나머지에게 leave */
  private leave(ws: WebSocket) {
    const att = ws.deserializeAttachment() as Att | null;
    if (!att) return;
    ws.serializeAttachment(null); // close·error 가 둘 다 와도 한 번만
    for (const s of this.open(ws)) {
      s.ws.send(JSON.stringify(att.host ? { t: 'closed' } : { t: 'leave', seat: att.seat }));
      if (att.host) s.ws.close(1000, 'closed');
    }
  }
}
