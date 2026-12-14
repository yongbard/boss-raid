// 한 판(솔로) 상태 바꾸기: 승패, 경험치·레벨, 분배, 상점, 저장 형식 (설계 3·4·5·8.2절)
import type { BuyResult, CharId, Difficulty, ItemId, Mods, PlayerSpec, RunRunes, RunState, ShopId, SkillLevels, StatKey, Stats } from './types';
import { STAT } from '../data/stats';
import { CHARS } from '../data/characters';
import { DIFFICULTY } from '../data/difficulty';
import { ITEM, RUN, SHOP } from '../data/items';
import { STAGES, needExp } from '../data/stages';
import { specOf, statsOf } from './stats';
import { addDrops, equipMods, rollDrops } from './equip';
import { EQUIP, type EquipId } from '../data/equip';
import { GROGGY } from '../data/groggy';
import { RUNE, RUNES, type RuneId } from '../data/runes';
import { canSlot, type RuneKey } from './runes';
import { makeRng } from './rng';

export function newRun(char: CharId, diff: Difficulty, seed: number): RunState {
  return {
    v: 1, seed, char, diff, stage: 0, attempt: 0, lives: RUN.startLives, gold: RUN.startGold, level: 1, exp: 0,
    alloc: { str: 0, int: 0, agi: 0 }, free: 0, skills: { q: 1, w: 0, e: 0, r: 0 }, skillPts: 0, items: [], featherStage: -1, equip: [], state: 'camp',
  };
}

/** 레벨·분배·비약 + 장비 능력치 (캠프 숫자와 보스전이 같은 값을 쓰게) */
export function runStats(r: RunState): Stats {
  const s = statsOf(CHARS[r.char], r.level, r.alloc), m = equipMods(r.equip);
  return { str: s.str + m.str, int: s.int + m.int, agi: s.agi + m.agi };
}

export const playerSpec = (r: RunState): PlayerSpec => specOf(CHARS[r.char], runStats(r), r.skills, equipMods(r.equip), runesOf(r).slots);

const RKEYS: RuneKey[] = ['q', 'w', 'e'];
const RUNE_IDS = Object.keys(RUNES) as RuneId[];
const emptySlots = () => ({ q: [null, null, null], w: [null, null, null], e: [null, null, null] }) as RunRunes['slots'];

/** 판의 룬 (없으면 빈 것을 붙임: 9b 전 판·저장) */
export const runesOf = (r: RunState): RunRunes => (r.runes ??= { bag: [], slots: emptySlots(), picked: 0 });

/** 이 캐릭터의 Q·W·E 중 하나라도 낄 수 있는 룬 */
const usable = (r: RunState) => RUNE_IDS.filter(id => RKEYS.some(k => canSlot(id, CHARS[r.char][k], k)));

/** 무게(일반 3·희귀 1)로 n 개. distinct 면 서로 다르게 */
function rollRunes(r: RunState, seed: number, n: number, distinct: boolean): RuneId[] {
  const rng = makeRng(seed), pool = usable(r), out: RuneId[] = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, id) => s + RUNE.weight[RUNES[id].rarity], 0);
    let x = rng() * total, i = 0;
    while ((x -= RUNE.weight[RUNES[pool[i]].rarity]) >= 0 && i < pool.length - 1) i++;
    out.push(pool[i]);
    if (distinct) pool.splice(i, 1);
  }
  return out;
}

/** 3택1 고를 차례면 카드 3장 (판 시작, 1·2보스 뒤 캠프), 아니면 null. 같은 판·스테이지면 같은 카드 */
export function offerOf(r: RunState): RuneId[] | null {
  const R = runesOf(r);
  if (r.state !== 'camp' || R.picked >= RUNE.picks || R.picked >= r.stage + 1) return null;
  return rollRunes(r, r.seed * 7 + r.stage, 3, true);
}

export function takeOffer(r: RunState, i: number): boolean {
  const o = offerOf(r);
  if (!o?.[i]) return false;
  const R = runesOf(r);
  R.bag.push(o[i]);
  R.picked++;
  return true;
}

/** 가방 bagIndex 의 룬을 k 스킬 slot 칸에. 찬 칸이면 원래 룬은 가방으로. 못 끼거나 같은 스킬에 이미 있으면 false */
export function slotRune(r: RunState, bagIndex: number, k: RuneKey, slot: number): boolean {
  const R = runesOf(r), id = R.bag[bagIndex], row = R.slots[k];
  if (!id || slot < 0 || slot >= row.length || !canSlot(id, CHARS[r.char][k], k) || row.some((x, j) => x === id && j !== slot)) return false;
  R.bag.splice(bagIndex, 1);
  if (row[slot]) R.bag.push(row[slot]!);
  row[slot] = id;
  return true;
}

