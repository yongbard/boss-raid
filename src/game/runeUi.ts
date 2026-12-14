// 룬 그리기(갈래 색 동그라미 + 첫 글자 + 등급 테두리), 바뀐 값 한 줄, 3택1 덮개 (설계 9단계 6.6절, 그림 SVG 는 9c)
import Phaser from 'phaser';
import type { CharId, SkillMod } from '../core/types';
import { canSlot } from '../core/runes';
import { CHARS } from '../data/characters';
import { RUNES, type RuneCat, type RuneId } from '../data/runes';
import { COLOR, label, panel } from './ui';

const CAT: Record<RuneCat, number> = { shape: 0x3a78b8, effect: 0xc0602a, res: 0x3f8a3f, link: 0x8a48b0, legend: 0x8a6a1a };
const EDGE = { common: 0xc9a35a, rare: 0x7cc4ff, legend: 0xff9a3a };
export const RARITY_NAME = { common: '일반', rare: '희귀', legend: '전설' };

/** 룬 동그라미 (가운데 x, y, 반지름 r). 글자는 따로(label) — 부르는 쪽이 첫 글자를 둠 */
export function drawRune(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, id: RuneId, alpha = 1) {
  const d = RUNES[id];
  g.fillStyle(0x000000, 0.5 * alpha).fillCircle(x + 2, y + 3, r)
    .fillStyle(CAT[d.cat], alpha).fillCircle(x, y, r)
    .fillStyle(0xffffff, 0.18 * alpha).fillCircle(x - r * 0.25, y - r * 0.3, r * 0.45)
    .lineStyle(Math.max(2, r / 9), EDGE[d.rarity], alpha).strokeCircle(x, y, r);
}

/** 룬 행동 한 줄: "+1발 · 반복 60%" */
export function modLine(m?: SkillMod): string {
  if (!m) return '';
  const pct = (x: number) => `${Math.round(x * 100)}%`, out: string[] = [];
  if (m.extra) out.push(`+${m.extra}발`);
  if (m.repeat) out.push(`반복 ${pct(m.repeat)}`);
  if (m.echo) out.push(`메아리 ${pct(m.echo)}`);
  if (m.trail) out.push(`잔상 ${pct(m.trail)}`);
  if (m.quake) out.push(`충격 ${pct(m.quake)}`);
  if (m.burn) out.push(`화상 ${pct(m.burn)}`);
  if (m.bolt) out.push(`낙뢰 ${pct(m.bolt)}`);
  if (m.blast) out.push(`폭발 ${pct(m.blast)}`);
  if (m.gauge) out.push(`게이지 ×${m.gauge.toFixed(2)}`);
  if (m.link) out.push('Q 초기화');
  return out.join(' · ');
}

/** 이 캐릭터에서 룬을 낄 수 있는 스킬 이름: "Q 관통 화살 · E 뒤로 뛰며 쏘기" */
export const fitsText = (char: CharId, id: RuneId) =>
  (['q', 'w', 'e'] as const).filter(k => canSlot(id, CHARS[char][k], k)).map(k => `${k.toUpperCase()} ${CHARS[char][k].name}`).join(' · ');

/** 3택1 덮개: 화면을 막고 카드 셋, 누르면 onPick(i) 하고 사라짐 */
export function offerOverlay(scene: Phaser.Scene, char: CharId, ids: RuneId[], nth: number, total: number, onPick: (i: number) => void) {
  const objs: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { objs.push(o); return o; };
  add(scene.add.rectangle(640, 360, 1280, 720, 0x000000, 0.72).setScrollFactor(0).setDepth(300).setInteractive()); // 아래를 막음
  add(label(scene, 640, 96, `룬 고르기  ${nth} / ${total}`, 40).setOrigin(0.5).setDepth(302));
  add(label(scene, 640, 142, '하나를 골라 가방에 넣습니다. 정비의 룬 칸에서 스킬에 끼웁니다', 18, COLOR.muted).setOrigin(0.5).setDepth(302));
  const g = add(scene.add.graphics().setScrollFactor(0).setDepth(302)); // 카드 틀(301) 위
  ids.forEach((id, i) => {
    const d = RUNES[id], cx = 340 + i * 300, top = 190;
    add(panel(scene, cx - 130, top, 260, 380).setDepth(301));
    g.lineStyle(3, EDGE[d.rarity], 1).strokeRect(cx - 130, top, 260, 380);
    drawRune(g, cx, top + 80, 48, id);
    add(label(scene, cx, top + 80, d.name[0], 40, '#ffffff').setOrigin(0.5).setDepth(303));
    add(label(scene, cx, top + 160, d.name, 30).setOrigin(0.5).setDepth(302));
    add(label(scene, cx, top + 196, RARITY_NAME[d.rarity], 17, d.rarity === 'rare' ? '#7cc4ff' : COLOR.muted).setOrigin(0.5).setDepth(302));
    add(label(scene, cx, top + 250, d.text, 18).setOrigin(0.5).setAlign('center').setWordWrapWidth(230).setDepth(302));
    add(label(scene, cx, top + 330, fitsText(char, id), 14, COLOR.muted).setOrigin(0.5).setAlign('center').setWordWrapWidth(230).setDepth(302));
    add(scene.add.zone(cx - 130, top, 260, 380).setOrigin(0).setScrollFactor(0).setDepth(303).setInteractive()
      .on('pointerdown', () => { for (const o of objs) o.destroy(); onPick(i); }));
  });
}
