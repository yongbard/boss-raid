import { expect, test } from 'vitest';
import { addExp, buy, loseStage, newRun, parseSave, settleQuit, spend, spendSkill, winDead, winStage, worldMods } from './run';

test('새 판', () => {
  const r = newRun('archer', 'hard', 1);
  expect([r.lives, r.gold, r.level, r.stage, r.skills.q, r.skillPts, r.state]).toEqual([2, 300, 1, 0, 1, 0, 'camp']);
});

test('스테이지 1 승리(hard): 골드 300, 경험치 250 → 3레벨', () => {
  const r = newRun('archer', 'hard', 1);
  expect(winStage(r)).toEqual({ gold: 300, exp: 250 });
  expect([r.gold, r.level, r.exp, r.free, r.skillPts, r.stage]).toEqual([600, 3, 0, 6, 2, 1]);
});

test('죽음: 목숨 -1, 처치 골드 절반, 같은 스테이지. 두 번째는 판 끝', () => {
  const r = newRun('archer', 'expert', 1);
  expect(loseStage(r)).toEqual({ gold: 200 });
  expect([r.lives, r.stage, r.attempt, r.state]).toEqual([1, 0, 1, 'camp']);
  loseStage(r);
  expect([r.lives, r.state]).toEqual([0, 'over']);
});

test('세 번 이기면 클리어', () => {
  const r = newRun('guard', 'easy', 1);
  winStage(r); winStage(r); winStage(r);
  expect(r.state).toBe('cleared');
});

test('20레벨 위로 안 오름', () => {
  const r = newRun('archer', 'hard', 1);
  addExp(r, 1e9);
  expect([r.level, r.free, r.skillPts]).toEqual([20, 57, 19]);
});

test('분배는 남은 점수 안에서, Q 는 5까지', () => {
  const r = newRun('archer', 'hard', 1); r.free = 1; r.skillPts = 10;
  expect([spend(r, 'str'), spend(r, 'str')]).toEqual([true, false]);
  for (let i = 0; i < 4; i++) expect(spendSkill(r, 'q')).toBe(true);
  expect(spendSkill(r, 'q')).toBe(false);
  expect([r.skills.q, r.skillPts]).toEqual([5, 6]);
});

test('상점: 겹치기 5, 칸 4, 골드 딱 맞으면 삼', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  for (let i = 0; i < 5; i++) expect(buy(r, 'hp')).toBe('ok');
  expect(buy(r, 'hp')).toBe('full');
  buy(r, 'shield'); buy(r, 'rage'); buy(r, 'blink');
  expect(r.items.length).toBe(4);
  r.gold = 79; expect(buy(r, 'shield')).toBe('gold');
  r.gold = 80; expect(buy(r, 'shield')).toBe('ok'); expect(r.gold).toBe(0);
});

test('깃털: 목숨 3이면 max, 같은 스테이지 두 번째는 once', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  expect(buy(r, 'feather')).toBe('ok'); expect(r.lives).toBe(3);
  r.lives = 2; expect(buy(r, 'feather')).toBe('once');
  r.stage = 1; r.lives = 3; expect(buy(r, 'feather')).toBe('max');
});

test('비약은 alloc, 책은 경험치', () => {
  const r = newRun('archer', 'hard', 1); r.gold = 10000;
  buy(r, 'elixirInt'); buy(r, 'book');
  expect([r.alloc.int, r.level, r.exp]).toEqual([2, 2, 0]);
});

test('저장 형식', () => {
  const r = newRun('astro', 'hard', 5); winStage(r);
  expect(parseSave(JSON.stringify(r))).toEqual(r);
  for (const bad of [null, '{망가짐', JSON.stringify({ ...r, v: 0 }), JSON.stringify({ ...r, state: 'over' }), JSON.stringify({ ...r, char: 'nobody' })])
    expect(parseSave(bad)).toBeNull();
});

test('expert 보스 체력 1.4 (스테이지 2·3 은 보스 자체 체력이라 배율 1)', () => {
  const r = newRun('archer', 'expert', 1); r.stage = 2;
  expect(worldMods(r).bossHp).toBeCloseTo(1.4);
  r.stage = 1;
  expect(worldMods(r).bossHp).toBeCloseTo(1.4);
});

