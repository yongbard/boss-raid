// Worker 입구: /ws/{방 코드}(?create=1) 은 그 코드의 방으로, /health 는 ok
import { normalizeCode } from '../net/code';
export { Room } from './room';

export default {
  async fetch(req, env): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path === '/health') return new Response('ok');
    const m = path.match(/^\/ws\/([^/]+)$/);
    if (!m) return new Response('not found', { status: 404 });
    if (normalizeCode(m[1]) !== m[1]) return new Response('bad code', { status: 400 });
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
  },
} satisfies ExportedHandler<Env>;
