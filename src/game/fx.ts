// 보스 장판 연출 (그림 파일 없이 도형): 예고 진행도, 터진 뒤 BURST 초 동안의 뿌리·기둥·솟음·촉수·번개, 포자 비 그림자, 해일 벽 조각
import Phaser from 'phaser';
import type { Bullet, Hazard, World } from '../core/types';
import type { BossId } from '../core/bosses';
import { HIT } from '../data/hit';
import type { Decals } from './decal';

export const THEME: Record<BossId, number> = { mushroom: 0xa060d0, queen: 0xe0601a, deep: 0x30b0c0 }; // 보스 장판 색
export const LETHAL = 0xff2020;
export const BURST = 0.4; // 터진 뒤 연출 시간(초)

type G = Phaser.GameObjects.Graphics;
const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

/** 예고 진행도 0 ~ 1 (다 차면 터짐) */
export const progress = (w: World, h: Hazard) => Math.min(1, Math.max(0, (w.t - h.warnFrom) / Math.max(1e-6, h.warnUntil - h.warnFrom)));
/** 솟았다 들어감: 앞 30% 동안 0 → 1, 나머지 동안 1 → 0 */
const up = (k: number) => (k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7);
/** 장판마다 같은 무작위 (폰마다 같게 보이도록 id 로) */
const rnd = (id: number, j: number) => { const s = Math.sin(id * 12.9898 + j * 78.233) * 43758.5453; return s - Math.floor(s); };

export function drawFx(g: G, w: World, h: Hazard) {
  const s = h.shape, k = (w.t - h.warnUntil) / BURST; // k < 0 예고 중, 0 ~ 1 터진 뒤
  if (s.k === 'circle') {
    const { x, y, r } = s;
    if (h.fx === 'drop') {
      if (k < 0) { // 커지는 그림자 + 위에서 떨어지는 덩어리
        const p = progress(w, h);
        g.fillStyle(0x000000, 0.55).fillEllipse(x, y, r * 2 * p, r * 0.8 * p);
        const cy = y - 320 * (1 - p);
        g.fillStyle(0x6a3a8a, 1).fillCircle(x, cy, r * 0.42).fillStyle(0xc090e0, 1).fillCircle(x - r * 0.12, cy - r * 0.12, r * 0.12);
      } else if (k < 1) g.lineStyle(5, THEME.mushroom, 1 - k).strokeCircle(x, y, r * (0.6 + 0.7 * k));
    } else if (h.fx === 'puddle' && k >= 0 && w.t < h.activeUntil) { // 일렁이는 독 얼룩
      for (let j = 0; j < 3; j++) {
        const a = w.t * 0.8 + j * 2.1;
        g.fillStyle(0x8a40b0, 0.3).fillCircle(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, r * 0.5);
      }
    } else if (h.fx === 'root' && k >= 0 && k < 1) { // 뾰족한 뿌리 넷
      const u = up(k);
      for (let j = 0; j < 4; j++) {
        const a = rnd(h.id, j) * Math.PI * 2, d = r * 0.5 * rnd(h.id, j + 9), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.5, bw = r * 0.3;
        g.fillStyle(0x7a5230, 1).fillTriangle(bx - bw, by, bx + bw, by, bx, by - r * 1.9 * u).lineStyle(2, 0x2a180a, 1).strokeTriangle(bx - bw, by, bx + bw, by, bx, by - r * 1.9 * u);
        g.lineStyle(3, 0xc8a070, 1).lineBetween(bx, by - r * 1.9 * u, bx + bw * 0.4, by);
      }
    } else if (h.fx === 'pillar' && k >= 0 && k < 1) { // 솟는 모래 기둥
      const u = up(k), hh = r * 1.9 * u, cw = r * 0.9;
      g.fillStyle(0xb07a3a, 1).fillRect(x - cw / 2, y - hh, cw, hh).fillEllipse(x, y, cw, cw * 0.4);
      g.fillStyle(0xf0c878, 1).fillEllipse(x, y - hh, cw, cw * 0.4);
    } else if (h.fx === 'rise') {
      if (k < 0) { // 들끓는 모래
        for (let j = 0; j < 7; j++) {
          const a = rnd(h.id, j) * Math.PI * 2, d = r * 0.75 * rnd(h.id, j + 20), b = 0.5 + 0.5 * Math.sin(w.t * 14 + j * 1.7);
          g.fillStyle(0xd09a50, 0.8).fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 4 + 6 * b);
        }
      } else if (k < 1) { // 사방으로 튀는 파편
        for (let j = 0; j < 10; j++) {
          const a = (j / 10) * Math.PI * 2 + rnd(h.id, j), d = r * (0.3 + 0.9 * k), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
          g.fillStyle(0xd8a860, 1 - k).fillTriangle(px, py - 10, px - 6, py + 6, px + 6, py + 6);
        }
      }
    }
  } else if (s.k === 'rect' && k >= 0 && k < 1) {
    const c = Math.cos(s.angle), n = Math.sin(s.angle);
    if (h.fx === 'tentacle') { // 굵은 촉수가 끝까지 뻗었다가 흐려짐, 빨판 점
      const len = s.len * Math.min(1, k / 0.2), hw = s.w * 0.3, a = 1 - Math.max(0, k - 0.5) * 2;
      const pts = [V(s.x - n * hw, s.y + c * hw), V(s.x + n * hw, s.y - c * hw), V(s.x + c * len, s.y + n * len)];
      g.fillStyle(0x5a2240, a).fillPoints(pts, true).lineStyle(3, 0x2a0a1a, a).strokePoints(pts, true);
      for (let d = 60; d < len - 40; d += 55) {
        const t = 1 - d / s.len;
        g.fillStyle(0xe8a8c0, a).fillCircle(s.x + c * d + n * hw * 0.4 * t, s.y + n * d - c * hw * 0.4 * t, 5 * t + 2);
      }
    } else if (h.fx === 'bolt') { // 깜빡이는 지그재그 번개
      const f = Math.floor(w.t * 30), pts: Phaser.Math.Vector2[] = [];
      for (let d = 0; d <= s.len; d += 40) { const o = (rnd(h.id + f, d) - 0.5) * s.w * 0.8; pts.push(V(s.x + c * d - n * o, s.y + n * d + c * o)); }
      g.lineStyle(9, 0xfff080, 0.6 * (1 - k)).strokePoints(pts).lineStyle(3, 0xffffff, 1 - k).strokePoints(pts);
    }
  }
}

