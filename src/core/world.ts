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
    split: false, result: 'playing', bossInvulnerable: false, pendingEvents: [], mods: opts.mods ?? HARD_MODS, fogUntil: 0,
  };
  for (let i = 0; i < playerCount; i++) {
    const spec = opts.specs?.[i] ?? DEFAULT_SPEC;
    w.players.push({
      id: i, x: (i - (playerCount - 1) / 2) * PLAYER.spacing, y: PLAYER.startY,
      hp: spec.maxHp, maxHp: spec.maxHp, alive: true, invulnUntil: 0, nextShotAt: 0, spec,
      dirX: 0, dirY: -1, shieldUntil: 0, rageUntil: 0, items: (opts.items?.[i] ?? []).map(s => ({ ...s })),
      mana: spec.maxMana, cds: { w: 0, e: 0, r: 0 }, hasteUntil: 0, hasteMul: 1, stacks: 0, stackUntil: 0, inkUntil: 0, cleanUntil: 0,
    });
  }
  w.bosses = bossFactory(w);
  return w;
}

export function addHazard(w: World, shape: Shape,
  o: { warn: number; active: number; dmg: number; tick?: number; slow?: number; byPlayer?: boolean }): Hazard {
  const warn = o.byPlayer ? o.warn : o.warn * w.mods.warn; // 난이도 예고 배율은 보스 장판만
  const h: Hazard = {
    id: w.nextId++, shape, warnUntil: w.t + warn, activeUntil: w.t + warn + o.active, dmg: o.dmg, byPlayer: o.byPlayer,
    tick: o.tick, slow: o.slow, hit: new Set(), lastTick: new Map(),
  };
  w.hazards.push(h);
  return h;
}

/** 늦게 시작하는 탄(from)은 그 전에는 멈춰 있고 맞지 않는다 */
export const started = (w: World, b: Bullet) => b.from === undefined || b.from <= w.t;
export const isActive = (w: World, h: Hazard) => w.t >= h.warnUntil && w.t < h.activeUntil;

/** 분노 시간(expert): enrage.at 초가 지나면 받는 피해가 초마다 perSec 씩 늘어남 */
export const enrageMul = (w: World) => {
  const e = w.mods.enrage;
  return e && w.t > e.at ? 1 + (w.t - e.at) * e.perSec : 1;
};

/** invuln: 맞은 뒤 무적을 따지고 새로 건다 (탄·졸개). 장판은 자기 규칙(한 번 / tick)이 있어 따지지 않는다 */
export function damage(w: World, p: Player, dmg: number, ev: GameEvent[], invuln: boolean) {
  if (!p.alive || dmg <= 0 || w.t < p.shieldUntil) return;
  if (invuln) {
    if (w.t < p.invulnUntil) return;
    p.invulnUntil = w.t + PLAYER.invuln;
  }
  if (p.spec.dodge && w.rng() < p.spec.dodge) return; // 장비 회피: 무적 검사 뒤라 피해도 무적은 걸림
  dmg *= w.mods.bossDmg * enrageMul(w) * armorFactor(p.spec.armor);
  if (p.counter && w.t < p.counter.until) { // 반격 자세: 이 피해는 0, 가까운 적에게 되돌림 (한 번)
    const c = p.counter;
    p.counter = undefined;
    const t = nearest(w, p, c.range);
    if (t) hurt(w, t, c.dmg, ev);
    return;
  }
  if (p.guard && w.t < p.guard.until) dmg *= p.guard.mul;
  if (p.wall && w.t < p.wall.until) { p.wall.taken += dmg * (1 - p.wall.mul); dmg *= p.wall.mul; }
  p.hp = Math.max(0, p.hp - dmg);
  ev.push({ type: 'hit', playerId: p.id, dmg });
}

/** 스킬 피해 배율: 분노 물약 × 점성술사 쌓기 (쓰는 순간 계산) */
function power(w: World, p: Player): number {
  const pv = p.spec.passive, stacks = pv.kind === 'stack' && w.t < p.stackUntil ? p.stacks : 0;
  return (w.t < p.rageUntil ? ITEM.rageMul : 1) * (1 + (pv.kind === 'stack' ? pv.per : 0) * stacks);
}

