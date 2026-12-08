// 세 장면이 같이 쓰는 글자 버튼과 글
import Phaser from 'phaser';

export const BTN_COLOR = '#2f6fb0', BTN_ON = '#d08a2a';

export function button(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, size = 26) {
  return scene.add.text(x, y, text, { fontSize: `${size}px`, color: '#ffffff', backgroundColor: BTN_COLOR, padding: { x: 18, y: 10 } })
    .setOrigin(0.5).setScrollFactor(0).setDepth(201).setInteractive({ useHandCursor: true })
    .on('pointerdown', onClick);
}

export const label = (scene: Phaser.Scene, x: number, y: number, text: string, size = 24, color = '#e8f0e0') =>
  scene.add.text(x, y, text, { fontSize: `${size}px`, color }).setScrollFactor(0).setDepth(201);
