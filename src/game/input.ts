// 조작: 왼쪽 절반 아무 곳 = 조이스틱, 오른쪽 아래 = 공격 버튼(누르는 동안). PC 는 WASD/방향키 + 스페이스
import Phaser from 'phaser';
import type { PlayerInput } from '../core/types';

const STICK_R = 90;
const BTN = { x: 1280 - 140, y: 720 - 130, r: 70 };

export class Controls {
  private stickId = -1;
  private stickBase = { x: 0, y: 0 };
  private stick = { x: 0, y: 0 };
  private attackId = -1;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private gfx: Phaser.GameObjects.Graphics;

  constructor(private scene: Phaser.Scene) {
    scene.input.addPointer(2);
    this.keys = scene.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(100);
    scene.add.text(BTN.x, BTN.y, '공격', { fontSize: '26px', color: '#ffffff' }).setOrigin(0.5).setScrollFactor(0).setDepth(101);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (Math.hypot(p.x - BTN.x, p.y - BTN.y) <= BTN.r * 1.3) this.attackId = p.id;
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
    return { id, mx: kx || this.stick.x, my: ky || this.stick.y, attack: this.attackId >= 0 || k.SPACE.isDown };
  }

  draw() {
    const g = this.gfx.clear();
    if (this.stickId >= 0) {
      g.fillStyle(0xffffff, 0.12).fillCircle(this.stickBase.x, this.stickBase.y, STICK_R);
      g.fillStyle(0xffffff, 0.35).fillCircle(this.stickBase.x + this.stick.x * STICK_R, this.stickBase.y + this.stick.y * STICK_R, 36);
    }
    g.fillStyle(0xd04a3a, this.attackId >= 0 ? 0.8 : 0.45).fillCircle(BTN.x, BTN.y, BTN.r);
  }
}