export function unslotRune(r: RunState, k: RuneKey, slot: number): boolean {
  const R = runesOf(r), id = R.slots[k][slot];
  if (!id) return false;
  R.slots[k][slot] = null;
  R.bag.push(id);
  return true;
}

/** fighters = 같이 싸우는 인원 (멀티 보스 체력) */
export function worldMods(r: RunState, fighters = 1): Mods {
  const d = DIFFICULTY[r.diff];
  return { bossHp: d.bossHp * STAGES[r.stage].hpMul * (1 + RUN.multiHp * (fighters - 1)), bossDmg: d.bossDmg, warn: d.warn, finale: d.finale, overlap: d.overlap, enrage: d.enrage };
}

export const stageSeed = (r: RunState) => r.seed + r.stage * 100 + r.attempt;
const stageGold = (r: RunState) => Math.round(STAGES[r.stage].gold * DIFFICULTY[r.diff].gold);

/** 오른 레벨 수. 최대 레벨이면 남는 경험치는 버린다 */
export function addExp(r: RunState, n: number): number {
  const from = r.level;
  r.exp += n;
  while (r.level < RUN.maxLevel && r.exp >= needExp(r.level)) {
    r.exp -= needExp(r.level);
    r.level++;
    r.free += RUN.freePerLevel;
    r.skillPts += RUN.skillPerLevel;
  }
  if (r.level >= RUN.maxLevel) r.exp = 0;
  return r.level - from;
}

export function spend(r: RunState, k: StatKey): boolean {
  if (r.free <= 0) return false;
  r.free--; r.alloc[k]++;
  return true;
}

/** Q·W·E 는 5까지, R 은 캐릭터 레벨이 rUnlock 에 닿은 만큼 */
export function spendSkill(r: RunState, k: keyof SkillLevels): boolean {
  const max = k === 'r' ? STAT.rUnlock.filter(l => r.level >= l).length : RUN.maxSkill;
  if (r.skillPts <= 0 || r.skills[k] >= max) return false;
  r.skillPts--; r.skills[k]++;
  return true;
}

/** 이긴 스테이지의 드랍: 드랍표 한 번 + 완벽 공략(최대 GROGGY.perfectMax)마다 한 개 더. 같은 판·같은 시도면 같은 드랍 */
export function stageDrops(r: RunState, perfect: number): EquipId[] {
  const boss = STAGES[r.stage].boss, seed = stageSeed(r) * 31 + 7;
  const extra = Array.from({ length: Math.min(perfect, GROGGY.perfectMax) }, (_, k) => rollDrops(boss, r.diff, seed + 1000 * (k + 1))[0]);
  return [...rollDrops(boss, r.diff, seed), ...extra];
}

/** perfect = 이 보스전에서 맞지 않고 깬 공략 수 */
export function winStage(r: RunState, perfect = 0): { gold: number; exp: number } {
  const gold = stageGold(r), exp = STAGES[r.stage].exp;
  r.gold += gold;
  addExp(r, exp);
  const before = r.equip.length;
  const dropGold = addDrops(r, stageDrops(r, perfect));
  const drops = r.equip.slice(before); // 실제로 들어간 것만 (겹친 것은 dropGold)
  const runes = rollRunes(r, stageSeed(r) * 31 + 11, RUNE.drops, false);
  runesOf(r).bag.push(...runes);
  r.stage++; r.attempt = 0;
  if (r.stage >= STAGES.length) r.state = 'cleared';
  r.last = { win: true, gold, exp, drops, dropGold, runes, ...(perfect > 0 ? { perfect: Math.min(perfect, GROGGY.perfectMax) } : {}) };
  return { gold, exp };
}

/** 보스전에서 죽음: 목숨 1개를 잃고 처치 골드의 절반 */
function die(r: RunState): number {
  const gold = Math.round(stageGold(r) * RUN.deathGold);
  r.gold += gold;
  r.lives--;
  return gold;
}

/** 전멸: 죽음 + 같은 스테이지 다시. 0개면 판 끝 (멀티에서는 그 사람만 구경) */
export function loseStage(r: RunState): { gold: number } {
  const gold = die(r);
  r.attempt++;
  if (r.lives <= 0) r.state = 'over';
  r.last = { win: false, gold, exp: 0 };
  return { gold };
}