test('보스전 도중에 나갔던 판은 읽을 때 패배로 친다', () => {
  const r = newRun('archer', 'hard', 1);
  r.fighting = true;
  const back = parseSave(JSON.stringify(r))!;
  expect(settleQuit(back)).toBe(true);
  expect([back.lives, back.attempt, back.gold, back.fighting, back.state]).toEqual([1, 1, 300 + 150, false, 'camp']);
  expect(settleQuit(back)).toBe(false);          // 이미 정리한 판은 그대로
  back.fighting = true;
  settleQuit(back);
  expect(back.state).toBe('over');
});

test('R 은 5·10·15레벨에', () => {
  const r = newRun('guard', 'hard', 1); r.skillPts = 10;
  r.level = 4; expect(spendSkill(r, 'r')).toBe(false);
  r.level = 5; expect(spendSkill(r, 'r')).toBe(true); expect(spendSkill(r, 'r')).toBe(false);
  r.level = 10; expect(spendSkill(r, 'r')).toBe(true);
  expect(r.skills).toEqual({ q: 1, w: 0, e: 0, r: 2 });
});

test('옛 저장(스킬이 q 만)은 w·e·r 을 0 으로 채워 읽음', () => {
  const r = newRun('astro', 'hard', 5) as unknown as { skills: unknown };
  r.skills = { q: 2 };
  expect(parseSave(JSON.stringify(r))!.skills).toEqual({ q: 2, w: 0, e: 0, r: 0 });
});

test('마나 물약은 가방 칸으로 삼', () => {
  const r = newRun('astro', 'hard', 1);
  expect(buy(r, 'mana')).toBe('ok');
  expect([r.gold, r.items]).toEqual([250, [{ id: 'mana', n: 1 }]]);
});

test('겹치기는 보통 3구간·전문가 2구간부터, 분노는 expert 만', () => {
  const e = worldMods(newRun('archer', 'expert', 1)), h = worldMods(newRun('archer', 'hard', 1));
  expect([e.overlap, e.enrage]).toEqual([2, { at: 240, perSec: 0.01 }]);
  expect([h.overlap, h.enrage]).toEqual([3, undefined]);
});

test('정화 물약은 60골드, 가방 칸으로 삼', () => {
  const r = newRun('astro', 'hard', 1);
  expect(buy(r, 'cleanse')).toBe('ok');
  expect([r.gold, r.items]).toEqual([240, [{ id: 'cleanse', n: 1 }]]);
});

test('멀티 보스 체력: 4명이면 3.1배', () => {
  const r = newRun('archer', 'hard', 1);
  expect(worldMods(r, 4).bossHp / worldMods(r).bossHp).toBeCloseTo(3.1, 6);
});

test('팀이 이겼는데 나는 죽음: 목숨 0 → 1, 다음 스테이지, 경험치, 골드 절반, 드랍 없음', () => {
  const r = newRun('archer', 'hard', 1); r.lives = 1;
  winDead(r);
  expect([r.lives, r.stage, r.attempt, r.level, r.gold, r.equip]).toEqual([1, 1, 0, 3, 450, []]);
  expect(r.last).toEqual({ win: true, gold: 150, exp: 250, drops: [] });
  r.lives = 2; winDead(r);
  expect(r.lives).toBe(1);
  winDead(r);
  expect(r.state).toBe('cleared');
});

test('완벽 공략 횟수만큼 장비를 더 굴리고 2 에서 멈춤 (8b)', async () => {
  const { stageDrops } = await import('./run');
  const r = newRun('archer', 'hard', 7);
  const base = stageDrops(r, 0).length;
  expect(stageDrops(r, 1)).toHaveLength(base + 1);
  expect(stageDrops(r, 3)).toHaveLength(base + 2);
  expect(stageDrops(r, 0)).toEqual(stageDrops(r, 0)); // 같은 판·같은 시도면 같은 드랍
  winStage(r, 3);
  expect(r.last?.perfect).toBe(2);
  const z = newRun('archer', 'hard', 7);
  winStage(z);
  expect(z.last?.perfect).toBeUndefined();
});