/** drawFx 의 그림판 (흰·회색 그림에 보스 색). 같은 시간표, 그림이 없으면 false → drawFx 도형 */
export function fxArt(D: Decals, w: World, h: Hazard): boolean {
  if (!D.has('fx_root')) return false;
  const s = h.shape, k = (w.t - h.warnUntil) / BURST;
  if (s.k === 'circle') {
    const { x, y, r } = s;
    if (h.fx === 'drop') {
      if (k < 0) { // 커지는 그림자 + 위에서 떨어지는 덩어리
        const p = progress(w, h);
        D.img('fx_tele_fill', x, y, r * 2 * p, r * 0.8 * p, { tint: 0x000000, alpha: 0.6, depth: 2.4 });
        D.img('fx_blob', x, y - 320 * (1 - p), r * 0.9, r * 0.9, { tint: 0xb070e0, depth: 5 });
      } else if (k < 1) D.img('fx_shock', x, y, r * 2 * (0.6 + 0.7 * k), r * 2 * (0.6 + 0.7 * k), { tint: THEME.mushroom, alpha: 1 - k, add: true, depth: 2.4 });
    } else if (h.fx === 'puddle' && k >= 0 && w.t < h.activeUntil) // 일렁이는 독 웅덩이
      D.img('fx_puddle', x, y, r * 2.1, r * 2.1, { rot: w.t * 0.4 + h.id, tint: 0x9a48c8, alpha: 0.75, depth: 2.3 });
    else if (h.fx === 'root' && k >= 0 && k < 1) { // 솟았다 들어가는 뿌리 가시 넷
      const u = up(k);
      for (let j = 0; j < 4; j++) {
        const a = rnd(h.id, j) * Math.PI * 2, d = r * 0.5 * rnd(h.id, j + 9), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.5;
        D.img('fx_root', bx, by, r * 0.6, r * 1.9 * u, { oy: 1, tint: 0xa0703a, depth: 4 + by / 10000 });
      }
    } else if (h.fx === 'pillar' && k >= 0 && k < 1) { // 솟는 모래 기둥
      D.img('fx_pillar', x, y + r * 0.2, r * 0.95, r * 2 * up(k), { oy: 1, tint: 0xd8a860, depth: 4 + y / 10000 });
    } else if (h.fx === 'rise') {
      if (k < 0) D.img('fx_puddle', x, y, r * 1.8 * (0.9 + 0.1 * Math.sin(w.t * 14)), r * 1.8, { rot: w.t * 2, tint: 0xd09a50, alpha: 0.85, depth: 2.3 }); // 들끓는 모래
      else if (k < 1) for (let j = 0; j < 10; j++) { // 사방으로 튀는 파편
        const a = (j / 10) * Math.PI * 2 + rnd(h.id, j), d = r * (0.3 + 0.9 * k);
        D.img('fx_shard', x + Math.cos(a) * d, y + Math.sin(a) * d - 40 * Math.sin(k * Math.PI), 22, 22, { rot: k * 6 + j, tint: 0xd8a860, alpha: 1 - k * k, depth: 5 });
      }
    }
  } else if (s.k === 'rect' && k >= 0 && k < 1) {
    if (h.fx === 'tentacle') { // 굵은 촉수가 끝까지 뻗었다가 흐려짐
      D.img('fx_tentacle', s.x, s.y, s.len * Math.min(1, k / 0.2), s.w * 0.75, { rot: s.angle, ox: 0, tint: 0x8a3a6a, alpha: 1 - Math.max(0, k - 0.5) * 2, depth: 2.6 });
    } else if (h.fx === 'bolt') { // 깜빡이는 번개 (프레임마다 굵기·밝기 흔들림)
      const f = Math.floor(w.t * 30) % 3;
      D.img('fx_bolt', s.x, s.y, s.len, s.w * (0.7 + 0.15 * f), { rot: s.angle, ox: 0, tint: 0xfff080, alpha: (1 - k) * (f ? 1 : 0.6), add: true, depth: 5 });
    }
  }
  return true;
}