/** 소비 아이템 한 칸 쓰기. 빈 칸이면 아무 일 없음, 다 쓰면 칸을 지워 뒤 칸이 당겨진다 */
function useItem(w: World, p: Player, i: number, ev: GameEvent[]) {
  const s = p.items[i];
  if (!s) return;
  if (s.id === 'hp') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * ITEM.hpHeal);
  else if (s.id === 'mana') p.mana = Math.min(p.spec.maxMana, p.mana + p.spec.maxMana * ITEM.manaHeal);
  else if (s.id === 'cleanse') { p.inkUntil = 0; p.cleanUntil = w.t + ITEM.cleanseTime; for (const a of w.adds) if (a.trap === p.id && a.hp > 0) hurt(w, a, a.hp, ev); } // 방장 폰에서도 풀리게 피해로
  else if (s.id === 'shield') p.shieldUntil = w.t + ITEM.shieldTime;
  else if (s.id === 'rage') p.rageUntil = w.t + ITEM.rageTime;
  else { p.x += p.dirX * ITEM.blinkDist; p.y += p.dirY * ITEM.blinkDist; clampToArena(p, PLAYER.r); }
  if (--s.n <= 0) p.items.splice(i, 1);
  ev.push({ type: 'item', playerId: p.id, item: s.id });
}

/** 보스·졸개 피해는 모두 여기로. 보스 무적(성능 시험)이면 보스는 안 깎는다. stun 은 보스만 기절.
 *  ev 를 주면 dmg 사건을 넣는다 (멀티에서 방장에게 보냄) */
export function hurt(w: World, t: Boss | Add, dmg: number, ev?: GameEvent[], stun?: number) {
  const isBoss = w.bosses.includes(t as Boss);
  if (!(w.bossInvulnerable && isBoss)) t.hp -= dmg;
  if (stun && isBoss) (t as Boss).stunUntil = Math.max((t as Boss).stunUntil ?? 0, w.t + stun);
  ev?.push(stun ? { type: 'dmg', target: t.id, dmg, stun } : { type: 'dmg', target: t.id, dmg });
}

export const hidden = (w: World, b: Boss) => b.hiddenUntil !== undefined && w.t < b.hiddenUntil;
/** 맞힐 수 있는 것: 땅속에 숨지 않은 보스 + 졸개 */
const targets = (w: World): (Boss | Add)[] => [...w.bosses.filter(b => !hidden(w, b)), ...w.adds];

/** range 안 가장 가까운 보스·졸개 */
function nearest(w: World, p: Player, range: number): Boss | Add | undefined {
  let best: Boss | Add | undefined, bd = range;
  for (const t of targets(w)) {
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
  const pv = p.spec.passive;
  if (pv.kind === 'stack') { // 이번 스킬은 쌓기 전 배율, 다음 스킬부터 +1
    p.stacks = Math.min(pv.max, (w.t < p.stackUntil ? p.stacks : 0) + 1);
    p.stackUntil = w.t + pv.keep;
  }
}

/** 스킬 효과. 대상을 못 찾아 쓰지 못하면 false */
function applySkill(w: World, p: Player, s: SkillSpec): boolean {
  switch (s.kind) {
    case 'guard': p.guard = { until: w.t + s.time, mul: s.mul }; return true;
    case 'invuln': p.shieldUntil = Math.max(p.shieldUntil, w.t + s.time); return true;
    case 'haste': p.hasteUntil = w.t + s.time; p.hasteMul = s.mul; return true;
    case 'counter': p.counter = { until: w.t + s.time, dmg: s.dmg * power(w, p), range: s.range }; return true;
    case 'wall': p.wall = { until: w.t + s.time, mul: s.mul, dmg: s.dmg * power(w, p), r: s.blastR, per: s.blastPer, taken: 0 }; return true;
    case 'zone': {
      const t = nearest(w, p, s.range);
      if (!t) return false;
      const shape: Shape = s.shape === 'circle' ? { k: 'circle', x: t.x, y: t.y, r: s.size }
        : { k: 'tri', pts: [0, 1, 2].map(i => ({ x: t.x + Math.cos(-Math.PI / 2 + i * 2 * Math.PI / 3) * s.size, y: t.y + Math.sin(-Math.PI / 2 + i * 2 * Math.PI / 3) * s.size })) };
      addHazard(w, shape, { warn: 0, active: s.time, dmg: s.dmg * power(w, p), tick: s.tick, byPlayer: true });
      return true;
    }
    case 'meteors': {
      const t = nearest(w, p, s.range);
      if (!t) return false;
      for (let i = 0; i < s.count; i++) {
        const a = w.rng() * Math.PI * 2, d = Math.sqrt(w.rng()) * s.spread;
        addHazard(w, { k: 'circle', x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d, r: s.r },
          { warn: s.over * i / s.count, active: 0.2, dmg: s.dmg * power(w, p), byPlayer: true });
      }
      return true;
    }
    case 'backshot': { // 가장 가까운 적 반대쪽으로 뛰면서 그 적에게 화살을 부채꼴로
      const t = nearest(w, p, s.range);
      if (!t) return false;
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      p.dash = { dx: -Math.cos(a), dy: -Math.sin(a), left: s.dist, speed: s.speed, dmg: 0, stun: 0, noHit: true };
      for (let i = 0; i < s.arrows; i++) {
        const b = a + (i - (s.arrows - 1) / 2) * s.spread;
        w.shots.push({ x: p.x, y: p.y, vx: Math.cos(b) * s.speed, vy: Math.sin(b) * s.speed, dmg: s.dmg * power(w, p), until: w.t + s.range / s.speed, by: p.id });
      }
      return true;
    }
    default: return false; // 쏘기·돌진은 Q 전용
  }
}

/** Q: 가장 가까운 보스·졸개 쪽으로 쏘기(사거리 안) 또는 돌진(거리 무관). 대상이 없으면 쓰지 않는다 */
function castQ(w: World, p: Player, moving: boolean) {
  const q = p.spec.q;
  const best = nearest(w, p, q.kind === 'shot' ? q.range : Infinity);
  if (!best) return;
  const a = Math.atan2(best.y - p.y, best.x - p.x);
  if (q.kind === 'shot')
    w.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * q.speed, vy: Math.sin(a) * q.speed,
      dmg: q.dmg * power(w, p), until: w.t + q.range / q.speed, pierce: q.pierce || undefined, hit: q.pierce ? new Set() : undefined, by: p.id });
  else p.dash = { dx: Math.cos(a), dy: Math.sin(a), left: q.dist, speed: q.speed, dmg: q.dmg * power(w, p), stun: q.stun };
  const pv = p.spec.passive;
  p.nextShotAt = w.t + q.cd * (moving && pv.kind === 'moveCd' ? pv.mul : 1); // 궁수: 움직이며 쏘면 빨리
}

