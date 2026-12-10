// 그림으로 그리는 것(사람·보스)이 지금 어떤 동작·몇 번째 프레임인지. 세계 상태만 보고 정한다 (Phaser 없음)

/** x·y·t = 마지막으로 본 세계, act·cast = 마지막으로 본 공격·기술 표시(쏜 시각 등, 바뀌면 그 동작), actAnim 을 actFrom ~ actUntil 동안, diedAt = 쓰러진 시각 */
export interface Look { x: number; y: number; t: number; moving: boolean; act: number; cast: number; actAnim: 'attack' | 'cast'; actFrom: number; actUntil: number; diedAt?: number }

export const newLook = (x: number, y: number, t: number, act: number, cast = 0): Look =>
  ({ x, y, t, moving: false, act, cast, actAnim: 'attack', actFrom: 0, actUntil: 0 });

/** 세계는 초당 60번 움직이고 화면은 100 ~ 240번 그린다. 세계가 안 움직인 장면까지 멈춤으로 보면 걷기·대기가 번갈아 깜빡임.
 *  계속 공격하면 동작을 처음부터 하지 않고 hold 초만큼 늘려 이어서 돈다 (쏠 때마다 처음부터 하면 정신없음). 기술은 늘 처음부터, 도는 동안 공격이 끊지 않음 */
export function updateLook(l: Look, t: number, x: number, y: number, act: number, hold: number, cast = 0, alive = true): void {
  if (t !== l.t) { l.moving = Math.hypot(x - l.x, y - l.y) > 0.3; l.t = t; l.x = x; l.y = y; }
  if (cast !== l.cast) { l.cast = cast; l.actAnim = 'cast'; l.actFrom = t; l.actUntil = t + hold; }
  if (act !== l.act) {
    l.act = act;
    if (l.actAnim === 'cast' && t < l.actUntil) return;
    if (t >= l.actUntil) l.actFrom = t;
    l.actAnim = 'attack'; l.actUntil = t + hold;
  }
  l.diedAt = alive ? undefined : l.diedAt ?? t;
}

/** 화면 방향 → 그림 방향 번호. 0 오른쪽, 2 아래, 4 왼쪽, 6 위 */
export const dir8 = (dx: number, dy: number): number => ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;

/** 쓰러졌으면 death 를 한 번(10fps) 돌고 멈춤. 공격·기술 중이고 그 동작이 있으면 그것(cycle 초에 한 번, cast 가 없으면 attack), 아니면 움직이면 walk(10fps), 아니면 idle(3fps) */
export function pick(l: Look, t: number, anims: Record<string, { frames: number }>, cycle: number): { anim: string; frame: number } {
  if (l.diedAt !== undefined && anims.death) return { anim: 'death', frame: Math.min(anims.death.frames - 1, Math.floor((t - l.diedAt) * 10)) };
  const act = anims[l.actAnim] ? l.actAnim : 'attack';
  if (t < l.actUntil && anims[act]) return { anim: act, frame: Math.floor((t - l.actFrom) * anims[act].frames / cycle) % anims[act].frames };
  const anim = l.moving && anims.walk ? 'walk' : 'idle';
  return { anim, frame: Math.floor(t * (anim === 'walk' ? 10 : 3)) % anims[anim].frames };
}
