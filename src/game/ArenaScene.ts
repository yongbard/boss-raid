// 보스전 장면: 실제 프레임마다 규칙 조각을 돌리고 그린다. 판(run)을 받아 끝나면 캠프로, 판이 끝나면 제목으로
// 주소 옵션(판 없이 확인용): ?boss=queen·deep (보스 고르기, 기본 버섯왕), ?pattern=N (그 보스 패턴 N 만 반복), ?perf=1 (성능 시험)
import Phaser from 'phaser';
import type { Boss, PlayerInput, RunState, SkillKey, World } from '../core/types';
import { createWorld, enrageMul, step } from '../core/world';
import { BOSSES, type BossId } from '../core/bosses';
import { advanceFrame, STEP } from '../core/clock';
import { loseStage, playerSpec, stageSeed, winStage, worldMods } from '../core/run';
import { Controls, type SkillView } from './input';
import { Drawer } from './draw';
import { Perf } from './perf';
import { button } from './ui';
import { clearRun, saveRun } from './save';
import { STAGES } from '../data/stages';
import { EQUIP } from '../data/equip';

const ME = 0;
const params = new URLSearchParams(location.search);

export class ArenaScene extends Phaser.Scene {
  private w!: World;
  private run?: RunState;
  private acc = 0;
  private controls!: Controls;
  private drawer!: Drawer;
  private perf?: Perf;
  private think!: (w: World, b: Boss) => void;
  private hud!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private rageText!: Phaser.GameObjects.Text;
  private bossFull = 1;
  private ended = false;

  constructor() { super('arena'); }

