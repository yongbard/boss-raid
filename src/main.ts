import Phaser from 'phaser';

class ArenaScene extends Phaser.Scene {
  create() {
    this.add.circle(640, 360, 300, 0x2a4a32).setStrokeStyle(4, 0x6b8f5a);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0d1a12',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1280, height: 720 },
  scene: ArenaScene,
});
