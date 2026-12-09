import Phaser from 'phaser';
import { ArenaScene } from './game/ArenaScene';
import { TitleScene } from './game/TitleScene';
import { CampScene } from './game/CampScene';
import { RoomScene } from './game/RoomScene';

// ?perf=1, ?pattern=N 은 판 없이 바로 투기장 (1단계 확인용)
const q = new URLSearchParams(location.search);
const direct = q.has('perf') || q.has('pattern') || q.has('boss');

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0d1a12',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1280, height: 720 },
  input: { activePointers: 3 }, // 조이스틱 + Q + 아이템
  scene: direct ? [ArenaScene, TitleScene, CampScene, RoomScene] : [TitleScene, CampScene, ArenaScene, RoomScene],
});
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game; // 개발 중 콘솔 확인용