/** 방패 돌진 한 조각: 남은 거리만큼 가다가 보스·졸개에 닿으면 한 번 맞히고 그 자리에서 멈춘다 */
function dashStep(w: World, p: Player, dt: number, ev: GameEvent[]) {
  const d = p.dash!, s = Math.min(d.speed * dt, d.left);
  p.x += d.dx * s; p.y += d.dy * s; d.left -= s;
  clampToArena(p, PLAYER.r);
  const hit = d.noHit ? undefined : targets(w).find(t => Math.hypot(t.x - p.x, t.y - p.y) <= t.r + PLAYER.r);
  if (hit) hurt(w, hit, d.dmg, ev, d.stun);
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
    const slow = w.t < p.cleanUntil ? 0 : Math.max(0, ...w.hazards
      .filter(h => h.slow && isActive(w, h) && contains(h.shape, p.x, p.y)).map(h => h.slow!));
    if (p.dash) dashStep(w, p, dt, ev);
    else {
      const v = p.spec.speed * (w.t < p.hasteUntil ? p.hasteMul : 1) * (1 - slow) * dt * k;
      p.x += inp.mx * v; p.y += inp.my * v;
      for (const h of w.hazards) // 모래 늪: 가운데로 끌림 (끌림 면역 빼고)
        if (h.pull && !p.spec.pullImmune && w.t >= p.cleanUntil && h.shape.k === 'circle' && isActive(w, h) && contains(h.shape, p.x, p.y)) {
          const c = h.shape, d = Math.hypot(c.x - p.x, c.y - p.y), s = Math.min(h.pull * dt, d);
          if (d > 0) { p.x += (c.x - p.x) / d * s; p.y += (c.y - p.y) / d * s; }
        }
      clampToArena(p, PLAYER.r);
    }
    const bubble = w.adds.find(a => a.trap === p.id && a.hp > 0); // 물방울 감옥: 가운데에 묶임 (돌진·뒤로 뛰기도)
    if (bubble) { p.x = bubble.x; p.y = bubble.y; p.dash = undefined; }
    if (inp.q && w.t >= p.nextShotAt && !p.dash) castQ(w, p, len > 0);
  }
  for (const p of w.players) if (p.alive && !p.remote) {
    p.hp = Math.min(p.maxHp, p.hp + p.spec.hpRegen * dt);
    p.mana = Math.min(p.spec.maxMana, p.mana + p.spec.manaRegen * dt);
    const wl = p.wall;
    if (wl && w.t >= wl.until) { // 철벽 끝: 반경 안 적 모두에 폭발
      p.wall = undefined;
      for (const t of targets(w)) if (Math.hypot(t.x - p.x, t.y - p.y) <= wl.r) hurt(w, t, wl.dmg + wl.taken * wl.per, ev);
    }
  }

  for (const b of w.bosses) {
    if (b.move && w.t >= b.move.at) { b.x = b.move.x; b.y = b.move.y; b.move = undefined; clampToArena(b, b.r); }
    if (hidden(w, b) || (b.stunUntil !== undefined && w.t < b.stunUntil)) continue;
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
  for (const h of w.hazards) { // 회오리: 가장 가까운 산 사람 쪽으로
    if (!h.chase || h.shape.k !== 'circle') continue;
    const c = h.shape;
    let near: Player | undefined, nd = Infinity;
    for (const p of w.players) { const d = Math.hypot(p.x - c.x, p.y - c.y); if (p.alive && d < nd) { nd = d; near = p; } }
    if (near && nd > 0) { const s = Math.min(h.chase * dt, nd); c.x += (near.x - c.x) / nd * s; c.y += (near.y - c.y) / nd * s; clampToArena(c, c.r); }
  }

  // 내 탄 → 보스·졸개
  w.shots = w.shots.filter(s => {
    if (w.t >= s.until) return false;
    if (s.ghost) return true; // 다른 사람 탄: 그 사람 폰이 맞힘을 계산
    const hit = targets(w).find(t => !s.hit?.has(t.id) && Math.hypot(t.x - s.x, t.y - s.y) <= t.r);
    if (!hit) return true;
    hurt(w, hit, s.dmg, ev);
    s.hit?.add(hit.id);
    return !!s.pierce;
  });

  // 장판·탄 → 사람
  for (const p of w.players) {
    if (p.remote) continue; // 인형은 그 사람 폰이 판정
    for (const h of w.hazards) {
      if (h.byPlayer || !isActive(w, h) || !contains(h.shape, p.x, p.y)) continue;
      if (h.tick) {
        const last = h.lastTick.get(p.id);
        if (last === undefined || w.t - last >= h.tick - 1e-9) { h.lastTick.set(p.id, w.t); damage(w, p, h.dmg, ev, false); }
      } else if (!h.hit.has(p.id)) { h.hit.add(p.id); damage(w, p, h.dmg, ev, false); if (h.ink && w.t >= p.shieldUntil) p.inkUntil = w.t + h.ink; }
    }
    for (const b of w.bullets)
      if (started(w, b) && Math.hypot(b.x - p.x, b.y - p.y) <= b.r + PLAYER.r) damage(w, p, b.dmg, ev, true);
    for (const a of w.adds)
      if (a.hp > 0 && Math.hypot(a.x - p.x, a.y - p.y) <= a.r + PLAYER.r) damage(w, p, a.dmg, ev, true);
  }

  // 내 스킬 장판 → 보스·졸개 (사람과 같은 tick / 한 번 규칙). 원은 몸에 닿으면, 삼각형은 중심이 안에 있으면
  for (const h of w.hazards) {
    if (!h.byPlayer || h.ghost || !isActive(w, h)) continue;
    const s = h.shape;
    for (const t of targets(w)) {
      if (s.k === 'circle' ? Math.hypot(t.x - s.x, t.y - s.y) > s.r + t.r : !contains(s, t.x, t.y)) continue;
      if (h.tick) {
        const last = h.lastTick.get(t.id);
        if (last === undefined || w.t - last >= h.tick - 1e-9) { h.lastTick.set(t.id, w.t); hurt(w, t, h.dmg, ev); }
      } else if (!h.hit.has(t.id)) { h.hit.add(t.id); hurt(w, t, h.dmg, ev); }
    }
  }

  w.hazards = w.hazards.filter(h => w.t < h.activeUntil);
  w.bullets = w.bullets.filter(b => w.t < b.until);
  w.adds = w.adds.filter(a => a.hp > 0 && (a.until === undefined || w.t < a.until));

  ev.push(...w.pendingEvents.splice(0));
  for (const p of w.players) if (p.hp <= 0 && !p.remote) { p.alive = false; p.wall = undefined; }
  if (w.follower) return ev; // 보스를 지우고 승패를 정하는 것은 방장 폰
  for (const b of w.bosses) if (b.hp <= 0) ev.push({ type: 'bossDown', bossId: b.id });
  w.bosses = w.bosses.filter(b => b.hp > 0);
  if (w.bosses.length === 0) { w.result = 'win'; ev.push({ type: 'win' }); }
  else if (w.players.every(p => !p.alive)) { w.result = 'lose'; ev.push({ type: 'lose' }); }
  return ev;
}
