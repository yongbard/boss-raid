// 세계 상태 → 화면. 사람·보스는 그림이 있으면 그림(src/game/art.ts), 없으면 도형. 탄은 많아서 미리 만든 이미지를 돌려 쓴다
import Phaser from 'phaser';
import type { CharId, Hazard, World } from '../core/types';
import type { BossId } from '../core/bosses';
import { artMeta, type ArtMeta } from './art';
import { dir8, newLook, pick, updateLook, type Look } from './look';
import { hidden, isActive, started } from '../core/world';
import { groggy } from '../core/boss';
import { GROGGY } from '../data/groggy';
import { COUNTER } from '../data/counter';

const COUNTER_BLUE = 0x40a0ff;
import { QUEEN } from '../data/queen';
import { DEEP } from '../data/deep';
import { ARENA_R } from '../data/arena';
import { PLAYER } from '../data/player';
import { HIT } from '../data/hit';
import { BURST, THEME, drawFx, drawWall, fxArt, progress, wallArt } from './fx';
import { Decals } from './decal';
import { LETHAL_BLINK, TONE, toneOf } from './tone';
import { HIT_FEEL, hitStyle } from './hitfeel';
import { FONT } from './ui';

const POOL = 400, SHOT_POOL = 80;
const CYCLE = 0.6; // 공격 동작 한 번(초)
const PEOPLE_SCALE = 1.2; // 사람 그림만 크게 (맞는 범위 PLAYER.r 는 그대로)
const RING = { me: 0x50ff90, ally: 0x50a8ff }; // 발밑 고리
type Show = 'slash' | 'fissure' | 'shock' | 'blast' | 'boom' | 'trail' | 'spark' | 'hit';
const SHOW_LIFE: Record<Show, number> = { slash: 0.25, fissure: 0.5, shock: 0.45, blast: 0.35, boom: 0.35, trail: 0.25, spark: 0.4, hit: 0.18 };
const GOLD = 0xffc860, BLAST = 0xffa040, PALE = 0x9fd0ff;
/** 장판 id 마다 같은 무작위 0 ~ 1 (화살비 줄기 자리) */
const rnd = (id: number, j: number) => { const v = Math.sin(id * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
const BG = 0x0d1a12; // 게임 바탕색 (src/main.ts backgroundColor)
type Puppet = { sprite: Phaser.GameObjects.Sprite; look: Look; glow?: Phaser.Filters.Glow };
const C = {
  arena: 0x2a4a32, edge: 0x6b8f5a, danger: 0xd8342c, safe: 0x4fd07a, bubble: 0x9fe0ff, // 장판 색은 tone.ts
  me: 0x4aa8ff, ally: 0x2f6fb0, dead: 0x555555, boss: 0x8b5a2b, add: 0xc07a3a, shot: 0xffe066, bullet: 0xe6d0ff,
};

export class Drawer {
  private g: Phaser.GameObjects.Graphics;
  private fog: Phaser.GameObjects.Graphics;
  private bullets: Phaser.GameObjects.Image[] = [];
  private shots: Phaser.GameObjects.Image[] = [];
  private top: Phaser.GameObjects.Graphics;
  private puppets = new Map<string, Puppet>();
  private water: boolean;
  private dust: Phaser.GameObjects.Particles.ParticleEmitter;
  private dustAt = new Map<number, number>(); // 사람마다 마지막 먼지 시각
  private hurtUntil = new Map<number, number>(); // 사람마다 빨갛게 보일 때까지
  private theme: number;
  private burst: Phaser.GameObjects.Particles.ParticleEmitter;
  private blue = new Set<string>(); // 카운터 틈이라 파랗게 칠한 보스 그림
  private burstSeen = new Set<number>(); // 이미 터짐 입자를 낸 장판 id (지금 있는 것만)
  private decals: Decals;
  private shows: { kind: Show; x: number; y: number; a: number; len: number; w: number; t0: number }[] = []; // 한 번 띄우는 연출 (장판·움직임이 끝난 뒤에도 잠깐)
  private shown = new WeakSet<Hazard>(); // 이미 한 번 연출을 띄운 내 스킬 장판 (같이 하기 id 겹침 없이 객체로)
  private lastPos = new Map<number, { x: number; y: number; t: number }>(); // 사람마다 지난 프레임 자리 (빠른 움직임·순간이동)
  private marks: { s: Hazard['shape']; t0: number; crack: boolean; tint: number }[] = []; // 터진 자리: 번쩍임 0.15초, 금 자국 0.6초 (장판이 사라진 뒤에도)
  // 타격감 (키 'b'/'a' + id): 지난 프레임 체력, 흰 번쩍임·밀림 시작, 히트스톱 끝
  private lastHp = new Map<string, number>();
  private flashAt = new Map<string, { t: number; dx: number; dy: number }>();
  private stopUntil = new Map<string, number>();
  private nums: { text: Phaser.GameObjects.Text; t0: number; x: number; y: number }[] = [];
  private numNext = 0;

  /** chars = 사람 번호마다 캐릭터 (그림 이름) */
  constructor(private scene: Phaser.Scene, private boss: BossId, private chars: CharId[]) {
    this.theme = THEME[boss];
    this.water = boss === 'deep'; // 끌림 장판을 물색으로 (심해 군주 소용돌이, 아니면 모래 늪 색)
    if (scene.textures.exists('floor_' + boss)) { // 바닥 그림 한 장을 투기장 크기로 깔고, 원 밖 네 귀퉁이는 바탕색 고리로 덮음
      scene.add.image(0, 0, 'floor_' + boss).setDisplaySize(ARENA_R * 2, ARENA_R * 2);
      scene.add.graphics().lineStyle(400, BG, 1).strokeCircle(0, 0, ARENA_R + 200);
      scene.add.circle(0, 0, ARENA_R).setStrokeStyle(6, C.edge);
    } else scene.add.circle(0, 0, ARENA_R, C.arena).setStrokeStyle(6, C.edge);
    if (!scene.textures.exists('bullet')) { // 다시 하기로 장면을 다시 열 때는 이미 있음
      const t = scene.make.graphics({}, false);
      t.fillStyle(C.bullet, 1).fillCircle(16, 16, 14).lineStyle(3, 0x6a3fb0, 1).strokeCircle(16, 16, 14);
      t.generateTexture('bullet', 32, 32);
      t.destroy();
    }
    if (!scene.textures.exists('dust')) {
      const t = scene.make.graphics({}, false);
      t.fillStyle(0xd8c8a8, 1).fillCircle(6, 6, 6);
      t.generateTexture('dust', 12, 12);
      t.destroy();
    }
    this.dust = scene.add.particles(0, 0, 'dust', { lifespan: 400, speed: { min: 10, max: 35 }, scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.45, end: 0 }, emitting: false }).setDepth(3);
    this.burst = scene.add.particles(0, 0, 'dust', { lifespan: 500, speed: { min: 80, max: 220 }, scale: { start: 1.6, end: 0.3 }, alpha: { start: 0.8, end: 0 }, tint: this.theme, emitting: false }).setDepth(6);
    this.g = scene.add.graphics();
    this.top = scene.add.graphics().setDepth(3.9); // 보스 연출·그림 없을 때 테두리: 장판 위, 사람 아래 (모바일 게임처럼 사람이 언제나 위)
    this.decals = new Decals(scene);
    this.fog = scene.add.graphics().setDepth(50); // 모래 폭풍·먹물: 탄·장판 위, 화면 버튼 아래
    for (let i = 0; i < POOL; i++) this.bullets.push(scene.add.image(0, 0, 'bullet').setVisible(false).setDepth(5));
    for (let i = 0; i < SHOT_POOL; i++) this.shots.push(scene.add.image(0, 0, 'bullet').setVisible(false).setDepth(5));
  }

  draw(w: World, me: number) {
    const g = this.g.clear(), top = this.top.clear();
    this.decals.begin();
    for (const h of w.hazards) {
      if (w.t < h.warnFrom) continue; // 공략 패턴의 다음 조각: 앞 조각이 터질 때 보임
      if (h.spin && w.t >= h.spin.flip - 1 && w.t < h.spin.flip && Math.floor(w.t * 10) % 2) continue; // 회전 촉수: 방향이 바뀌기 1초 전 깜빡임
      if (h.byPlayer && h.fx && this.skill(g, w, h)) continue;
      if (this.decal(g, w, h)) { if (h.fx && !fxArt(this.decals, w, h)) drawFx(top, w, h); continue; }
      this.hazard(g, w, h); this.hazard(top, w, h, true); // 그림을 못 받았으면 도형
    }
    this.bursts(w, me);
    this.drawMarks(w);
    this.drawShows(w);
    this.drawNums(w);
    for (const p of this.puppets.values()) p.sprite.setVisible(false); // 이번에 그린 것만 보임 (땅속·쓰러진 보스)

    const real = w.bosses[0], ratio = real ? real.hp / real.maxHp : 1;
    for (const a of w.adds) {
      if (a.trap !== undefined) { g.fillStyle(C.bubble, 0.35).fillCircle(a.x, a.y, a.r).lineStyle(3, C.bubble, 0.9).strokeCircle(a.x, a.y, a.r); continue; } // 물방울 감옥
      // 신기루 가짜: 진짜와 똑같이 (보스 그림, 진짜가 공격하면 같이, 체력 막대도 진짜 비율)
      const face = this.faceNear(w, a.x, a.y);
      const m = this.puppet('a' + a.id, this.boss, w, a.x, a.y, real?.nextPatternAt ?? 0, 0.6, face, face, true);
      this.struck(w, me, 'a' + a.id, a.hp, a.x, a.y);
      if (m) g.fillStyle(0x000000, 0.32).fillEllipse(a.x, a.y, a.r * 2, a.r * 0.75);
      else g.fillStyle(C.boss, 1).fillCircle(a.x, a.y, a.r).lineStyle(4, 0x3a2410, 1).strokeCircle(a.x, a.y, a.r);
      const barY = m ? a.y - m.frameHeight * m.originY - 10 : a.y - a.r - 18;
      g.fillStyle(0x000000, 0.6).fillRect(a.x - a.r, barY, a.r * 2, 8);
      g.fillStyle(0xd04a3a, 1).fillRect(a.x - a.r, barY, a.r * 2 * ratio, 8);
    }
    for (const b of w.bosses) {
      if (hidden(w, b)) continue; // 땅속
      const face = b.charge ? { x: b.charge.vx, y: b.charge.vy } : this.faceNear(w, b.x, b.y); // 돌진 중이면 돌진 쪽
      const m = this.puppet('b' + b.id, this.boss, w, b.x, b.y, b.nextPatternAt, 0.6, face, face, true);
      this.struck(w, me, 'b' + b.id, b.hp, b.x, b.y);
      this.dazed(w, b);
      this.poised(w, b);
      if (m) g.fillStyle(0x000000, 0.32).fillEllipse(b.x, b.y, b.r * 2, b.r * 0.75);
      else g.fillStyle(C.boss, 1).fillCircle(b.x, b.y, b.r).lineStyle(4, 0x3a2410, 1).strokeCircle(b.x, b.y, b.r);
      const barY = m ? b.y - m.frameHeight * m.originY - 10 : b.y - b.r - 18;
      g.fillStyle(0x000000, 0.6).fillRect(b.x - b.r, barY, b.r * 2, 8);
      g.fillStyle(0xd04a3a, 1).fillRect(b.x - b.r, barY, (b.r * 2 * b.hp) / b.maxHp, 8);
    }
    for (const p of w.players) {
      const sh = p.shadow; // 전설 그림자 분신: 보라 그림자 + 고리 (끝 1초 전 옅게)
      if (sh && w.t < sh.until) g.fillStyle(0x2a1840, 0.6).fillCircle(sh.x, sh.y, PLAYER.r).lineStyle(3, 0xb48cff, sh.until - w.t < 1 ? 0.4 : 0.9).strokeCircle(sh.x, sh.y, PLAYER.r + 4);
      const boss = w.bosses[0], gy = p.y + PLAYER.r;
      const buffed = w.t < p.shieldUntil; // 보호막 물약·별걸음
      const m = this.puppet('p' + p.id, this.chars[p.id] ?? 'archer', w, p.x, gy, p.nextShotAt, 0.45, { x: p.dirX, y: p.dirY }, boss ? { x: boss.x - p.x, y: boss.y - p.y } : undefined, p.alive, p.cds.w + p.cds.e + p.cds.r);
      const pp = this.puppets.get('p' + p.id);
      if (m && pp) { this.move(pp, p.id, w.t, p.x, gy, p.dirX, p.alive); this.glow(pp, p.id === me, p.alive); }
      this.motion(w, p.id, p.x, gy, p.alive);
      if (m) { // 발밑 그림자 + 빛나는 고리 (나 초록, 같은 편 파랑, 무적 중 옅게)
        g.fillStyle(0x000000, 0.32).fillEllipse(p.x, gy - 3, PLAYER.r * 2.4, PLAYER.r * 0.9);
        if (p.alive) this.decals.img('fx_ring', p.x, gy - 3, PLAYER.r * 4.4, PLAYER.r * 1.9, { tint: p.id === me ? RING.me : RING.ally, alpha: w.t < p.invulnUntil ? 0.4 : 0.95, depth: 3 });
        if (p.alive && buffed) g.lineStyle(4, 0xffd34a, 1).strokeEllipse(p.x, gy - 3, PLAYER.r * 3.2, PLAYER.r * 1.3);
        continue;
      }
      g.fillStyle(!p.alive ? C.dead : p.id === me ? C.me : C.ally, 1).fillCircle(p.x, p.y, PLAYER.r);
      if (p.id === me) g.lineStyle(3, 0xffffff, w.t < p.invulnUntil ? 0.4 : 1).strokeCircle(p.x, p.y, PLAYER.r);
      if (p.alive && buffed) g.lineStyle(4, 0xffd34a, 1).strokeCircle(p.x, p.y, PLAYER.r + 6); // 막기·철벽·반격·장막·보호막 중
    }
    let i = 0;
    for (const s of w.shots) { // 쏜 사람 캐릭터의 탄 그림(점성술사 별똥, 아니면 화살)을 날아가는 쪽으로, 없으면 점
      const key = this.chars[s.by ?? -1] === 'astro' ? 'star' : 'arrow';
      if (i < SHOT_POOL && this.scene.textures.exists(key)) this.shots[i++].setTexture(key).setPosition(s.x, s.y).setRotation(Math.atan2(s.vy, s.vx)).setVisible(true);
      else g.fillStyle(C.shot, 1).fillCircle(s.x, s.y, 5);
    }
    for (; i < SHOT_POOL; i++) this.shots[i].setVisible(false);

    i = 0;
    const beetle = this.boss === 'queen' ? artMeta(this.scene, 'beetle') : undefined; // 모래 여왕 탄 = 풍뎅이 (기어가는 쪽을 봄)
    for (const b of w.bullets) {
      if (!started(w, b)) continue;
      if (b.fx === 'water') { if (!wallArt(this.decals, b)) drawWall(top, b); continue; }
      if (i >= POOL) continue;
      const img = this.bullets[i++].setPosition(b.x, b.y).setVisible(true);
      if (beetle) img.setTexture('beetle_walk', dir8(b.vx, b.vy) * beetle.anims.walk.frames + Math.floor(w.t * 12) % beetle.anims.walk.frames).setOrigin(beetle.originX, beetle.originY).setScale(1);
      else img.setScale(b.r / 14);
    }
    for (; i < POOL; i++) this.bullets[i].setVisible(false);
    this.decals.end();

    const f = this.fog.clear(), m = w.players[me];
    // 모래 폭풍·먹물: 내 둘레 sight 밖을 덮는 아주 두꺼운 테두리 (둘 다면 먹물)
    if (m && w.t < m.inkUntil) f.lineStyle(3000, 0x050c1a, 0.9).strokeCircle(m.x, m.y, DEEP.p2.sight + 1500);
    else if (m && w.t < w.fogUntil) f.lineStyle(3000, 0x1a1208, 0.88).strokeCircle(m.x, m.y, QUEEN.p6.sight + 1500);
  }

  /** 보스 장판이 터지는 순간 한 번: 연출 있는 것은 입자, 절반 이상이 내 근처면 화면 흔들림 */
  private bursts(w: World, me: number) {
    const seen = new Set<number>(), m = w.players[me];
    for (const h of w.hazards) {
      if (h.byPlayer || h.ghost || w.t < h.warnUntil || w.t > h.warnUntil + BURST) continue;
      seen.add(h.id);
      if (this.burstSeen.has(h.id)) continue;
      const s = h.shape;
      if (!h.tick && (s.k === 'circle' || s.k === 'rect')) this.marks.push({ s, t0: h.warnUntil, crack: h.dmg >= HIT.normal, tint: TONE[toneOf(h, this.water)] });
      const at = s.k === 'circle' ? { x: s.x, y: s.y, r: s.r } : s.k === 'rect' ? { x: s.x + Math.cos(s.angle) * s.len / 2, y: s.y + Math.sin(s.angle) * s.len / 2, r: s.len / 2 } : undefined;
      if (!at) continue;
      if (h.fx && h.fx !== 'puddle') this.burst.emitParticleAt(at.x, at.y, 14);
      if (m && h.dmg >= HIT.half && Math.hypot(m.x - at.x, m.y - at.y) < 300 + at.r) this.scene.cameras.main.shake(180, 0.008);
    }
    this.burstSeen = seen;
  }

  /** 내가 보스·졸개(target)를 때림 (ArenaScene 이 내 dmg 사건에서 부름): 숫자, 큰 타격이면 히트스톱 + 불꽃.
   *  대상이 없거나 땅속이면 false, 큰 타격이면 true (부른 쪽이 흔들림·진동) */
  hit(w: World, target: number, dmg: number, tick: boolean): boolean {
    const b = w.bosses.find(x => x.id === target), t = b ?? w.adds.find(x => x.id === target);
    if (!t || (b && hidden(w, b))) return false;
    const dz = !!b && groggy(w, b), st = hitStyle(dmg, (b ?? w.bosses[0])?.maxHp ?? t.hp, tick, dz), key = (b ? 'b' : 'a') + t.id;
    if (dz) dmg *= GROGGY.dmgMul; // 사건은 곱하기 전 값
    if (this.nums.length < HIT_FEEL.maxNums)
      this.nums.push({ text: this.scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(6), t0: 0, x: 0, y: 0 });
    const n = this.nums[this.numNext++ % this.nums.length]; // 다 쓰면 가장 오래된 것을 다시
    const sp = this.puppets.get(key)?.sprite, h = sp?.visible ? sp.displayHeight * sp.originY : t.r * 1.4; // 그림 키 (없으면 원)
    const jx = (Math.random() - 0.5) * t.r, y = t.y - h * 0.75; // 몸 위쪽 (머리 위는 보스가 화면 위에 있을 때 위 막대에 가림)
    n.text.setText(String(Math.round(dmg))).setFontSize(st.size).setColor('#' + st.color.toString(16).padStart(6, '0')).setVisible(true);
    Object.assign(n, { t0: w.t, x: t.x + jx, y });
    if (!st.big) return false;
    this.stopUntil.set(key, w.t + HIT_FEEL.stop);
    this.shows.push({ kind: 'hit', x: t.x + jx * 0.5, y: t.y - h * 0.45, a: Math.random() * Math.PI, len: 0, w: 0, t0: w.t });
    return true;
  }

  /** 체력이 줄었으면 흰 번쩍임 + 나(meId, 구경이면 위쪽)의 반대쪽으로 밀렸다 돌아옴 (누가 때렸든). puppet 다음에 부름 */
  private struck(w: World, meId: number, key: string, hp: number, x: number, y: number) {
    const last = this.lastHp.get(key), pp = this.puppets.get(key);
    this.lastHp.set(key, hp);
    if (last !== undefined && hp < last) {
      const me = w.players[meId], d = me ? Math.hypot(x - me.x, y - me.y) || 1 : 1;
      this.flashAt.set(key, { t: w.t, dx: me ? (x - me.x) / d : 0, dy: me ? (y - me.y) / d : -1 });
    }
    const f = this.flashAt.get(key);
    if (!pp || !f) return;
    const age = w.t - f.t;
    if (age < HIT_FEEL.flash) pp.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else pp.sprite.setTintMode(Phaser.TintModes.MULTIPLY);
    if (age < HIT_FEEL.knockBack) { const k = HIT_FEEL.knock * (1 - age / HIT_FEEL.knockBack); pp.sprite.setPosition(x + f.dx * k, y + f.dy * k); }
  }

  /** 그로기: 어둡게, 기울고, 머리 위에 별 셋이 돎 (끝나기 1초 전 깜빡임) */
  private dazed(w: World, b: World['bosses'][number]) {
    const pp = this.puppets.get('b' + b.id);
    if (!pp) return;
    if (!groggy(w, b)) { pp.sprite.setRotation(0); return; }
    const s = pp.sprite, left = b.groggyUntil! - w.t, top = s.y - s.displayHeight * s.originY;
    if (s.tintMode !== Phaser.TintModes.FILL) s.setTint(0x777777);
    s.setRotation(0.25);
    if (left < 1 && Math.floor(w.t * 8) % 2) return;
    for (let i = 0; i < 3; i++) {
      const a = w.t * 3 + (i * Math.PI * 2) / 3;
      this.decals.img('fx_spark', s.x + Math.cos(a) * 36, top + Math.sin(a) * 10, 30, 30, { rot: w.t * 4, tint: 0xffe070, add: true, depth: 5 });
    }
  }

  /** 카운터: 준비 동안 발밑에 흰 원이 차오르고, 틈 동안 그림이 파랗게 + 파란 고리 */
  private poised(w: World, b: World['bosses'][number]) {
    const key = 'b' + b.id, s = this.puppets.get(key)?.sprite, c = b.counter;
    const open = !!c && w.t >= c.from && w.t <= c.until;
    if (s && open) { s.setTint(COUNTER_BLUE).setTintMode(Phaser.TintModes.FILL); this.blue.add(key); }
    else if (s && this.blue.delete(key)) s.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    if (!c || w.t > c.until) return;
    const d = b.r * 2.4;
    if (!open) { // 다 차면 틈: 테두리(목표 크기)를 미리 보여 언제 차는지 읽히게
      const k = Math.max(0.1, 1 - (c.from - w.t) / COUNTER.prep);
      if (!this.decals.img('fx_tele_circle', b.x, b.y, d, d * 0.45, { tint: 0xffffff, alpha: 0.9, depth: 2.6 }))
        this.top.lineStyle(4, 0xffffff, 0.9).strokeEllipse(b.x, b.y, d, d * 0.45);
      if (!this.decals.img('fx_tele_fill', b.x, b.y, d * k, d * k * 0.45, { tint: 0xffffff, alpha: 0.8, add: true, depth: 2.6 }))
        this.top.fillStyle(0xffffff, 0.6).fillEllipse(b.x, b.y, d * k, d * k * 0.45);
    } else if (!this.decals.img('fx_tele_circle', b.x, b.y, d * 1.2, d * 0.55, { tint: COUNTER_BLUE, add: true, depth: 2.6 }))
      this.top.lineStyle(6, COUNTER_BLUE, 1).strokeEllipse(b.x, b.y, d * 1.2, d * 0.55);
  }

  /** 피해 숫자: 떠오르며 사라짐 */
  private drawNums(w: World) {
    for (const n of this.nums) {
      const a = (w.t - n.t0) / HIT_FEEL.numLife;
      if (a >= 1 || a < 0) { n.text.setVisible(false); continue; }
      n.text.setPosition(n.x, n.y - 40 * a).setAlpha(a < 0.6 ? 1 : 1 - (a - 0.6) / 0.4).setScale(a < 0.1 ? 1.4 - 4 * a : 1);
    }
  }

  /** 맞았을 때 잠깐 빨갛게 (ArenaScene 이 내 hit 사건에서 부름) */
  hurt(id: number, until: number) { this.hurtUntil.set(id, until); }

  /** 움직임 역동감: 걸으면 가는 쪽으로 기울고 발밑에 먼지, 맞으면 빨갛게 */
  private move(pp: Puppet, id: number, t: number, x: number, y: number, dirX: number, alive: boolean) {
    const walking = alive && pp.look.moving;
    pp.sprite.setRotation(pp.sprite.rotation + ((walking ? dirX * 0.08 : 0) - pp.sprite.rotation) * 0.3);
    if (walking && t - (this.dustAt.get(id) ?? -1) >= 0.08) { this.dustAt.set(id, t); this.dust.emitParticleAt(x, y - 4, 1); }
    if (alive && t < (this.hurtUntil.get(id) ?? 0)) pp.sprite.setTint(0xff6060);
  }

  /** 가장 가까운 산 사람 쪽 (없으면 아래) */
  private faceNear(w: World, x: number, y: number) {
    const near = w.players.filter(p => p.alive).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
    return near ? { x: near.x - x, y: near.y - y } : { x: 0, y: 1 };
  }

  /** name 그림이 있으면 (x, y) 발 자리에 그리고 그 정보를, 없으면 undefined. act 가 바뀌면 공격, cast 가 바뀌면 기술 동작(hold 초), 그동안 aim 쪽, 아니면 face 쪽을 본다 */
  private puppet(key: string, name: string, w: World, x: number, y: number, act: number, hold: number,
    face: { x: number; y: number }, aim: { x: number; y: number } | undefined, alive: boolean, cast = 0): ArtMeta | undefined {
    const m = artMeta(this.scene, name);
    if (!m) return undefined;
    let p = this.puppets.get(key);
    if (!p) {
      for (const an in m.anims) this.scene.textures.get(`${name}_${an}`).setFilter(Phaser.Textures.FilterMode.LINEAR); // 칠한 3D 그림은 부드럽게
      p = { sprite: this.scene.add.sprite(x, y, `${name}_idle`, 0).setOrigin(m.originX, m.originY), look: newLook(x, y, w.t, act, cast) };
      this.puppets.set(key, p);
    }
    updateLook(p.look, w.t, x, y, act, hold, cast, alive);
    const { anim, frame } = pick(p.look, w.t, m.anims, CYCLE);
    const v = (anim === 'attack' || anim === 'cast') && aim ? aim : face;
    if (w.t >= (this.stopUntil.get(key) ?? 0)) p.sprite.setTexture(`${name}_${anim}`, dir8(v.x, v.y) * m.anims[anim].frames + frame); // 히트스톱 중에는 그 장면에 멈춤
    p.sprite.setPosition(x, y).setDepth(4 + y / 10000).setTint(alive ? 0xffffff : 0x555555).setVisible(true); // 아래쪽이 앞
    if (key[0] === 'p') p.sprite.setScale(PEOPLE_SCALE);
    return m;
  }

  /** outline = 채우기 없이 테두리만 (그림 위 층). 예고는 옅은 바닥 + 안에서 차오르는 채움(다 차면 터짐), 보스 장판은 보스 색, 즉사는 빨강 깜빡임 */
  private hazard(g: Phaser.GameObjects.Graphics, w: World, h: Hazard, outline = false) {
    const active = isActive(w, h);
    if (!active && h.fx === 'puddle') return; // 포자 비 독 장판: 덩어리 예고와 겹침
    const color = this.color(w, h);
    const p = progress(w, h), fill = active ? 0.45 : 0.12, s = h.shape;
    const edge = (f: () => void) => { g.lineStyle(6, 0x000000, 0.35); f(); g.lineStyle(2, color, 0.9); f(); }; // 어두운 테두리 밑에 색 테두리: 어느 바닥 그림에서도 보이게
    if (s.k === 'circle') {
      if (h.fx === 'drop' && !active) { if (outline) { edge(() => g.strokeCircle(s.x, s.y, s.r)); drawFx(g, w, h); } return; } // 예고는 그림자(fx)
      if (!outline) {
        g.fillStyle(color, fill).fillCircle(s.x, s.y, s.r);
        if (!active) g.fillStyle(color, 0.35).fillCircle(s.x, s.y, s.r * p);
      }
      if (outline) edge(() => g.strokeCircle(s.x, s.y, s.r));
      if (outline && active && h.tick && h.fx !== 'puddle') for (let j = 0; j < 3; j++) { // 계속 장판: 천천히 도는 호 (독 장판은 얼룩이 대신)
        const a = w.t * 1.5 * (j % 2 ? 1 : -1) + j * 2;
        g.lineStyle(3, color, 0.6).beginPath().arc(s.x, s.y, s.r * (0.35 + 0.25 * j), a, a + 1.3).strokePath();
      }
    } else if (s.k === 'rect') {
      const c = Math.cos(s.angle), n = Math.sin(s.angle), hw = s.w / 2;
      const box = (len: number) => [
        new Phaser.Math.Vector2(s.x - n * hw, s.y + c * hw), new Phaser.Math.Vector2(s.x + n * hw, s.y - c * hw),
        new Phaser.Math.Vector2(s.x + c * len + n * hw, s.y + n * len - c * hw), new Phaser.Math.Vector2(s.x + c * len - n * hw, s.y + n * len + c * hw),
      ];
      const pts = box(s.len);
      if (!outline) {
        g.fillStyle(color, fill).fillPoints(pts, true);
        if (!active) g.fillStyle(color, 0.35).fillPoints(box(s.len * p), true);
      }
      if (outline) edge(() => g.strokePoints(pts, true));
    } else if (s.k === 'tri') {
      const pts = s.pts.map(p => new Phaser.Math.Vector2(p.x, p.y));
      if (!outline) g.fillStyle(color, fill).fillPoints(pts, true);
      edge(() => g.strokePoints(pts, true));
    } else {
      if (!outline) g.fillStyle(color, active ? 0.55 : 0.12 + 0.3 * p).fillCircle(0, 0, ARENA_R);
      for (const c of s.circles) {
        if (!outline) g.fillStyle(C.safe, 0.6).fillCircle(c.x, c.y, c.r).fillStyle(0xffffff, 0.15 + 0.15 * Math.sin(w.t * 6)).fillCircle(c.x, c.y, c.r * 0.6); // 빛나는 피할 곳
        g.lineStyle(3, 0xffffff, 0.9).strokeCircle(c.x, c.y, c.r);
      }
    }
    if (outline && h.fx) drawFx(g, w, h);
  }

  private color(w: World, h: Hazard) {
    const tone = toneOf(h, this.water);
    return tone === 'lethal' && Math.floor(w.t / 0.15) % 2 === 0 ? LETHAL_BLINK : TONE[tone];
  }

  /** 장판을 그림으로. 그림이 없으면 false (도형으로). 원: 바탕 + 가운데서 커지는 차오름, 사각형: 테두리 일정한 바탕 + 앞으로 흐르는 화살 + 시작점부터 차오름.
   *  다 차기 0.3초 전부터 테두리가 빠르게 깜빡임, 계속 장판은 도는 룬, 즉사는 해골, 안전 원은 숨 쉬는 초록 */
  private decal(g: Phaser.GameObjects.Graphics, w: World, h: Hazard): boolean {
    const s = h.shape, D = this.decals, active = isActive(w, h);
    if (s.k === 'tri') return false;
    if (!active && h.fx === 'puddle') return true; // 포자 비 독 장판: 덩어리 예고와 겹침
    const color = this.color(w, h), p = progress(w, h), lethal = h.dmg >= HIT.lethal;
    const soon = !active && h.warnUntil - w.t < 0.3 ? (Math.floor(w.t / 0.06) % 2 ? 1 : 0.5) : 1;
    if (s.k === 'safe') {
      if (!this.scene.textures.exists('fx_tele_circle')) return false;
      g.fillStyle(0x500000, active ? 0.55 : 0.12 + 0.3 * p).fillCircle(0, 0, ARENA_R); // 원 밖은 모두 위험
      for (const c of s.circles) {
        const d = c.r * 2 * (1 + 0.04 * Math.sin(w.t * 5));
        D.img('fx_tele_circle', c.x, c.y, d, d, { tint: TONE.safe, depth: 2.5 });
        D.img('fx_tele_fill', c.x, c.y, d, d, { tint: TONE.safe, alpha: 0.35, depth: 2.5 });
      }
      return true;
    }
    if (s.k === 'circle') {
      const d = s.r * 2;
      if (!D.img('fx_tele_circle', s.x, s.y, d, d, { tint: color, alpha: (active ? 1 : 0.85) * soon })) return false;
      if (!active) D.img('fx_tele_fill', s.x, s.y, d * p, d * p, { tint: color, alpha: 0.5 });
      else if (h.tick) D.img('fx_rune', s.x, s.y, d * 0.9, d * 0.9, { rot: w.t * 0.8, tint: color, alpha: 0.7 });
      else D.img('fx_tele_fill', s.x, s.y, d, d, { tint: color, alpha: 0.45 });
      if (lethal) D.img('fx_skull', s.x, s.y, Math.min(d * 0.35, 110), Math.min(d * 0.35, 110), { alpha: 0.9, depth: 2.1 });
      return true;
    }
    const scroll = w.t * 120;
    if (!D.slice('fx_tele_rect', s.x, s.y, s.len, s.w, { rot: s.angle, tint: color, alpha: (active ? 1 : 0.9) * soon })) return false;
    D.tile('fx_arrows', s.x, s.y, s.len, s.w, scroll, { rot: s.angle, tint: color, alpha: 0.8 });
    D.slice('fx_tele_rect', s.x, s.y, s.len * (active ? 1 : p), s.w, { rot: s.angle, tint: color, alpha: active ? 0.55 : 0.4 });
    if (lethal) {
      const k = Math.min(s.w * 0.7, 90);
      D.img('fx_skull', s.x + Math.cos(s.angle) * s.len / 2, s.y + Math.sin(s.angle) * s.len / 2, k, k, { alpha: 0.9, depth: 2.1 });
    }
    return true;
  }

  /** 터진 자리: 0.15초 밝은 번쩍임, 피해가 보통 이상이면 빛나는 금 자국 0.6초 */
  private drawMarks(w: World) {
    const D = this.decals;
    this.marks = this.marks.filter(m => w.t - m.t0 < 0.6);
    for (const m of this.marks) {
      const k = w.t - m.t0, s = m.s;
      if (k < 0) continue;
      if (s.k === 'circle') {
        if (k < 0.15) D.img('fx_tele_fill', s.x, s.y, s.r * 2, s.r * 2, { alpha: 0.8 * (1 - k / 0.15), add: true, depth: 2.2 });
        if (m.crack) D.img('fx_crack', s.x, s.y, s.r * 1.8, s.r * 1.8, { tint: m.tint, alpha: 0.8 * (1 - k / 0.6), add: true, depth: 1.9 });
      } else if (s.k === 'rect') {
        if (k < 0.15) D.slice('fx_tele_rect', s.x, s.y, s.len, s.w, { rot: s.angle, alpha: 0.8 * (1 - k / 0.15), add: true, depth: 2.2 });
        if (m.crack) D.img('fx_crack', s.x + Math.cos(s.angle) * s.len / 2, s.y + Math.sin(s.angle) * s.len / 2, s.len, s.w * 1.4, { rot: s.angle, tint: m.tint, alpha: 0.8 * (1 - k / 0.6), add: true, depth: 1.9 });
      }
    }
  }

  /** 사람 테두리 빛 (나는 밝게, 같은 편은 약하게, 죽으면 끔) */
  private glow(pp: Puppet, me: boolean, alive: boolean) {
    if (!pp.glow) {
      pp.sprite.enableFilters();
      pp.glow = pp.sprite.filters!.internal.addGlow(0xffffff, 0, 0, 1, false, 0.1, 6);
      pp.glow.setPaddingOverride(null);
    }
    pp.glow.outerStrength = alive ? (me ? 2 : 1) : 0;
  }

  /** 내 스킬 장판: 범위 대신 연출. 한 번 띄우는 것(베기·갈라짐·충격파·폭발·유성 떨어짐)은 shows 에, 남는 것(화살비·성좌·유성 예고)은 매 프레임 */
  private skill(g: Phaser.GameObjects.Graphics, w: World, h: Hazard): boolean {
    const s = h.shape, D = this.decals, c = TONE.mine;
    if (!this.scene.textures.exists('fx_tele_circle')) return false;
    const once = (kind: Show, x: number, y: number, a: number, len: number, wd: number) => {
      if (this.shown.has(h)) return;
      this.shown.add(h);
      this.shows.push({ kind, x, y, a, len, w: wd, t0: w.t });
    };
    if (s.k === 'rect' && (h.fx === 'slash' || h.fx === 'fissure')) {
      if (h.fx === 'fissure' && !this.shown.has(h)) // 처음 볼 때만 줄을 따라 돌가루
        for (let j = 1; j <= 5; j++) this.dust.emitParticleAt(s.x + Math.cos(s.angle) * s.len * j / 6, s.y + Math.sin(s.angle) * s.len * j / 6, 2);
      once(h.fx, s.x, s.y, s.angle, s.len, s.w);
      return true;
    }
    if (s.k === 'tri' && h.fx === 'stars') { // 세 별 + 잇는 빛줄 + 옅은 채움
      const [a, b, cc] = s.pts;
      g.fillStyle(c, 0.14).fillTriangle(a.x, a.y, b.x, b.y, cc.x, cc.y);
      s.pts.forEach((p, i) => {
        const q = s.pts[(i + 1) % 3];
        D.img('fx_streak', p.x, p.y, Math.hypot(q.x - p.x, q.y - p.y), 16, { rot: Math.atan2(q.y - p.y, q.x - p.x), ox: 0, tint: c, alpha: 0.8, add: true, depth: 2.3 });
        const k = 46 + 8 * Math.sin(w.t * 6 + i * 2);
        D.img('fx_spark', p.x, p.y, k, k, { rot: w.t * 1.5 + i, tint: 0xffffff, add: true, depth: 2.4 });
      });
      return true;
    }
    if (s.k !== 'circle') return false;
    const d = s.r * 2;
    if (h.fx === 'rain') { // 청록 바탕 + 도는 룬 + 떨어지는 화살 줄기
      D.img('fx_tele_circle', s.x, s.y, d, d, { tint: c, alpha: 0.75 });
      D.img('fx_rune', s.x, s.y, d * 0.9, d * 0.9, { rot: -w.t * 1.2, tint: c, alpha: 0.6 });
      for (let j = 0; j < 8; j++) {
        const ph = (w.t * 3 + rnd(h.id, j)) % 1, a = rnd(h.id, j + 9) * Math.PI * 2, r = Math.sqrt(rnd(h.id, j + 19)) * s.r * 0.85;
        D.img('fx_streak', s.x + Math.cos(a) * r, s.y + Math.sin(a) * r - 70 * (1 - ph), 60, 10, { rot: Math.PI / 2, tint: 0xffffff, alpha: 0.9 * (1 - ph), add: true, depth: 2.3 });
      }
      return true;
    }
    if (h.fx === 'meteor') { // 떨어질 자리: 옅은 청록 원 + 차오름, 떨어지면 번쩍임 + 충격파
      if (w.t < h.warnUntil) {
        D.img('fx_tele_circle', s.x, s.y, d, d, { tint: c, alpha: 0.55 });
        const p = progress(w, h);
        D.img('fx_tele_fill', s.x, s.y, d * p, d * p, { tint: c, alpha: 0.4 });
      } else once('boom', s.x, s.y, 0, s.r, 0);
      return true;
    }
    if (h.fx === 'shock' || h.fx === 'blast') { once(h.fx, s.x, s.y, 0, s.r, 0); return true; }
    return false;
  }

  /** 빠르게 움직이면(초당 600 넘게) 뒤에 바람 줄기, 한 번에 150 넘게 옮기면 떠난·도착한 자리에 반짝임 */
  private motion(w: World, id: number, x: number, y: number, alive: boolean) {
    const last = this.lastPos.get(id);
    this.lastPos.set(id, { x, y, t: w.t });
    if (!last || !alive || w.t <= last.t) return;
    const d = Math.hypot(x - last.x, y - last.y);
    if (d > 150) { this.shows.push({ kind: 'spark', x: last.x, y: last.y, a: 0, len: 0, w: 0, t0: w.t }, { kind: 'spark', x, y, a: 0, len: 0, w: 0, t0: w.t }); return; }
    if (d / (w.t - last.t) > 600) this.shows.push({ kind: 'trail', x, y: y - PLAYER.r, a: Math.atan2(y - last.y, x - last.x), len: 0, w: 0, t0: w.t });
  }

  private drawShows(w: World) {
    const D = this.decals;
    this.shows = this.shows.filter(o => w.t - o.t0 < SHOW_LIFE[o.kind]);
    for (const o of this.shows) {
      const k = (w.t - o.t0) / SHOW_LIFE[o.kind], c = Math.cos(o.a), n = Math.sin(o.a);
      switch (o.kind) {
        case 'slash': { // 앞쪽 초승달 (흰빛 두 겹)
          const d = o.len * (0.45 + 0.25 * k);
          for (let j = 0; j < 2; j++) D.img('fx_slash', o.x + c * d, o.y + n * d, o.len * 1.1, o.w * (1.2 + 0.2 * k), { rot: o.a, tint: j ? 0xffffff : PALE, alpha: 1 - k * k, add: true, depth: 5 });
          break;
        }
        case 'fissure': { // 앞으로 0.2초 동안 뻗는 금빛 땅 갈라짐
          const L = o.len * Math.min(1, k / 0.4);
          D.img('fx_fissure', o.x, o.y, L, o.w * 0.9, { rot: o.a, ox: 0, tint: GOLD, alpha: k < 0.6 ? 1 : (1 - k) / 0.4, add: true, depth: 2.3 });
          break;
        }
        case 'shock': // 심판의 일격 착지: 퍼지는 금빛 고리 + 빛나는 금
          D.img('fx_shock', o.x, o.y, o.len * 2 * (0.4 + 0.8 * k), o.len * 2 * (0.4 + 0.8 * k), { tint: GOLD, alpha: 1 - k, add: true, depth: 2.4 });
          D.img('fx_crack', o.x, o.y, o.len * 1.8, o.len * 1.8, { tint: GOLD, alpha: 0.8 * (1 - k), add: true, depth: 1.9 });
          break;
        case 'blast': // 폭발 화살: 주황 번쩍임 + 고리
        case 'boom': { // 유성: 청록 번쩍임 + 고리
          const t = o.kind === 'blast' ? BLAST : PALE, d = o.len * 2;
          D.img('fx_tele_fill', o.x, o.y, d * (0.6 + 0.5 * k), d * (0.6 + 0.5 * k), { tint: t, alpha: 0.9 * (1 - k), add: true, depth: 2.4 });
          D.img('fx_shock', o.x, o.y, d * (0.5 + 0.7 * k), d * (0.5 + 0.7 * k), { tint: t, alpha: 1 - k, add: true, depth: 2.4 });
          break;
        }
        case 'trail': // 지나간 뒤쪽 바람 줄기 (사람 아래)
          D.img('fx_streak', o.x, o.y, 80, 18, { rot: o.a, ox: 1, tint: 0xffffff, alpha: 0.7 * (1 - k), add: true, depth: 3.5 });
          break;
        case 'spark': { // 순간이동 별가루
          const z = 60 * (0.6 + 0.6 * k);
          D.img('fx_spark', o.x, o.y - PLAYER.r, z, z, { rot: k * 2, tint: PALE, alpha: 1 - k, add: true, depth: 5 });
          break;
        }
        case 'hit': { // 내 타격: 맞은 자리 불꽃
          const z = 90 * (0.5 + 0.7 * k);
          D.img('fx_spark', o.x, o.y, z, z, { rot: o.a, tint: 0xfff0b0, alpha: 1 - k, add: true, depth: 5 });
          break;
        }
      }
    }
  }
}
