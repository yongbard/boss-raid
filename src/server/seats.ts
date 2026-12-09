// 방 자리: 누가 들어올 수 있는지. 소켓마다 Att 를 붙여 둔다 (serializeAttachment, 방이 잠들어도 남음)
export interface Att { seat: number; host: boolean; started: boolean }
export const MAX_SEATS = 4;
export type Admit = { ok: true; seat: number; host: boolean } | { ok: false; why: 'taken' | 'none' | 'full' | 'started' };

/** now = 지금 방에 붙은 소켓들, create = 방 만들기 */
export function admit(now: Att[], create: boolean): Admit {
  if (create) return now.length ? { ok: false, why: 'taken' } : { ok: true, seat: 0, host: true };
  const host = now.find(a => a.host);
  if (!host) return { ok: false, why: 'none' };
  if (now.length >= MAX_SEATS) return { ok: false, why: 'full' };
  if (host.started) return { ok: false, why: 'started' };
  let seat = 0;
  while (now.some(a => a.seat === seat)) seat++;
  return { ok: true, seat, host: false };
}
