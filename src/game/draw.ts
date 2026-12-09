// 세계 상태 → 도형. 1단계는 그림 없이 도형만. 탄은 많아서 미리 만든 이미지를 돌려 쓴다
import Phaser from 'phaser';
import type { Hazard, World } from '../core/types';
import { hidden, isActive, started } from '../core/world';
import { QUEEN } from '../data/queen';
import { DEEP } from '../data/deep';
import { ARENA_R } from '../data/arena';
import { PLAYER } from '../data/player';

const POOL = 400;
const C = {
  arena: 0x2a4a32, edge: 0x6b8f5a, danger: 0xd8342c, slow: 0x8a4fd0, safe: 0x4fd07a, mine: 0x3a8fe0, sand: 0xc9a050, wind: 0xe0d0a0, water: 0x2f7fb8, ink: 0x7a6aff, bubble: 0x9fe0ff,
  me: 0x4aa8ff, ally: 0x2f6fb0, dead: 0x555555, boss: 0x8b5a2b, add: 0xc07a3a, shot: 0xffe066, bullet: 0xe6d0ff,
};

export class Drawer {
  private g: Phaser.GameObjects.Graphics;
  private fog: Phaser.GameObjects.Graphics;
  private bullets: Phaser.GameObjects.Image[] = [];

  /** water = 끌림 장판을 물색으로 (심해 군주 소용돌이, 아니면 모래 늪 색) */
  constructor(scene: Phaser.Scene, private water = false) {
    scene.add.circle(0, 0, ARENA_R, C.arena).setStrokeStyle(6, C.edge);
    if (!scene.textures.exists('bullet')) { // 다시 하기로 장면을 다시 열 때는 이미 있음
      const t = scene.make.graphics({}, false);
      t.fillStyle(C.bullet, 1).fillCircle(16, 16, 14).lineStyle(3, 0x6a3fb0, 1).strokeCircle(16, 16, 14);
      t.generateTexture('bullet', 32, 32);
      t.destroy();
    }
    this.g = scene.add.graphics();
    this.fog = scene.add.graphics().setDepth(50); // 모래 폭풍·먹물: 탄·장판 위, 화면 버튼 아래
    for (let i = 0; i < POOL; i++) this.bullets.push(scene.add.image(0, 0, 'bullet').setVisible(false).setDepth(5));
  }

