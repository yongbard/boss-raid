// 그림으로 그리는 것(사람·보스)이 지금 어떤 동작·몇 번째 프레임인지. 세계 상태만 보고 정한다 (Phaser 없음)

/** x·y·t = 마지막으로 본 세계, act = 마지막으로 본 공격 표시(쏜 시각 등, 바뀌면 공격), actFrom ~ actUntil = 공격 동작 */
export interface Look { x: number; y: number; t: number; moving: boolean; act: number; actFrom: number; actUntil: number }

export const newLook = (x: number, y: number, t: number, act: number): Look =>
  ({ x, y, t, moving: false, act, actFrom: 0, actUntil: 0 });

/** 세계는 초당 60번 움직이고 화면은 100 ~ 240번 그린다. 세계가 안 움직인 장면까지 멈춤으로 보면 걷기·대기가 번갈아 깜빡임.
 *  계속 공격하면 동작을 처음부터 하지 않고 hold 초만큼 늘려 이어서 돈다 (쏠 때마다 처음부터 하면 정신없음) */
export function updateLook(l: Look, t: number, x: number, y: number, act: number, hold: number): void {
  if (t !== l.t) { l.moving = Math.hypot(x - l.x, y - l.y) > 0.3; l.t = t; l.x = x; l.y = y; }
  if (act !== l.act) { if (t >= l.actUntil) l.actFrom = t; l.act = act; l.actUntil = t + hold; }
}

/** 화면 방향 → 그림 방향 번호. 0 오른쪽, 2 아래, 4 왼쪽, 6 위 */
export const dir8 = (dx: number, dy: number): number => ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;

/** 공격 중이고 공격 동작이 있으면 attack (cycle 초에 한 번 돎), 아니면 움직이면 walk(10fps), 아니면 idle(3fps) */
export function pick(l: Look, t: number, anims: Record<string, { frames: number }>, cycle: number): { anim: string; frame: number } {
  if (t < l.actUntil && anims.attack) return { anim: 'attack', frame: Math.floor((t - l.actFrom) * anims.attack.frames / cycle) % anims.attack.frames };
  const anim = l.moving && anims.walk ? 'walk' : 'idle';
  return { anim, frame: Math.floor(t * (anim === 'walk' ? 10 : 3)) % anims[anim].frames };
}
