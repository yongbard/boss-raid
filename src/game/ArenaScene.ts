// 보스전 장면: 실제 프레임마다 규칙 조각을 돌리고 그린다
// 주소 옵션: ?pattern=N (버섯왕 패턴 N 만 반복, 확인용), ?perf=1 (성능 시험)
import Phaser from 'phaser';
import type { Boss, PlayerInput, World } from '../core/types';
import { createWorld, step } from '../core/world';
import { createMushroom, runPattern, thinkMushroom } from '../core/mushroom';
import { advanceFrame, STEP } from '../core/clock';
import { Controls } from './input';
import { Drawer } from './draw';
import { Perf } from './perf';
import { MUSHROOM } from '../data/mushroom';

const ME = 0;
const params = new URLSearchParams(location.search);

export class ArenaScene extends Phaser.Scene {
  private w!: World;
  private acc = 0;
  private controls!: Controls;
  private drawer!: Drawer;
  private perf?: Perf;
  private think!: (w: World, b: Boss) => void;
  private hud!: Phaser.GameObjects.Graphics;
  private ended = false;

  constructor() { super('arena'); }

  create() {
    const isPerf = params.get('perf') === '1';
    this.w = createWorld(Date.now() % 1e9, isPerf ? 4 : 1, createMushroom);
    this.acc = 0;
    this.ended = false;
    const only = Number(params.get('pattern'));
    this.think = only >= 1 && only <= 8
      ? (w, b) => { if (w.t >= b.nextPatternAt) { b.nextPatternAt = w.t + runPattern(w, b, only) + MUSHROOM.gap; } }
      : thinkMushroom;
    this.drawer = new Drawer(this);
    this.controls = new Controls(this);
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(90);
    this.add.text(640, 14, '버섯왕', { fontSize: '22px', color: '#ffffff' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(91);
    this.perf = isPerf ? new Perf(this, this.w) : undefined;
  }

  update(_time: number, delta: number) {
    const { steps, acc } = advanceFrame(this.acc, delta / 1000);
    this.acc = acc;
    for (let i = 0; i < steps; i++) {
      const inputs: PlayerInput[] = [this.controls.read(ME), ...(this.perf?.inputs() ?? [])];
      for (const e of step(this.w, STEP, inputs, this.think)) {
        if (e.type === 'pattern') console.log(`[boss] 패턴 ${e.pattern}`);
        if (e.type === 'hit' && e.playerId === ME) this.cameras.main.flash(120, 120, 0, 0);
      }
    }
    this.perf?.update();
    const me = this.w.players[ME];
    // 나와 가장 가까운 보스의 가운데를 본다 (투기장이 화면보다 커서 나만 따라가면 보스가 화면 밖)
    const boss = this.w.bosses.reduce<Boss | undefined>((a, b) =>
      !a || Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a, undefined);
    this.cameras.main.centerOn(boss ? (me.x + boss.x) / 2 : me.x, (boss ? (me.y + boss.y) / 2 : me.y) - 20); // 위쪽 막대와 겹침을 조금 줄임. shortcut: 보스·나 거리가 멀면 둘 중 하나가 화면 끝, 2단계에서 확대 비율 + 화면 고정 UI 카메라로
    this.drawer.draw(this.w, ME);
    this.controls.draw();
    this.drawHud();
    if (this.w.result !== 'playing' && !this.ended) this.showResult();
  }

  private drawHud() {
    const g = this.hud.clear();
    const hp = this.w.bosses.reduce((s, b) => s + Math.max(0, b.hp), 0);
    g.fillStyle(0x000000, 0.6).fillRect(340, 44, 600, 16);
    g.fillStyle(0xd04a3a, 1).fillRect(340, 44, (600 * hp) / MUSHROOM.hp, 16);
    const me = this.w.players[ME];
    g.fillStyle(0x000000, 0.6).fillRect(24, 24, 240, 14);
    g.fillStyle(0x4fd07a, 1).fillRect(24, 24, (240 * me.hp) / me.maxHp, 14);
  }

  private showResult() {
    this.ended = true;
    const win = this.w.result === 'win';
    this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.6).setScrollFactor(0).setDepth(200);
    this.add.text(640, 290, win ? '승리' : '패배', { fontSize: '72px', color: win ? '#ffe066' : '#ff6b5a' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(201);
    const btn = this.add.text(640, 420, '다시 하기', { fontSize: '34px', color: '#ffffff', backgroundColor: '#2f6fb0', padding: { x: 24, y: 12 } })
      .setOrigin(0.5).setScrollFactor(0).setDepth(201).setInteractive();
    btn.on('pointerdown', () => this.scene.restart());
  }
}