  create(data: { run?: RunState }) {
    const isPerf = params.get('perf') === '1';
    this.run = data?.run;
    const r = this.run;
    const id: BossId = r ? STAGES[r.stage].boss : (params.get('boss') as BossId) in BOSSES ? params.get('boss') as BossId : 'mushroom';
    const boss = BOSSES[id];
    if (r) { r.fighting = true; saveRun(r); } // 이 채로 창이 닫히면 다음에 열 때 패배
    this.w = r
      ? createWorld(stageSeed(r), 1, boss.create, { specs: [playerSpec(r)], items: [r.items], mods: worldMods(r) })
      : createWorld(Date.now() % 1e9, isPerf ? 4 : 1, boss.create);
    this.bossFull = this.w.bosses.reduce((s, b) => s + b.maxHp, 0);
    this.acc = 0;
    this.ended = false;
    const only = Number(params.get('pattern'));
    this.think = only >= 1 && only <= 8
      ? (w, b) => { if (w.t >= b.nextPatternAt) { b.nextPatternAt = w.t + boss.runPattern(w, b, only) + boss.gap; } }
      : boss.think;
    this.drawer = new Drawer(this, id === 'deep');
    this.controls = new Controls(this);
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(90);
    this.hudText = this.add.text(276, 18, '', { fontSize: '22px', color: '#ffffff' }).setScrollFactor(0).setDepth(91);
    this.add.text(640, 14, boss.name, { fontSize: '22px', color: '#ffffff' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(91);
    this.rageText = this.add.text(640, 66, '', { fontSize: '22px', color: '#ff6b5a' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(91);
    this.perf = isPerf ? new Perf(this, this.w) : undefined;
  }

  update(_time: number, delta: number) {
    const { steps, acc } = advanceFrame(this.acc, delta / 1000);
    this.acc = acc;
    for (let i = 0; i < steps; i++) {
      const inputs: PlayerInput[] = [this.controls.read(ME), ...(this.perf?.inputs() ?? [])];
      for (const e of step(this.w, STEP, inputs, this.think)) {
        if (e.type === 'pattern') console.log(`[boss] 패턴 ${e.pattern}`);
        if (e.type === 'hit' && e.playerId === ME) this.cameras.main.flash(120, 120, 0, 0);
      }
    }
    this.perf?.update();
    const me = this.w.players[ME];
    // 나와 가장 가까운 보스의 가운데를 본다 (투기장이 화면보다 커서 나만 따라가면 보스가 화면 밖)
    const boss = this.w.bosses.reduce<Boss | undefined>((a, b) =>
      !a || Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a, undefined);
    this.cameras.main.centerOn(boss ? (me.x + boss.x) / 2 : me.x, (boss ? (me.y + boss.y) / 2 : me.y) - 20); // 위쪽 막대와 겹침을 조금 줄임. shortcut: 보스·나 거리가 멀면 둘 중 하나가 화면 끝, 확대 비율 + 화면 고정 UI 카메라로
    this.drawer.draw(this.w, ME);
    const left = (until: number, cd: number) => Math.min(1, Math.max(0, (until - this.w.t) / cd));
    const view = (k: SkillKey): SkillView => {
      const s = me.spec[k];
      return s ? { learned: true, cd: left(me.cds[k], s.cd), noMana: me.mana < s.mana } : { learned: false, cd: 0, noMana: false };
    };
    this.controls.draw(me.items, left(me.nextShotAt, me.spec.q.cd), { w: view('w'), e: view('e'), r: view('r') });
    this.drawHud();
    if (this.w.result !== 'playing' && !this.ended) this.showResult();
  }

  private drawHud() {
    const g = this.hud.clear();
    const hp = this.w.bosses.reduce((s, b) => s + Math.max(0, b.hp), 0);
    g.fillStyle(0x000000, 0.6).fillRect(340, 44, 600, 16);
    g.fillStyle(0xd04a3a, 1).fillRect(340, 44, (600 * hp) / this.bossFull, 16);
    const me = this.w.players[ME];
    g.fillStyle(0x000000, 0.6).fillRect(24, 24, 240, 14);
    g.fillStyle(0x4fd07a, 1).fillRect(24, 24, (240 * me.hp) / me.maxHp, 14);
    if (me.spec.maxMana > 0) {
      g.fillStyle(0x000000, 0.6).fillRect(24, 42, 240, 8);
      g.fillStyle(0x3a8fe0, 1).fillRect(24, 42, (240 * me.mana) / me.spec.maxMana, 8);
    }
    if (this.run) this.hudText.setText(`Lv ${this.run.level}  ${'♥'.repeat(this.run.lives)}`);
    const rage = enrageMul(this.w); // expert 분노 시간
    this.rageText.setText(rage > 1 ? `분노 ×${rage.toFixed(2)}` : '');
  }

  private showResult() {
    this.ended = true;
    const win = this.w.result === 'win', r = this.run;
    let title = win ? '승리' : '패배', next = '다시 하기', go = () => this.scene.restart();
    if (r) {
      r.fighting = false;
      r.items = this.w.players[ME].items.map(s => ({ ...s }));
      if (win) winStage(r); else loseStage(r);
      if (r.state === 'camp') {
        saveRun(r); // 결과 화면에서 창이 닫혀도 승패가 남게
        next = '캠프로'; go = () => this.scene.start('camp', { run: r });
      }
      else {
        clearRun();
        title = r.state === 'cleared' ? '클리어!' : '판 끝';
        next = '처음으로'; go = () => this.scene.start('title');
      }
    }
    this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.6).setScrollFactor(0).setDepth(200);
    this.add.text(640, 290, title, { fontSize: '72px', color: win ? '#ffe066' : '#ff6b5a' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(201);
    const got = r?.last?.win ? [...(r.last.drops ?? []).map(id => EQUIP[id].name), ...(r.last.dropGold ? [`+${r.last.dropGold} 골드(겹친 장비)`] : [])] : [];
    if (got.length) this.add.text(640, 362, `얻은 장비: ${got.join(', ')}`, { fontSize: '26px', color: '#ffe066' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(201);
    button(this, 640, 420, next, go, 34);
  }
}
