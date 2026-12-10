// 조작: 조이스틱(떠다님 = 왼쪽 절반 아무 곳, 고정 = 왼쪽 아래 한 곳. stick.ts), 오른쪽 아래 = Q 버튼(누르는 동안) + W·E·R(한 번 누르기), 그 위 = 아이템 4칸.
// PC 는 방향키 이동 + Q(누르는 동안)·스페이스 + W·E·R + 1 ~ 4. W 가 위쪽 이동과 겹쳐서 WASD 는 쓰지 않는다
import Phaser from 'phaser';
import type { PlayerInput, SkillKey, Slot } from '../core/types';
import { SHOP } from '../data/items';
import { stickMode, uiAlpha } from './settings';
import { STICK_HOME, STICK_R, stickStart } from './stick';
import { label } from './ui';

const BTN = { x: 1280 - 140, y: 720 - 130, r: 70 };
const SKILL_BTN: Record<SkillKey, { x: number; y: number; r: number }> = {
  w: { x: 985, y: 640, r: 44 }, e: { x: 1015, y: 520, r: 44 }, r: { x: 1115, y: 455, r: 44 },
};
const SKILL_KEYS: SkillKey[] = ['w', 'e', 'r'];
// 아래 가운데는 보스전 시작 때 내 캐릭터가 서는 곳이라 오른쪽 스킬 버튼 위에 둔다
const ITEM_BTN = [0, 1, 2, 3].map(i => ({ x: 1020 + 75 * i, y: 375, r: 30 }));

/** 스킬 버튼 그릴 때 필요한 것: 배웠는지, 남은 대기 비율 0 ~ 1, 마나 모자람 */
export type SkillView = { learned: boolean; cd: number; noMana: boolean };

export class Controls {
  private stickId = -1;
  private stickBase = { x: 0, y: 0 };
  private stick = { x: 0, y: 0 };
  private attackId = -1;
  private item?: number;     // 다음 read() 한 번만 돌려줌
  private cast?: SkillKey;   // 다음 read() 한 번만 돌려줌
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private gfx: Phaser.GameObjects.Graphics;
  private body!: Phaser.GameObjects.Image;
  private ghost!: Phaser.GameObjects.Image;
  private itemText: Phaser.GameObjects.Text[];
  private texts: Phaser.GameObjects.Text[] = [];
  private blocked = false; // 일시정지 메뉴가 열려 있는 동안

  /** names: 버튼 안에 쓸 기술 이름 (Q 는 한 줄, W·E·R 은 띄어쓰기에서 두 줄) */
  constructor(private scene: Phaser.Scene, names: Record<'q' | SkillKey, string>) {
    this.keys = scene.input.keyboard!.addKeys('UP,DOWN,LEFT,RIGHT,SPACE,Q,W,E,R,ONE,TWO,THREE,FOUR') as Record<string, Phaser.Input.Keyboard.Key>;
    this.drawStatic(scene);
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(100);
    const text = (x: number, y: number, s: string, size: number) => {
      const t = label(scene, x, y, s, size, '#ffffff').setOrigin(0.5).setDepth(101);
      this.texts.push(t);
      return t;
    };
    text(BTN.x, BTN.y, names.q, 20);
    text(BTN.x + BTN.r * 0.62, BTN.y + BTN.r * 0.62, 'Q', 17);
    for (const k of SKILL_KEYS) {
      const b = SKILL_BTN[k];
      text(b.x, b.y, names[k].replace(' ', '\n'), 15);
      text(b.x + b.r * 0.68, b.y + b.r * 0.68, k.toUpperCase(), 14);
    }
    this.itemText = ITEM_BTN.map(b => text(b.x, b.y, '', 18));
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((k, i) => this.keys[k].on('down', () => { this.item = i; }));
    for (const k of SKILL_KEYS) this.keys[k.toUpperCase()].on('down', () => { this.cast = k; });
    this.setAlpha(uiAlpha()); // 고른 진하기. 버튼이 투기장을 가리지 않게

    // 버튼(일시정지·결과)을 누른 손가락은 조작으로 치지 않는다. 메뉴를 닫는 누름도 이 뒤에 와서 blocked 만으로는 못 막음
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.blocked || over.length) return;
      const it = ITEM_BTN.findIndex(b => Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 1.2);
      const sk = SKILL_KEYS.find(k => Math.hypot(p.x - SKILL_BTN[k].x, p.y - SKILL_BTN[k].y) <= SKILL_BTN[k].r * 1.15);
      if (it >= 0) this.item = it;
      else if (sk) this.cast = sk;
      else if (Math.hypot(p.x - BTN.x, p.y - BTN.y) <= BTN.r * 1.3) this.attackId = p.id;
      else if (this.stickId < 0) {
        const base = stickStart(stickMode(), p.x, p.y);
        if (base) { this.stickId = p.id; this.stickBase = base; this.stick = { x: 0, y: 0 }; }
      }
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

  /** 버튼 진하기 (일시정지 메뉴에서 바꾸면 바로) */
  setAlpha(a: number) { for (const o of [this.body, this.ghost, this.gfx, ...this.texts]) o.setAlpha(a); }

