import Phaser from 'phaser';
import { ArenaScene } from './game/ArenaScene';
import { TitleScene } from './game/TitleScene';
import { CampScene } from './game/CampScene';
import { RoomScene } from './game/RoomScene';

// ?perf=1, ?pattern=N 은 판 없이 바로 투기장 (1단계 확인용)
const q = new URLSearchParams(location.search);
const direct = q.has('perf') || q.has('pattern') || q.has('boss');

function start() {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#0d1a12',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1280, height: 720 },
    input: { activePointers: 3 }, // 조이스틱 + Q + 아이템
    scene: direct ? [ArenaScene, TitleScene, CampScene, RoomScene] : [TitleScene, CampScene, ArenaScene, RoomScene],
  });
  if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game; // 개발 중 콘솔 확인용
}

// 글자는 처음 그릴 때 캔버스에 찍혀서, 글꼴이 오기 전에 띄우면 시스템 글꼴로 굳는다. 3초 안에 못 받으면 그냥 시작
Promise.race([document.fonts.load('700 24px "Gowun Batang"'), new Promise(r => setTimeout(r, 3000))]).then(start, start);
