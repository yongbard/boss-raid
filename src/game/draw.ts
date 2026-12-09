// 세계 상태 → 도형. 1단계는 그림 없이 도형만. 탄은 많아서 미리 만든 이미지를 돌려 쓴다
import Phaser from 'phaser';
import type { Hazard, World } from '../core/types';
import { hidden, isActive, started } from '../core/world';
import { QUEEN } from '../data/queen';
import { DEEP } from '../data/deep';
import { ARENA_R } from '../data/arena';
import { PLAYER } from '../data/player';

const POOL = 400;
// 시험(spike): ?art=1 이면 사람을 궁수 그림으로 (src/public/art/archer.png·json, ArenaScene.preload 가 읽음). ?art=2 같은 숫자는 확대 배율
const ART = Number(new URLSearchParams(location.search).get('art')) || 0;
type Look = { sprite: Phaser.GameObjects.Sprite; x: number; y: number; shot: number; attackFrom: number; attackUntil: number; t: number; moving: boolean };
const C = {
  arena: 0x2a4a32, edge: 0x6b8f5a, danger: 0xd8342c, slow: 0x8a4fd0, safe: 0x4fd07a, mine: 0x3a8fe0, sand: 0xc9a050, wind: 0xe0d0a0, water: 0x2f7fb8, ink: 0x7a6aff, bubble: 0x9fe0ff,
  me: 0x4aa8ff, ally: 0x2f6fb0, dead: 0x555555, boss: 0x8b5a2b, add: 0xc07a3a, shot: 0xffe066, bullet: 0xe6d0ff,
};

export class Drawer {
  private g: Phaser.GameObjects.Graphics;
  private fog: Phaser.GameObjects.Graphics;
  private bullets: Phaser.GameObjects.Image[] = [];
  private looks = new Map<number, Look>();

  /** water = 끌림 장판을 물색으로 (심해 군주 소용돌이, 아니면 모래 늪 색) */
  constructor(private scene: Phaser.Scene, private water = false) {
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
      if (this.art(w, p)) { // 발밑 그림자 (내 캐릭터는 흰 테두리)
        g.fillStyle(0x000000, 0.32).fillEllipse(p.x, p.y + PLAYER.r - 3, PLAYER.r * 2.4, PLAYER.r * 0.9);
        if (p.id === me) g.lineStyle(2, 0xffffff, 0.55).strokeEllipse(p.x, p.y + PLAYER.r - 3, PLAYER.r * 2.6, PLAYER.r * 1.0);
        continue;
      }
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

  /** 그림이 있으면 사람을 그림으로 그리고 true. 움직이면 걷기, Q 를 쏘면 공격, 왼쪽이면 뒤집기 */
  private art(w: World, p: World['players'][number]): boolean {
    if (!ART || !this.scene.textures.exists('archer')) return false;
    const meta = this.scene.cache.json.get('archerMeta') as { cols: number; dirs?: number; originX?: number; originY?: number; anims: Record<string, { row: number; frames: number }> };
    let l = this.looks.get(p.id);
    if (!l) {
      this.scene.textures.get('archer').setFilter(meta.dirs ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST); // 칠한 3D 그림은 부드럽게, 픽셀 그림은 각지게
      l = { sprite: this.scene.add.sprite(p.x, p.y, 'archer', 0).setOrigin(meta.originX ?? 0.5, meta.originY ?? 1).setScale(ART).setDepth(4), x: p.x, y: p.y, shot: p.nextShotAt, attackFrom: 0, attackUntil: 0, t: w.t, moving: false };
      this.looks.set(p.id, l);
    }
    // 계속 쏘는 동안은 한 동작을 끊지 않고 이어서 천천히 돈다 (쏠 때마다 처음부터 하면 1초에 3번 당겨서 빨빨거림)
    if (p.nextShotAt !== l.shot) { if (w.t >= l.attackUntil) l.attackFrom = w.t; l.shot = p.nextShotAt; l.attackUntil = w.t + 0.45; }
    // 세계는 초당 60번 움직이고 화면은 100 ~ 240번 그린다. 세계가 안 움직인 장면까지 멈춤으로 보면 걷기·대기가 번갈아 깜빡임
    if (w.t !== l.t) { l.moving = Math.hypot(p.x - l.x, p.y - l.y) > 0.3; l.t = w.t; l.x = p.x; l.y = p.y; }
    const moving = l.moving;
    if (meta.dirs) { // 3D 에서 찍은 8방향: 걸으면 그 방향, 쏠 때는 가장 가까운 보스 쪽. 걸을 때 통통
      const boss = w.bosses[0], aim = w.t < l.attackUntil && boss;
      const ang = aim ? Math.atan2(boss.y - p.y, boss.x - p.x) : Math.atan2(p.dirY, p.dirX);
      const d = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
      const name = w.t < l.attackUntil ? 'attack' : moving ? 'walk' : 'idle', an = meta.anims[name];
      if (!an) { // 동작 없이 8방향만: 걸을 때 통통
        const bob = moving ? Math.abs(Math.sin(w.t * 12)) * 4 : 0;
        l.sprite.setFrame(d).setPosition(p.x, p.y + PLAYER.r - bob).setTint(p.alive ? 0xffffff : 0x555555);
        return true;
      }
      const fps = name === 'attack' ? an.frames / 0.6 : name === 'walk' ? 10 : 3;
      const f = Math.floor((name === 'attack' ? w.t - l.attackFrom : w.t) * fps) % an.frames;
      l.sprite.setFrame((an.row + d) * meta.cols + f).setPosition(p.x, p.y + PLAYER.r).setTint(p.alive ? 0xffffff : 0x555555);
      return true;
    }
    const name = w.t < l.attackUntil ? 'attack' : moving ? 'walk' : 'idle';
    const a = meta.anims[name] ?? meta.anims.idle, fps = name === 'attack' ? 4 / 0.32 : name === 'walk' ? 8 : 4;
    const f = Math.floor((name === 'attack' ? w.t - l.attackFrom : w.t) * fps) % a.frames;
    if (p.dirX < -0.1) l.sprite.setFlipX(true); else if (p.dirX > 0.1) l.sprite.setFlipX(false);
    l.sprite.setFrame(a.row * meta.cols + f).setPosition(p.x, p.y + PLAYER.r).setTint(p.alive ? 0xffffff : 0x555555);
    return true;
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
