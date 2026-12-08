// 조작: 왼쪽 절반 아무 곳 = 조이스틱, 오른쪽 아래 = Q 버튼(누르는 동안), Q 위 = 아이템 4칸.
// PC 는 WASD/방향키 + 스페이스·Q + 1 ~ 4
import Phaser from 'phaser';
import type { PlayerInput, Slot } from '../core/types';
import { SHOP } from '../data/items';
import { uiAlpha } from './settings';

const STICK_R = 90;
const BTN = { x: 1280 - 140, y: 720 - 130, r: 70 };
// 아래 가운데는 보스전 시작 때 내 캐릭터가 서는 곳이라 Q 위 오른쪽에 둔다
const ITEM_BTN = [0, 1, 2, 3].map(i => ({ x: 1020 + 75 * i, y: 450, r: 30 }));

export class Controls {
  private stickId = -1;
  private stickBase = { x: 0, y: 0 };
  private stick = { x: 0, y: 0 };
  private attackId = -1;
  private item?: number; // 다음 read() 한 번만 돌려줌
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private gfx: Phaser.GameObjects.Graphics;
  private itemText: Phaser.GameObjects.Text[];

  constructor(private scene: Phaser.Scene) {
    this.keys = scene.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,Q,ONE,TWO,THREE,FOUR') as Record<string, Phaser.Input.Keyboard.Key>;
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(100);
    const alpha = uiAlpha(); // 캠프에서 고른 진하기. 버튼이 투기장을 가리지 않게
    this.gfx.setAlpha(alpha);
    scene.add.text(BTN.x, BTN.y, 'Q', { fontSize: '34px', color: '#ffffff' }).setOrigin(0.5).setScrollFactor(0).setDepth(101).setAlpha(alpha);
    this.itemText = ITEM_BTN.map(b => scene.add.text(b.x, b.y, '', { fontSize: '18px', color: '#ffffff', align: 'center' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(101).setAlpha(alpha));
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((k, i) => this.keys[k].on('down', () => { this.item = i; }));

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const it = ITEM_BTN.findIndex(b => Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 1.2);
      if (it >= 0) this.item = it;
      else if (Math.hypot(p.x - BTN.x, p.y - BTN.y) <= BTN.r * 1.3) this.attackId = p.id;
      else if (p.x < 640 && this.stickId < 0) { this.stickId = p.id; this.stickBase = { x: p.x, y: p.y }; this.stick = { x: 0, y: 0 }; }
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id !== this.stickId) return;
      const dx = p.x - this.stickBase.x, dy = p.y - this.stickBase.y, d = Math.hypot(dx, dy), k = d > STICK_R ? STICK_R / d : 1;
      this.stick = { x: (dx * k) / STICK_R, y: (dy * k) / STICK_R };
    });
    const up = (p: Phaser.Input.Pointer) => {
      if (p.id === this.stickId) { this.stickId = -1; this.stick = { x: 0, y: 0 }; }
      if (p.id === this.attackId) this.attackId = -1;
    };
    scene.input.on('pointerup', up);
    scene.input.on('pointerupoutside', up);
    // 전화·앱 전환이면 손을 뗀 신호가 안 올 수 있어서 모두 놓은 것으로 한다
    const release = () => this.releaseAll();
    scene.game.events.on(Phaser.Core.Events.HIDDEN, release);
    scene.game.events.on(Phaser.Core.Events.BLUR, release);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.game.events.off(Phaser.Core.Events.HIDDEN, release);
      scene.game.events.off(Phaser.Core.Events.BLUR, release);
    });
  }

  releaseAll() { this.stickId = -1; this.attackId = -1; this.stick = { x: 0, y: 0 }; }

  read(id: number): PlayerInput {
    const k = this.keys;
    const kx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const ky = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    const item = this.item;
    this.item = undefined;
    return { id, mx: kx || this.stick.x, my: ky || this.stick.y, attack: this.attackId >= 0 || k.SPACE.isDown || k.Q.isDown, item };
  }

  /** cdLeft: Q 남은 대기 비율 0 ~ 1 (버튼을 그만큼 어둡게 덮음) */
  draw(items: Slot[], cdLeft: number) {
    const g = this.gfx.clear();
    if (this.stickId >= 0) {
      g.fillStyle(0xffffff, 0.12).fillCircle(this.stickBase.x, this.stickBase.y, STICK_R);
      g.fillStyle(0xffffff, 0.35).fillCircle(this.stickBase.x + this.stick.x * STICK_R, this.stickBase.y + this.stick.y * STICK_R, 36);
    }
    g.fillStyle(0xd04a3a, this.attackId >= 0 ? 0.8 : 0.45).fillCircle(BTN.x, BTN.y, BTN.r);
    if (cdLeft > 0) {
      g.fillStyle(0x000000, 0.55).beginPath().moveTo(BTN.x, BTN.y)
        .arc(BTN.x, BTN.y, BTN.r, -Math.PI / 2, -Math.PI / 2 + cdLeft * Math.PI * 2).closePath().fillPath();
    }
    ITEM_BTN.forEach((b, i) => {
      const s = items[i];
      g.fillStyle(0x2f6fb0, s ? 0.6 : 0.2).fillCircle(b.x, b.y, b.r);
      this.itemText[i].setText(s ? `${SHOP[s.id].name[0]}\n${s.n}` : `${i + 1}`);
    });
  }
}
