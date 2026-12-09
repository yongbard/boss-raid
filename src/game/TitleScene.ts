// 제목: 난이도·캐릭터 고르고 시작, 저장이 있으면 이어 하기, 같이 하기. 주소에 ?room=코드 면 바로 그 방으로
import Phaser from 'phaser';
import type { CharId, Difficulty } from '../core/types';
import { newRun } from '../core/run';
import { CHARS } from '../data/characters';
import { BTN_COLOR, BTN_ON, button, label } from './ui';
import { loadRun } from './save';
import { normalizeCode } from '../net/code';

const MAIN = { str: '힘', int: '지능', agi: '민첩' } as const;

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
    label(this, 640, 90, '보스 레이드', 64, '#ffe066').setOrigin(0.5);
    const diffs = (['easy', 'hard', 'expert'] as Difficulty[]).map((d, i) =>
      ({ d, b: button(this, 440 + i * 200, 230, d, () => { this.diff = d; paint(); }) }));
    const chars = (Object.keys(CHARS) as CharId[]).map((c, i) => {
      const def = CHARS[c];
      const text = `${def.name}\n${MAIN[def.main]} · ${def.tier} · Q ${def.q.name}`;
      return { c, b: button(this, 240 + i * 400, 370, text, () => { this.char = c; paint(); }, 24).setAlign('center') };
    });
    const paint = () => {
      for (const { d, b } of diffs) b.setBackgroundColor(d === this.diff ? BTN_ON : BTN_COLOR);
      for (const { c, b } of chars) b.setBackgroundColor(c === this.char ? BTN_ON : BTN_COLOR);
    };
    paint();
    const saved = loadRun();
    button(this, saved ? 500 : 640, 550, '시작', () =>
      this.scene.start('camp', { run: newRun(this.char, this.diff, Date.now() % 1e9) }), 34);
    if (saved) button(this, 780, 550, '이어 하기', () => this.scene.start('camp', { run: saved }), 34);
    button(this, 640, 650, '같이 하기', () => this.scene.start('room', {}), 30);
  }
}
