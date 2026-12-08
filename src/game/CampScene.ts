// 캠프(보스전 사이): 지난 결과, 능력치·Q 분배, 상점, 가방, 출발. 들어올 때와 바꿀 때마다 저장
import Phaser from 'phaser';
import type { BuyResult, RunState, ShopId, StatKey } from '../core/types';
import { buy, playerSpec, spend, spendSkill } from '../core/run';
import { statsOf } from '../core/stats';
import { CHARS } from '../data/characters';
import { RUN, SHOP } from '../data/items';
import { STAGES, needExp } from '../data/stages';
import { button, label } from './ui';
import { saveRun } from './save';
import { nextUiAlpha, uiAlpha } from './settings';

const KEYS: StatKey[] = ['str', 'int', 'agi'];
const STAT_NAME: Record<StatKey, string> = { str: '힘', int: '지능', agi: '민첩' };
const WHY: Record<Exclude<BuyResult, 'ok'>, string> = {
  gold: '골드가 모자랍니다',
  full: `가방이 가득 찼습니다 (${RUN.slots}칸, 같은 것 ${RUN.stackMax}개까지)`,
  max: `목숨은 ${RUN.maxLives}개까지`,
  once: '생명의 깃털은 스테이지마다 1개',
};

type TextKey = 'head' | 'last' | 'pts' | 'derived' | 'q' | 'bag' | 'msg';

export class CampScene extends Phaser.Scene {
  private run!: RunState;
  private t!: Record<TextKey, Phaser.GameObjects.Text>;
  private stat!: Record<StatKey, Phaser.GameObjects.Text>;

  constructor() { super('camp'); }

  create(data: { run: RunState }) {
    this.run = data.run;
    saveRun(this.run);
    this.t = {
      head: label(this, 40, 24, '', 26, '#ffe066'), last: label(this, 40, 66, ''),
      pts: label(this, 40, 130, '', 26), derived: label(this, 40, 360, ''), q: label(this, 40, 420, ''),
      bag: label(this, 660, 598, '', 22), msg: label(this, 660, 634, '', 22, '#ff9a8a'),
    };
    this.stat = {} as Record<StatKey, Phaser.GameObjects.Text>;
    KEYS.forEach((k, i) => {
      this.stat[k] = label(this, 60, 178 + i * 58, '', 26);
      button(this, 320, 194 + i * 58, '+', () => { spend(this.run, k); this.changed(); }, 28);
    });
    button(this, 560, 444, 'Q +', () => { spendSkill(this.run, 'q'); this.changed(); }, 28);
    const pct = (a: number) => `보스전 버튼 진하기 ${Math.round(a * 100)}%`;
    const alphaBtn = button(this, 200, 670, pct(uiAlpha()), () => alphaBtn.setText(pct(nextUiAlpha())), 22);
    label(this, 660, 110, '상점', 26, '#ffe066');
    (Object.keys(SHOP) as ShopId[]).forEach((id, i) => {
      const y = 156 + i * 50;
      label(this, 680, y - 14, SHOP[id].name);
      label(this, 1000, y - 14, `${SHOP[id].price}`, 24, '#ffe066');
      button(this, 1150, y, '사기', () => {
        const r = buy(this.run, id);
        this.t.msg.setText(r === 'ok' ? '' : WHY[r]);
        this.changed();
      }, 24);
    });
    button(this, 1140, 670, '출발', () => this.scene.start('arena', { run: this.run }), 34);
    this.refresh();
  }

  private changed() { saveRun(this.run); this.refresh(); }

  private refresh() {
    const r = this.run, c = CHARS[r.char], s = statsOf(c, r.level, r.alloc), p = playerSpec(r);
    const exp = r.level >= RUN.maxLevel ? '최대' : `${r.exp}/${needExp(r.level)}`;
    this.t.head.setText(`스테이지 ${r.stage + 1}/${STAGES.length} · ${r.diff} · ${c.name} Lv ${r.level} (경험 ${exp})   ${'♥'.repeat(r.lives)}   골드 ${r.gold}`);
    this.t.last.setText(!r.last ? `다음 보스: ${STAGES[r.stage].name}`
      : r.last.win ? `지난 보스전: 승리  +${r.last.gold} 골드  +${r.last.exp} 경험`
      : `지난 보스전: 패배  목숨 -1  +${r.last.gold} 골드`);
    this.t.pts.setText(`능력치 (남은 점수 ${r.free})`);
    for (const k of KEYS) this.stat[k].setText(`${STAT_NAME[k]}  ${Math.floor(s[k])}${k === c.main ? '  (주)' : ''}`);
    this.t.derived.setText(`체력 ${Math.round(p.maxHp)} · 방어 ${p.armor.toFixed(1)} · 마나 ${Math.round(p.maxMana)}`);
    this.t.q.setText(`Q ${c.q.name}  Lv ${r.skills.q}  (스킬 포인트 ${r.skillPts})\n피해 ${Math.round(p.q.dmg)} · 대기 ${p.q.cd.toFixed(2)}초`);
    const bag = r.items.map(i => `[${SHOP[i.id].name} ×${i.n}]`);
    while (bag.length < RUN.slots) bag.push('[ ]');
    this.t.bag.setText(`가방 ${bag.join(' ')}`);
  }
}
