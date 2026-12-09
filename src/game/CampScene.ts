// 캠프(보스전 사이): 지난 결과, 능력치·스킬 분배, 상점·장비(오른쪽 칸 바꾸기), 가방, 출발. 들어올 때와 바꿀 때마다 저장
import Phaser from 'phaser';
import type { BuyResult, RunState, ShopId, SkillLevels, SkillSpec, StatKey } from '../core/types';
import { buy, playerSpec, runStats, spend, spendSkill } from '../core/run';
import { sellEquip } from '../core/equip';
import { CHARS } from '../data/characters';
import { RUN, SHOP } from '../data/items';
import { EQUIP, RARITY } from '../data/equip';
import { STAGES, needExp } from '../data/stages';
import { STAT } from '../data/stats';
import { BTN_COLOR, BTN_ON, button, label } from './ui';
import { saveRun } from './save';
import { nextUiAlpha, uiAlpha } from './settings';

const KEYS: StatKey[] = ['str', 'int', 'agi'];
const SKILLS: (keyof SkillLevels)[] = ['q', 'w', 'e', 'r'];
const STAT_NAME: Record<StatKey, string> = { str: '힘', int: '지능', agi: '민첩' };
const WHY: Record<Exclude<BuyResult, 'ok'>, string> = {
  gold: '골드가 모자랍니다',
  full: `가방이 가득 찼습니다 (${RUN.slots}칸, 같은 것 ${RUN.stackMax}개까지)`,
  max: `목숨은 ${RUN.maxLives}개까지`,
  once: '생명의 깃털은 스테이지마다 1개',
};

/** 스킬 한 줄: 피해·대기·마나 중 있는 것만 */
function skillLine(s: SkillSpec): string {
  const parts = 'dmg' in s ? [`피해 ${Math.round(s.dmg)}`] : [];
  parts.push(`대기 ${s.cd.toFixed(1)}초`);
  if (s.mana > 0) parts.push(`마나 ${s.mana}`);
  return parts.join(' · ');
}

type TextKey = 'head' | 'last' | 'pts' | 'derived' | 'skillHead' | 'passive' | 'bag' | 'msg';

export class CampScene extends Phaser.Scene {
  private run!: RunState;
  private t!: Record<TextKey, Phaser.GameObjects.Text>;
  private stat!: Record<StatKey, Phaser.GameObjects.Text>;
  private skill!: Record<keyof SkillLevels, Phaser.GameObjects.Text>;
  private tab: 'shop' | 'equip' = 'shop';
  private sellLock = 0;
  private tabBtn!: Record<'shop' | 'equip', Phaser.GameObjects.Text>;
  private shopObjs: Phaser.GameObjects.Text[] = [];
  private eqRows: { name: Phaser.GameObjects.Text; text: Phaser.GameObjects.Text; sell: Phaser.GameObjects.Text }[] = [];

  constructor() { super('camp'); }

  create(data: { run: RunState }) {
    this.run = data.run;
    saveRun(this.run);
    this.t = {
      head: label(this, 40, 20, '', 26, '#ffe066'), last: label(this, 40, 58, ''), msg: label(this, 660, 58, '', 22, '#ff9a8a'),
      pts: label(this, 40, 100, '', 24), derived: label(this, 40, 290, '', 22),
      skillHead: label(this, 40, 330, '', 22, '#ffe066'), bag: label(this, 660, 618, '', 22),
      passive: label(this, 40, 606, '', 20, '#ffe066').setWordWrapWidth(600), // 길어서 상점과 겹치지 않게 스킬 아래 따로
    };
    this.stat = {} as Record<StatKey, Phaser.GameObjects.Text>;
    KEYS.forEach((k, i) => {
      this.stat[k] = label(this, 60, 140 + i * 50, '', 24);
      button(this, 320, 154 + i * 50, '+', () => { spend(this.run, k); this.changed(); }, 26);
    });
    this.skill = {} as Record<keyof SkillLevels, Phaser.GameObjects.Text>;
    SKILLS.forEach((k, i) => {
      this.skill[k] = label(this, 40, 368 + i * 58, '', 20);
      button(this, 600, 388 + i * 58, '+', () => { spendSkill(this.run, k); this.changed(); }, 26);
    });
    // 오른쪽 칸: 상점 / 장비 바꾸기. 방금 장비를 얻었으면 장비 칸부터
    const tabTo = (t: 'shop' | 'equip') => { this.tab = t; this.refresh(); };
    this.tabBtn = { shop: button(this, 720, 106, '상점', () => tabTo('shop'), 22), equip: button(this, 880, 106, '', () => tabTo('equip'), 22) };
    for (const b of Object.values(this.tabBtn)) b.setPadding({ x: 18, y: 4 });
    const last = this.run.last;
    this.tab = last?.drops?.length ? 'equip' : 'shop';
    this.shopObjs = [];
    (Object.keys(SHOP) as ShopId[]).forEach((id, i) => {
      const y = 148 + i * 43; // 11줄이 가방 글(618) 위에 들어가게
      this.shopObjs.push(label(this, 680, y - 14, SHOP[id].name), label(this, 1000, y - 14, `${SHOP[id].price}`, 24, '#ffe066'),
        button(this, 1150, y, '사기', () => {
          const r = buy(this.run, id);
          this.t.msg.setText(r === 'ok' ? '' : WHY[r]);
          this.changed();
        }, 22).setPadding({ x: 18, y: 7 })); // 줄 간격 43 안에 들어가게 (겹치면 아래 줄을 삼)
    });
    this.eqRows = Array.from({ length: RUN.equipSlots }, (_, i) => {
      const y = 160 + i * 72;
      return {
        name: label(this, 680, y - 26, '', 24), text: label(this, 680, y + 4, '', 18, '#c8d8c0'),
        sell: button(this, 1150, y, '', () => {
          if (this.time.now < this.sellLock) return; // 두 번 빨리 누르면 위로 올라온 다음 장비까지 팔리지 않게
          this.sellLock = this.time.now + 400;
          const id = this.run.equip[i];
          if (id && sellEquip(this.run, i)) this.t.msg.setText(`${EQUIP[id].name} 팔아 +${RARITY[EQUIP[id].rarity].sell} 골드`);
          this.changed();
        }, 22).setPadding({ x: 18, y: 7 }),
      };
    });
    if (last?.dropGold) this.t.msg.setText(`겹치거나 칸이 차서 장비 대신 +${last.dropGold} 골드`);
    const pct = (a: number) => `보스전 버튼 진하기 ${Math.round(a * 100)}%`;
    const alphaBtn = button(this, 200, 680, pct(uiAlpha()), () => alphaBtn.setText(pct(nextUiAlpha())), 22);
    button(this, 1150, 680, '출발', () => this.scene.start('arena', { run: this.run }), 32);
    this.refresh();
  }