  draw(w: World, me: number) {
    const g = this.g.clear();
    for (const h of w.hazards) this.hazard(g, w, h);

    const real = w.bosses[0], ratio = real ? real.hp / real.maxHp : 1;
    for (const a of w.adds) {
      if (a.trap !== undefined) { g.fillStyle(C.bubble, 0.35).fillCircle(a.x, a.y, a.r).lineStyle(3, C.bubble, 0.9).strokeCircle(a.x, a.y, a.r); continue; } // 물방울 감옥
      if (!a.decoy) { g.fillStyle(C.add, 1).fillCircle(a.x, a.y, a.r); continue; }
      // 신기루 가짜: 진짜와 똑같이 (체력 막대도 진짜 비율)
      g.fillStyle(C.boss, 1).fillCircle(a.x, a.y, a.r).lineStyle(4, 0x3a2410, 1).strokeCircle(a.x, a.y, a.r);
      g.fillStyle(0x000000, 0.6).fillRect(a.x - a.r, a.y - a.r - 18, a.r * 2, 8);
      g.fillStyle(0xd04a3a, 1).fillRect(a.x - a.r, a.y - a.r - 18, a.r * 2 * ratio, 8);
    }
    for (const b of w.bosses) {
      if (hidden(w, b)) continue; // 땅속
      g.fillStyle(C.boss, 1).fillCircle(b.x, b.y, b.r).lineStyle(4, 0x3a2410, 1).strokeCircle(b.x, b.y, b.r);
      g.fillStyle(0x000000, 0.6).fillRect(b.x - b.r, b.y - b.r - 18, b.r * 2, 8);
      g.fillStyle(0xd04a3a, 1).fillRect(b.x - b.r, b.y - b.r - 18, (b.r * 2 * b.hp) / b.maxHp, 8);
    }
    for (const p of w.players) {
      g.fillStyle(!p.alive ? C.dead : p.id === me ? C.me : C.ally, 1).fillCircle(p.x, p.y, PLAYER.r);
      if (p.id === me) g.lineStyle(3, 0xffffff, w.t < p.invulnUntil ? 0.4 : 1).strokeCircle(p.x, p.y, PLAYER.r);
      const buffed = w.t < p.shieldUntil || (p.guard && w.t < p.guard.until) || (p.wall && w.t < p.wall.until) || (p.counter && w.t < p.counter.until);
      if (p.alive && buffed) g.lineStyle(4, 0xffd34a, 1).strokeCircle(p.x, p.y, PLAYER.r + 6); // 막기·철벽·반격·장막·보호막 중
    }
    g.fillStyle(C.shot, 1);
    for (const s of w.shots) g.fillCircle(s.x, s.y, 5);

    let i = 0;
    for (const b of w.bullets) {
      if (!started(w, b) || i >= POOL) continue;
      this.bullets[i++].setPosition(b.x, b.y).setScale(b.r / 14).setVisible(true);
    }
    for (; i < POOL; i++) this.bullets[i].setVisible(false);

    const f = this.fog.clear(), m = w.players[me];
    // 모래 폭풍·먹물: 내 둘레 sight 밖을 덮는 아주 두꺼운 테두리 (둘 다면 먹물)
    if (m && w.t < m.inkUntil) f.lineStyle(3000, 0x050c1a, 0.9).strokeCircle(m.x, m.y, DEEP.p2.sight + 1500);
    else if (m && w.t < w.fogUntil) f.lineStyle(3000, 0x1a1208, 0.88).strokeCircle(m.x, m.y, QUEEN.p6.sight + 1500);
  }

  private hazard(g: Phaser.GameObjects.Graphics, w: World, h: Hazard) {
    const active = isActive(w, h);
    // 예고는 끝나 갈수록 진해진다 (마지막 1초 동안)
    const alpha = active ? 0.55 : 0.12 + 0.3 * (1 - Math.min(1, h.warnUntil - w.t));
    const color = h.byPlayer ? C.mine : h.ink ? C.ink : h.pull ? (this.water ? C.water : C.sand) : h.chase ? C.wind : h.slow ? C.slow : C.danger;
    const s = h.shape;
    if (s.k === 'circle') {
      g.fillStyle(color, alpha).fillCircle(s.x, s.y, s.r);
      if (!active) g.lineStyle(2, color, 0.9).strokeCircle(s.x, s.y, s.r);
    } else if (s.k === 'rect') {
      const c = Math.cos(s.angle), n = Math.sin(s.angle), hw = s.w / 2;
      const pts = [
        new Phaser.Math.Vector2(s.x - n * hw, s.y + c * hw), new Phaser.Math.Vector2(s.x + n * hw, s.y - c * hw),
        new Phaser.Math.Vector2(s.x + c * s.len + n * hw, s.y + n * s.len - c * hw), new Phaser.Math.Vector2(s.x + c * s.len - n * hw, s.y + n * s.len + c * hw),
      ];
      g.fillStyle(color, alpha).fillPoints(pts, true);
      if (!active) g.lineStyle(2, color, 0.9).strokePoints(pts, true);
    } else if (s.k === 'tri') {
      const pts = s.pts.map(p => new Phaser.Math.Vector2(p.x, p.y));
      g.fillStyle(color, alpha).fillPoints(pts, true).lineStyle(2, color, 0.9).strokePoints(pts, true);
    } else {
      g.fillStyle(color, alpha).fillCircle(0, 0, ARENA_R);
      for (const c of s.circles) g.fillStyle(C.safe, 0.6).fillCircle(c.x, c.y, c.r).lineStyle(3, 0xffffff, 0.9).strokeCircle(c.x, c.y, c.r);
    }
  }
}
