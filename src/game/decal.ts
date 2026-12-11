// 효과 그림(흰 SVG 에 색 입힘)을 매 프레임 돌려 쓰는 이미지 칸. begin() → img/slice/tile → end() 가 안 쓴 칸을 숨김.
// 텍스처가 없으면(그림을 못 받음) false → 부른 쪽이 도형으로 그림
import Phaser from 'phaser';

const CAP = 600; // 종류마다 칸 상한 (넘으면 그리지 않음)
const EDGE = 24; // tele_rect NineSlice 가장자리 (늘리지 않는 부분)

export interface DecalOpt { rot?: number; tint?: number; alpha?: number; depth?: number; ox?: number; oy?: number; add?: boolean }

export class Decals {
  private imgs: Phaser.GameObjects.Image[] = [];
  private slices: Phaser.GameObjects.NineSlice[] = [];
  private tiles: Phaser.GameObjects.TileSprite[] = [];
  private ni = 0; private ns = 0; private nt = 0;

  constructor(private scene: Phaser.Scene) {}

  begin() { this.ni = this.ns = this.nt = 0; }

  has(key: string) { return this.scene.textures.exists(key); }

  /** 가운데(ox 0.5) 또는 왼쪽(ox 0) 기준 w × h 이미지 */
  img(key: string, x: number, y: number, w: number, h: number, o: DecalOpt = {}): boolean {
    if (!this.scene.textures.exists(key) || this.ni >= CAP) return false;
    if (this.ni === this.imgs.length) this.imgs.push(this.scene.add.image(0, 0, key));
    this.imgs[this.ni++].setTexture(key).setOrigin(o.ox ?? 0.5, o.oy ?? 0.5).setPosition(x, y).setDisplaySize(w, h).setRotation(o.rot ?? 0)
      .setTint(o.tint ?? 0xffffff).setAlpha(o.alpha ?? 1).setDepth(o.depth ?? 2)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setVisible(true);
    return true;
  }

  /** (x, y) 에서 rot 방향으로 len, 폭 w 인 사각형. 테두리 두께는 늘어나지 않음 */
  slice(key: string, x: number, y: number, len: number, w: number, o: DecalOpt = {}): boolean {
    if (!this.scene.textures.exists(key) || this.ns >= CAP) return false;
    if (this.ns === this.slices.length) this.slices.push(this.scene.add.nineslice(0, 0, key, undefined, 128, 128, EDGE, EDGE, EDGE, EDGE));
    const s = this.slices[this.ns++], W = Math.max(len, EDGE * 2), H = Math.max(w, EDGE * 2);
    if (s.width !== W || s.height !== H) s.setSize(W, H); // 크기가 바뀔 때만 (꼭짓점을 다시 만듦)
    s.setOrigin(0, 0.5).setPosition(x, y).setRotation(o.rot ?? 0).setTint(o.tint ?? 0xffffff).setAlpha(o.alpha ?? 1).setDepth(o.depth ?? 2)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setVisible(true);
    return true;
  }

  /** 무늬가 이어지는 사각형 (rot 방향으로 len, 폭 w). 무늬 한 칸 높이 = w, scroll 만큼 앞으로 흐름 */
  tile(key: string, x: number, y: number, len: number, w: number, scroll: number, o: DecalOpt = {}): boolean {
    if (!this.scene.textures.exists(key) || this.nt >= CAP) return false;
    if (this.nt === this.tiles.length) this.tiles.push(this.scene.add.tileSprite(0, 0, 64, 64, key));
    const t = this.tiles[this.nt++], src = this.scene.textures.get(key).getSourceImage() as { height: number }, k = w / src.height;
    if (t.width !== len || t.height !== w) t.setSize(len, w);
    t.setTexture(key).setTileScale(k, k).setOrigin(0, 0.5).setPosition(x, y).setRotation(o.rot ?? 0).setTint(o.tint ?? 0xffffff)
      .setAlpha(o.alpha ?? 1).setDepth(o.depth ?? 2).setVisible(true);
    t.tilePositionX = -scroll / k;
    return true;
  }

  end() {
    for (let i = this.ni; i < this.imgs.length; i++) this.imgs[i].setVisible(false);
    for (let i = this.ns; i < this.slices.length; i++) this.slices[i].setVisible(false);
    for (let i = this.nt; i < this.tiles.length; i++) this.tiles[i].setVisible(false);
  }
}