/** 멀티: 팀이 이겼는데 나는 죽음. 경험치는 받고(레벨을 같이) 처치 골드·드랍은 없음, 목숨 0개면 1개로 다음 스테이지 (설계 4절) */
export function winDead(r: RunState): void {
  const gold = die(r), exp = STAGES[r.stage].exp;
  addExp(r, exp);
  r.lives = Math.max(1, r.lives);
  r.stage++; r.attempt = 0;
  if (r.stage >= STAGES.length) r.state = 'cleared';
  r.last = { win: true, gold, exp, drops: [] };
}

const ELIXIR: Partial<Record<ShopId, StatKey>> = { elixirStr: 'str', elixirInt: 'int', elixirAgi: 'agi' };
const isSlotItem = (id: ShopId): id is ItemId => id === 'hp' || id === 'mana' || id === 'cleanse' || id === 'shield' || id === 'rage' || id === 'blink';

export function buy(r: RunState, id: ShopId): BuyResult {
  const price = SHOP[id].price;
  if (id === 'feather') {
    if (r.lives >= RUN.maxLives) return 'max';
    if (r.featherStage === r.stage) return 'once';
  }
  const slot = r.items.find(s => s.id === id);
  if (isSlotItem(id) && (slot ? slot.n >= RUN.stackMax : r.items.length >= RUN.slots)) return 'full';
  if (r.gold < price) return 'gold';
  r.gold -= price;
  const stat = ELIXIR[id];
  if (id === 'feather') { r.lives++; r.featherStage = r.stage; }
  else if (id === 'book') addExp(r, ITEM.bookExp);
  else if (stat) r.alloc[stat] += ITEM.elixir;
  else if (slot) slot.n++;
  else if (isSlotItem(id)) r.items.push({ id, n: 1 });
  return 'ok';
}

/** 보스전 도중 창을 닫았던 판을 패배로 정리한다 (사용자 결정). 정리했으면 true */
export function settleQuit(r: RunState): boolean {
  if (!r.fighting) return false;
  r.fighting = false;
  loseStage(r);
  return true;
}

/** 로컬 저장 글 → 판. 망가졌거나 옛 형식이거나 끝난 판이면 null (믿지 않는 입력) */
export function parseSave(text: string | null): RunState | null {
  if (!text) return null;
  let r: RunState;
  try { r = JSON.parse(text); } catch { return null; }
  const lv = (n: unknown) => (typeof n === 'number' ? n : 0);
  if (r?.skills) r.skills = { q: r.skills.q, w: lv(r.skills.w), e: lv(r.skills.e), r: lv(r.skills.r) }; // 2a 저장은 q 만
  const ok = !!r && r.v === 1 && r.state === 'camp' && r.char in CHARS && r.diff in DIFFICULTY
    && Number.isInteger(r.stage) && r.stage >= 0 && r.stage < STAGES.length
    && r.lives >= 1 && Array.isArray(r.items) && r.skills?.q >= 1 && r.skills.q <= RUN.maxSkill;
  if (!ok) return null;
  const eq: unknown[] = Array.isArray(r.equip) ? r.equip : []; // 2c 까지 저장은 equip 없음
  r.equip = [...new Set(eq.filter((i): i is EquipId => typeof i === 'string' && Object.prototype.hasOwnProperty.call(EQUIP, i)))].slice(0, RUN.equipSlots);
  r.runes = cleanRunes(r, r.runes);
  return r;
}

/** 저장의 룬 검사: 모르는 것은 지움, 칸은 3, 못 끼거나 같은 스킬에 겹친 룬은 가방으로 */
function cleanRunes(r: RunState, raw: unknown): RunRunes {
  const o = (raw ?? {}) as { bag?: unknown; slots?: Record<string, unknown>; picked?: unknown };
  const isRune = (x: unknown): x is RuneId => typeof x === 'string' && Object.prototype.hasOwnProperty.call(RUNES, x);
  const bag = (Array.isArray(o.bag) ? o.bag : []).filter(isRune);
  const slots = emptySlots();
  for (const k of RKEYS) {
    const row = o.slots?.[k];
    (Array.isArray(row) ? row : []).slice(0, RUNE.slots).forEach((id, i) => {
      if (!isRune(id)) return;
      if (canSlot(id, CHARS[r.char][k], k) && !slots[k].includes(id)) slots[k][i] = id;
      else bag.push(id);
    });
  }
  const picked = Number.isInteger(o.picked) && (o.picked as number) >= 0 && (o.picked as number) <= RUNE.picks ? o.picked as number : 0;
  return { bag, slots, picked };
}
