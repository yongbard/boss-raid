// 규칙 한 조각(dt) 진행. 화면·서버와 무관한 순수 코드
import type { Add, Boss, Bullet, GameEvent, Hazard, Mods, Player, PlayerInput, PlayerSpec, Shape, SkillKey, SkillSpec, Slot, World } from './types';
import { ITEM } from '../data/items';
import { makeRng } from './rng';
import { clampToArena, contains } from './geom';
import { DEFAULT_SPEC, PLAYER } from '../data/player';
import { HARD_MODS } from '../data/difficulty';
import { armorFactor } from './stats';

export function createWorld(seed: number, playerCount: number, bossFactory: (w: World) => Boss[],
  opts: { specs?: PlayerSpec[]; items?: Slot[][]; mods?: Mods } = {}): World {
  const w: World = {
    t: 0, rng: makeRng(seed), nextId: playerCount, players: [], bosses: [], hazards: [], bullets: [], adds: [], shots: [],
    split: false, result: 'playing', bossInvulnerable: false, pendingEvents: [], mods: opts.mods ?? HARD_MODS,
  };
  for (let i = 0; i < playerCount; i++) {
    const spec = opts.specs?.[i] ?? DEFAULT_SPEC;
    w.players.push({
      id: i, x: (i - (playerCount - 1) / 2) * PLAYER.spacing, y: PLAYER.startY,
      hp: spec.maxHp, maxHp: spec.maxHp, alive: true, invulnUntil: 0, nextShotAt: 0, spec,
      dirX: 0, dirY: -1, shieldUntil: 0, rageUntil: 0, items: (opts.items?.[i] ?? []).map(s => ({ ...s })),
      mana: spec.maxMana, cds: { w: 0, e: 0, r: 0 }, hasteUntil: 0, hasteMul: 1, stacks: 0, stackUntil: 0,
    });
  }
  w.bosses = bossFactory(w);
  return w;
}

export function addHazard(w: World, shape: Shape,
  o: { warn: number; active: number; dmg: number; tick?: number; slow?: number }): Hazard {
  const h: Hazard = {
    id: w.nextId++, shape, warnUntil: w.t + o.warn * w.mods.warn, activeUntil: w.t + o.warn * w.mods.warn + o.active, dmg: o.dmg,
    tick: o.tick, slow: o.slow, hit: new Set(), lastTick: new Map(),
  };
  w.hazards.push(h);
  return h;
}

/** 늦게 시작하는 탄(from)은 그 전에는 멈춰 있고 맞지 않는다 */
export const started = (w: World, b: Bullet) => b.from === undefined || b.from <= w.t;
export const isActive = (w: World, h: Hazard) => w.t >= h.warnUntil && w.t < h.activeUntil;

/** invuln: 맞은 뒤 무적을 따지고 새로 건다 (탄·졸개). 장판은 자기 규칙(한 번 / tick)이 있어 따지지 않는다 */
export function damage(w: World, p: Player, dmg: number, ev: GameEvent[], invuln: boolean) {
  if (!p.alive || dmg <= 0 || w.t < p.shieldUntil) return;
  if (invuln) {
    if (w.t < p.invulnUntil) return;
    p.invulnUntil = w.t + PLAYER.invuln;
  }
  dmg *= w.mods.bossDmg * armorFactor(p.spec.armor);
  if (p.counter && w.t < p.counter.until) { // 반격 자세: 이 피해는 0, 가까운 적에게 되돌림 (한 번)
    const c = p.counter;
    p.counter = undefined;
    const t = nearest(w, p, c.range);
    if (t) hurt(w, t, c.dmg);
    return;
  }
  if (p.guard && w.t < p.guard.until) dmg *= p.guard.mul;
  if (p.wall && w.t < p.wall.until) { p.wall.taken += dmg * (1 - p.wall.mul); dmg *= p.wall.mul; }
  p.hp = Math.max(0, p.hp - dmg);
  ev.push({ type: 'hit', playerId: p.id, dmg });
}

const rage = (w: World, p: Player) => (w.t < p.rageUntil ? ITEM.rageMul : 1);

/** 소비 아이템 한 칸 쓰기. 빈 칸이면 아무 일 없음, 다 쓰면 칸을 지워 뒤 칸이 당겨진다 */
function useItem(w: World, p: Player, i: number, ev: GameEvent[]) {
  const s = p.items[i];
  if (!s) return;
  if (s.id === 'hp') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * ITEM.hpHeal);
  else if (s.id === 'shield') p.shieldUntil = w.t + ITEM.shieldTime;
  else if (s.id === 'rage') p.rageUntil = w.t + ITEM.rageTime;
  else { p.x += p.dirX * ITEM.blinkDist; p.y += p.dirY * ITEM.blinkDist; clampToArena(p, PLAYER.r); }
  if (--s.n <= 0) p.items.splice(i, 1);
  ev.push({ type: 'item', playerId: p.id, item: s.id });
}