  private changed() { saveRun(this.run); this.refresh(); }

  private refresh() {
    const r = this.run, c = CHARS[r.char], s = runStats(r), p = playerSpec(r);
    const exp = r.level >= RUN.maxLevel ? '최대' : `${r.exp}/${needExp(r.level)}`;
    this.t.head.setText(`스테이지 ${r.stage + 1}/${STAGES.length} · ${r.diff} · ${c.name} Lv ${r.level} (경험 ${exp})   ${'♥'.repeat(r.lives)}   골드 ${r.gold}`);
    this.t.last.setText(!r.last ? `다음 보스: ${STAGES[r.stage].name}`
      : r.last.win ? `지난 보스전: 승리  +${r.last.gold} 골드  +${r.last.exp} 경험`
      : `지난 보스전: 패배  목숨 -1  +${r.last.gold} 골드`);
    this.t.pts.setText(`능력치 (남은 점수 ${r.free})`);
    for (const k of KEYS) this.stat[k].setText(`${STAT_NAME[k]}  ${Math.floor(s[k])}${k === c.main ? '  (주)' : ''}`);
    this.t.derived.setText(`체력 ${Math.round(p.maxHp)} · 방어 ${p.armor.toFixed(1)} · 마나 ${Math.round(p.maxMana)} (초당 ${p.manaRegen.toFixed(1)})`);
    this.t.skillHead.setText(`스킬 (포인트 ${r.skillPts})`);
    this.t.passive.setText(`지속: ${c.passiveText}`);
    for (const k of SKILLS) {
      const spec = p[k], lv = r.skills[k], next = STAT.rUnlock[lv];
      const lock = k === 'r' && next !== undefined && r.level < next ? `  (${next}레벨부터)` : '';
      this.skill[k].setText(`${k.toUpperCase()} ${c[k].name}  Lv ${lv}${lock}\n${spec ? skillLine(spec) : '아직 안 배움'}`);
    }
    const bag = r.items.map(i => `[${SHOP[i.id].name} ×${i.n}]`);
    while (bag.length < RUN.slots) bag.push('[ ]');
    this.t.bag.setText(`가방 ${bag.join(' ')}`);
    const shop = this.tab === 'shop';
    this.tabBtn.shop.setBackgroundColor(shop ? BTN_ON : BTN_COLOR);
    this.tabBtn.equip.setText(`장비 ${r.equip.length}/${RUN.equipSlots}`).setBackgroundColor(shop ? BTN_COLOR : BTN_ON);
    for (const o of this.shopObjs) o.setVisible(shop);
    this.eqRows.forEach((row, i) => {
      const id = r.equip[i], d = id && EQUIP[id], isNew = !!id && !!r.last?.drops?.includes(id);
      row.name.setVisible(!shop).setText(d ? `${isNew ? '★ ' : ''}${d.name} (${RARITY[d.rarity].name})` : '[ ]').setColor(d ? RARITY[d.rarity].color : '#777777');
      row.text.setVisible(!shop).setText(d ? d.text : '');
      row.sell.setVisible(!shop && !!d).setText(d ? `팔기 ${RARITY[d.rarity].sell}` : '');
    });
  }
}
