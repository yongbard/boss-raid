// 솔로 판 로컬 저장 (캠프에서만). 사생활 모드·막힌 저장소에서는 저장 없이 그냥 진행
import type { RunState } from '../core/types';
import { parseSave } from '../core/run';

const KEY = 'boss-raid-run';

export function saveRun(r: RunState): void {
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* 저장 못 해도 게임은 계속 */ }
}

export function loadRun(): RunState | null {
  try { return parseSave(localStorage.getItem(KEY)); } catch { return null; }
}

export function clearRun(): void {
  try { localStorage.removeItem(KEY); } catch { /* 없음 */ }
}