/** drawWall 의 그림판: 조각이 겹쳐 한 벽처럼 보이는 물 덩어리 + 앞쪽 거품, 즉사는 밑에 빨간 빛 */
export function wallArt(D: Decals, b: Bullet): boolean {
  const a = Math.atan2(b.vy, b.vx), d = b.r * 2.3;
  if (!D.has('fx_wave')) return false;
  if (b.dmg >= HIT.lethal) D.img('fx_tele_fill', b.x, b.y, d * 1.25, d * 1.25, { tint: LETHAL, alpha: 0.55, add: true, depth: 4.9 });
  D.img('fx_wave', b.x, b.y, d * 0.9, d, { rot: a, tint: 0x3a8ad8, depth: 5 });
  return true;
}

/** 해일 벽 조각: 나아가는 쪽에 직각인 파란 덩어리 + 앞쪽 흰 거품, 즉사는 빨간 테두리 */
export function drawWall(g: G, b: Bullet) {
  const v = Math.hypot(b.vx, b.vy) || 1, c = b.vx / v, n = b.vy / v, hw = b.r * 0.95, d = b.r * 0.8;
  const p = (f: number, l: number) => V(b.x + c * f - n * l, b.y + n * f + c * l);
  const box = [p(-d, -hw), p(-d, hw), p(d, hw), p(d, -hw)];
  g.fillStyle(0x2a6fc0, 0.9).fillPoints(box, true);
  if (b.dmg >= HIT.lethal) g.lineStyle(3, LETHAL, 0.9).strokePoints(box, true);
  g.lineStyle(5, 0xe8f6ff, 0.95).lineBetween(p(d, -hw).x, p(d, -hw).y, p(d, hw).x, p(d, hw).y);
}