/** 보스 무적(성능 시험)이면 보스는 안 깎는다 */
function hurt(w: World, t: Boss | Add, dmg: number) {
  if (!(w.bossInvulnerable && w.bosses.includes(t as Boss))) t.hp -= dmg;
}

/** range 안 가장 가까운 보스·졸개 */
function nearest(w: World, p: Player, range: number): Boss | Add | undefined {
  let best: Boss | Add | undefined, bd = range;
  for (const t of [...w.bosses, ...w.adds]) {
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d <= bd) { bd = d; best = t; }
  }
  return best;
}

/** W·E·R: 배웠고, 대기가 끝났고, 마나가 있고, 효과를 냈을 때만 마나·대기를 쓴다 */
function castSkill(w: World, p: Player, k: SkillKey) {
  const s = p.spec[k];
  if (!s || w.t < p.cds[k] || p.mana < s.mana || !applySkill(w, p, s)) return;
  p.mana -= s.mana;
  p.cds[k] = w.t + s.cd;
}

/** 스킬 효과. 대상을 못 찾아 쓰지 못하면 false */
function applySkill(w: World, p: Player, s: SkillSpec): boolean {
  switch (s.kind) {
    case 'guard': p.guard = { until: w.t + s.time, mul: s.mul }; return true;
    case 'invuln': p.shieldUntil = Math.max(p.shieldUntil, w.t + s.time); return true;
    case 'haste': p.hasteUntil = w.t + s.time; p.hasteMul = s.mul; return true;
    case 'counter': p.counter = { until: w.t + s.time, dmg: s.dmg, range: s.range }; return true;
    case 'wall': p.wall = { until: w.t + s.time, mul: s.mul, dmg: s.dmg, r: s.blastR, per: s.blastPer, taken: 0 }; return true;
    default: return false; // shortcut: 나머지 종류는 2b 과제 2~4
  }
}

/** Q: 가장 가까운 보스·졸개 쪽으로 쏘기(사거리 안) 또는 돌진(거리 무관). 대상이 없으면 쓰지 않는다 */
function castQ(w: World, p: Player) {
  const q = p.spec.q;
  const best = nearest(w, p, q.kind === 'shot' ? q.range : Infinity);
  if (!best) return;
  const a = Math.atan2(best.y - p.y, best.x - p.x);
  if (q.kind === 'shot')
    w.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * q.speed, vy: Math.sin(a) * q.speed,
      dmg: q.dmg * rage(w, p), until: w.t + q.range / q.speed, pierce: q.pierce || undefined, hit: q.pierce ? new Set() : undefined });
  else p.dash = { dx: Math.cos(a), dy: Math.sin(a), left: q.dist, speed: q.speed, dmg: q.dmg * rage(w, p), stun: q.stun };
  p.nextShotAt = w.t + q.cd;
}

/** 방패 돌진 한 조각: 남은 거리만큼 가다가 보스·졸개에 닿으면 한 번 맞히고 그 자리에서 멈춘다 */
function dashStep(w: World, p: Player, dt: number) {
  const d = p.dash!, s = Math.min(d.speed * dt, d.left);
  p.x += d.dx * s; p.y += d.dy * s; d.left -= s;
  clampToArena(p, PLAYER.r);
  const hit = [...w.bosses, ...w.adds].find(t => Math.hypot(t.x - p.x, t.y - p.y) <= t.r + PLAYER.r);
  if (hit) {
    const isBoss = w.bosses.includes(hit as Boss);
    if (!(w.bossInvulnerable && isBoss)) hit.hp -= d.dmg;
    if (isBoss) (hit as Boss).stunUntil = w.t + d.stun;
  }
  if (hit || d.left <= 1e-9) p.dash = undefined;
}