  /** 메뉴가 열려 있는 동안: 누름을 무시하고 read() 는 가만히 서 있기 */
  setBlocked(on: boolean) { this.blocked = on; if (on) this.releaseAll(); }

  read(id: number): PlayerInput {
    const k = this.keys;
    const kx = (k.RIGHT.isDown ? 1 : 0) - (k.LEFT.isDown ? 1 : 0);
    const ky = (k.DOWN.isDown ? 1 : 0) - (k.UP.isDown ? 1 : 0);
    const { item, cast } = this;
    this.item = undefined;
    this.cast = undefined;
    if (this.blocked) return { id, mx: 0, my: 0 };
    const q = this.attackId >= 0 || k.SPACE.isDown || k.Q.isDown;
    return { id, mx: kx || this.stick.x, my: ky || this.stick.y, cast: cast ?? (q ? 'q' : undefined), item };
  }

  /** 바뀌지 않는 것(버튼 몸체·손 뗐을 때 조이스틱)은 그림으로 한 번 구워 둔다. Phaser 는 Graphics 를 매 프레임 다시 그려서 원·테두리를 그대로 두면 1.5ms 더 듦 (?perf=1, PC) */
  private drawStatic(scene: Phaser.Scene) {
    const bake = (key: string, x: number, y: number, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics, ox: number, oy: number) => void) => {
      if (!scene.textures.exists(key)) {
        const g = scene.make.graphics({}, false);
        draw(g, -x, -y);
        g.generateTexture(key, w, h).destroy();
      }
      return scene.add.image(x, y, key).setOrigin(0).setScrollFactor(0).setDepth(100);
    };
    // 워크풍 동그라미: 어두운 바탕 + 밝은 안쪽 + 금테. Q 는 붉게
    this.body = bake('ui:controls', 930, 336, 350, 384, (g, ox, oy) => {
      const round = (b: { x: number; y: number; r: number }, out: number, inn: number) =>
        g.fillStyle(out, 0.9).fillCircle(b.x + ox, b.y + oy, b.r).fillStyle(inn, 0.9).fillCircle(b.x + ox, b.y + oy - b.r * 0.08, b.r * 0.78)
          .lineStyle(b.r > 40 ? 4 : 3, 0xc9a35a, 0.9).strokeCircle(b.x + ox, b.y + oy, b.r);
      round(BTN, 0x3a0d06, 0x8a2a1a);
      for (const k of SKILL_KEYS) round(SKILL_BTN[k], 0x1b130b, 0x4a3a28);
      for (const b of ITEM_BTN) round(b, 0x1b130b, 0x4a3a28);
    });
    // 손 뗐을 때도 기본 자리에 흐리게: 어디를 누르면 움직이는지
    const R = STICK_R + 4;
    this.ghost = bake('ui:stick', STICK_HOME.x - R, STICK_HOME.y - R, R * 2, R * 2, g =>
      g.fillStyle(0x000000, 0.1).fillCircle(R, R, STICK_R).lineStyle(3, 0xc9a35a, 0.3).strokeCircle(R, R, STICK_R)
        .fillStyle(0xc9a35a, 0.22).fillCircle(R, R, 36));
  }

  /** qCd: Q 남은 대기 비율 0 ~ 1. 대기는 어두운 부채꼴, 마나 부족은 파랗게, 안 배운 스킬·빈 아이템 칸은 어둡게 덮음 */
  draw(items: Slot[], qCd: number, skills: Record<SkillKey, SkillView>) {
    const g = this.gfx.clear();
    this.ghost.setVisible(this.stickId < 0);
    if (this.stickId >= 0) {
      g.fillStyle(0xffffff, 0.12).fillCircle(this.stickBase.x, this.stickBase.y, STICK_R);
      g.fillStyle(0xffffff, 0.35).fillCircle(this.stickBase.x + this.stick.x * STICK_R, this.stickBase.y + this.stick.y * STICK_R, 36);
    }
    const pie = (b: { x: number; y: number; r: number }, left: number) => {
      if (left > 0) g.fillStyle(0x000000, 0.55).beginPath().moveTo(b.x, b.y)
        .arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2).closePath().fillPath();
    };
    const dim = (b: { x: number; y: number; r: number }, a: number) => g.fillStyle(0x000000, a).fillCircle(b.x, b.y, b.r + 2);
    if (this.attackId >= 0) g.fillStyle(0xffffff, 0.18).fillCircle(BTN.x, BTN.y, BTN.r);
    pie(BTN, qCd);
    for (const k of SKILL_KEYS) {
      const b = SKILL_BTN[k], s = skills[k];
      if (!s.learned) dim(b, 0.6);
      else if (s.noMana) g.fillStyle(0x2a5ad0, 0.5).fillCircle(b.x, b.y, b.r);
      if (s.learned) pie(b, s.cd);
    }
    ITEM_BTN.forEach((b, i) => {
      const s = items[i];
      if (!s) dim(b, 0.5);
      this.itemText[i].setText(s ? `${SHOP[s.id].name[0]}\n×${s.n}` : `${i + 1}`);
    });
  }
}
