import Phaser from 'phaser';
import { ArenaScene } from './game/ArenaScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0d1a12',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1280, height: 720 },
  scene: ArenaScene,
});
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game; // 개발 중 콘솔 확인용
