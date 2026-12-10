// 제목: 난이도·캐릭터 카드 고르고 시작, 저장이 있으면 이어 하기, 같이 하기. 주소에 ?room=코드 면 바로 그 방으로
// 배치: docs/2026-12-10-ui-mockup/screens.html 3번. 글자·버튼을 먼저 그리고, 바닥·캐릭터 그림은 받는 대로 (첫 판에서 어차피 쓰는 그림)
import Phaser from 'phaser';
import type { CharId, Difficulty } from '../core/types';
import { newRun } from '../core/run';
import { CHARS } from '../data/characters';
import { DIFFICULTY } from '../data/difficulty';
import { button, COLOR, label, panel } from './ui';
import { artMeta, loadArt } from './art';
import { dir8 } from './look';
import { loadRun } from './save';
import { normalizeCode } from '../net/code';

const MAIN = { str: '힘', int: '지능', agi: '민첩' } as const;
const IDS = Object.keys(CHARS) as CharId[];
const CARD_X = [356, 640, 924], CARD_Y = 250, CARD_W = 250, CARD_H = 270;

export class TitleScene extends Phaser.Scene {
  private diff: Difficulty = 'hard';
  private char: CharId = 'archer';

  constructor() { super('title'); }

  create() {
    const room = new URLSearchParams(location.search).get('room');
    if (room !== null) { // 링크로 옴: 주소에서 room 을 지워 새로고침해도 다시 들어가지 않게
      history.replaceState(null, '', location.pathname);
      this.scene.start('room', { join: normalizeCode(room) });
      return;
    }
    label(this, 640, 40, '보스 레이드', 84, '#f6dc8a').setStroke('#000000', 6).setOrigin(0.5, 0);
    const diffs = (['easy', 'hard', 'expert'] as Difficulty[]).map((d, i) =>
      ({ d, b: button(this, 490 + i * 150, 198, DIFFICULTY[d].name, () => { this.diff = d; paint(); }, 21, 'wood', { w: 150 }) }));
    const glow = this.add.graphics().setDepth(200);
    IDS.forEach((c, i) => {
      const def = CHARS[c], x = CARD_X[i];
      panel(this, x - CARD_W / 2, CARD_Y, CARD_W, CARD_H);
      label(this, x, CARD_Y + 196, def.name, 24).setOrigin(0.5);
      label(this, x, CARD_Y + 232, `${MAIN[def.main]} · ${def.tier} · ${def.q.name}`, 16, COLOR.muted).setOrigin(0.5);
      this.add.zone(x, CARD_Y + CARD_H / 2, CARD_W, CARD_H).setInteractive({ useHandCursor: true }).on('pointerdown', () => { this.char = c; paint(); });
    });
    const paint = () => {
      for (const { d, b } of diffs) b.setKind(d === this.diff ? 'gold' : 'wood');
      const x = CARD_X[IDS.indexOf(this.char)] - CARD_W / 2; // 고른 카드는 금빛 테두리
      glow.clear().lineStyle(10, 0xf2cf6e, 0.3).strokeRect(x - 4, CARD_Y - 4, CARD_W + 8, CARD_H + 8)
        .lineStyle(3, 0xfbe7a8, 1).strokeRect(x, CARD_Y, CARD_W, CARD_H);
    };
    paint();
    const saved = loadRun();
    const start = () => this.scene.start('camp', { run: newRun(this.char, this.diff, Date.now() % 1e9) });
    if (saved) {
      button(this, 390, 610, '이어 하기', () => this.scene.start('camp', { run: saved }), 24, 'wood', { w: 200, h: 60 });
      button(this, 640, 610, '시작', start, 34, 'gold', { w: 260, h: 76 });
      button(this, 890, 610, '같이 하기', () => this.scene.start('room', {}), 24, 'wood', { w: 200, h: 60 });
    } else {
      button(this, 520, 610, '시작', start, 34, 'gold', { w: 260, h: 76 });
      button(this, 790, 610, '같이 하기', () => this.scene.start('room', {}), 24, 'wood', { w: 200, h: 60 });
    }
    // 그림은 받는 대로: 어두운 바닥 + 가장자리를 더 어둡게, 카드에 정면 대기 그림
    loadArt(this, IDS);
    if (!this.textures.exists('floor_mushroom')) this.load.image('floor_mushroom', 'art/floor_mushroom.webp');
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      if (this.textures.exists('floor_mushroom')) {
        this.add.image(640, 360, 'floor_mushroom').setDisplaySize(1400, 1400).setDepth(-2);
        const g = this.add.graphics().setDepth(-1).fillStyle(0x000000, 0.35).fillRect(0, 0, 1280, 720);
        for (let i = 0; i < 6; i++) g.lineStyle(120, 0x000000, 0.14).strokeCircle(640, 360, 480 + i * 110);
      }
      IDS.forEach((c, i) => {
        const m = artMeta(this, c);
        if (m) this.add.image(CARD_X[i], CARD_Y + 92, `${c}_idle`, dir8(0, 1) * m.anims.idle.frames).setScale(170 / m.frameHeight).setDepth(201);
      });
    });
    this.load.start();
  }
}