export function step(w: World, dt: number, inputs: PlayerInput[], think: (w: World, b: Boss) => void): GameEvent[] {
  if (w.result !== 'playing') return [];
  const ev: GameEvent[] = [];
  w.t += dt;

  for (const p of w.players) {
    const inp = inputs.find(i => i.id === p.id);
    if (!p.alive || !inp) continue;
    if (inp.item !== undefined) useItem(w, p, inp.item, ev);
    if (inp.cast) castSkill(w, p, inp.cast);
    const len = Math.hypot(inp.mx, inp.my), k = len > 1 ? 1 / len : 1;
    if (len > 0) { p.dirX = inp.mx / len; p.dirY = inp.my / len; }
    const slow = Math.max(0, ...w.hazards
      .filter(h => h.slow && isActive(w, h) && contains(h.shape, p.x, p.y)).map(h => h.slow!));
    if (p.dash) dashStep(w, p, dt);
    else {
      const v = p.spec.speed * (w.t < p.hasteUntil ? p.hasteMul : 1) * (1 - slow) * dt * k;
      p.x += inp.mx * v; p.y += inp.my * v;
      clampToArena(p, PLAYER.r);
    }
    if (inp.q && w.t >= p.nextShotAt && !p.dash) castQ(w, p);
  }
  for (const p of w.players) if (p.alive) {
    p.hp = Math.min(p.maxHp, p.hp + p.spec.hpRegen * dt);
    p.mana = Math.min(p.spec.maxMana, p.mana + p.spec.manaRegen * dt);
    const wl = p.wall;
    if (wl && w.t >= wl.until) { // 철벽 끝: 반경 안 적 모두에 폭발
      p.wall = undefined;
      for (const t of [...w.bosses, ...w.adds]) if (Math.hypot(t.x - p.x, t.y - p.y) <= wl.r) hurt(w, t, wl.dmg + wl.taken * wl.per);
    }
  }

  for (const b of w.bosses) {
    if (b.stunUntil !== undefined && w.t < b.stunUntil) continue;
    think(w, b);
    const c = b.charge;
    if (c && w.t >= c.from && w.t < c.until) { b.x += c.vx * dt; b.y += c.vy * dt; clampToArena(b, b.r); }
  }

  for (const a of w.adds) {
    let near: Player | undefined, nd = Infinity;
    for (const p of w.players) {
      const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (p.alive && d < nd) { nd = d; near = p; }
    }
    if (near && nd > 0) { const s = Math.min(a.speed * dt, nd); a.x += (near.x - a.x) / nd * s; a.y += (near.y - a.y) / nd * s; }
  }
  for (const b of w.bullets) if (started(w, b)) { b.x += b.vx * dt; b.y += b.vy * dt; }
  for (const s of w.shots) { s.x += s.vx * dt; s.y += s.vy * dt; }

  // 내 탄 → 보스·졸개
  w.shots = w.shots.filter(s => {
    if (w.t >= s.until) return false;
    const hit = [...w.bosses, ...w.adds].find(t => !s.hit?.has(t.id) && Math.hypot(t.x - s.x, t.y - s.y) <= t.r);
    if (!hit) return true;
    if (!(w.bossInvulnerable && w.bosses.includes(hit as Boss))) hit.hp -= s.dmg;
    s.hit?.add(hit.id);
    return !!s.pierce;
  });

  // 장판·탄 → 사람
  for (const p of w.players) {
    for (const h of w.hazards) {
      if (!isActive(w, h) || !contains(h.shape, p.x, p.y)) continue;
      if (h.tick) {
        const last = h.lastTick.get(p.id);
        if (last === undefined || w.t - last >= h.tick - 1e-9) { h.lastTick.set(p.id, w.t); damage(w, p, h.dmg, ev, false); }
      } else if (!h.hit.has(p.id)) { h.hit.add(p.id); damage(w, p, h.dmg, ev, false); }
    }
    for (const b of w.bullets)
      if (started(w, b) && Math.hypot(b.x - p.x, b.y - p.y) <= b.r + PLAYER.r) damage(w, p, b.dmg, ev, true);
    for (const a of w.adds)
      if (Math.hypot(a.x - p.x, a.y - p.y) <= a.r + PLAYER.r) damage(w, p, a.dmg, ev, true);
  }

  w.hazards = w.hazards.filter(h => w.t < h.activeUntil);
  w.bullets = w.bullets.filter(b => w.t < b.until);
  w.adds = w.adds.filter(a => a.hp > 0);

  ev.push(...w.pendingEvents.splice(0));
  for (const b of w.bosses) if (b.hp <= 0) ev.push({ type: 'bossDown', bossId: b.id });
  w.bosses = w.bosses.filter(b => b.hp > 0);
  for (const p of w.players) if (p.hp <= 0) { p.alive = false; p.wall = undefined; }
  if (w.bosses.length === 0) { w.result = 'win'; ev.push({ type: 'win' }); }
  else if (w.players.every(p => !p.alive)) { w.result = 'lose'; ev.push({ type: 'lose' }); }
  return ev;
}
