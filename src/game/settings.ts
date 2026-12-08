// 보는 사람마다의 설정 (판 저장과 따로). 저장이 막혀 있으면 기본값으로
const KEY = 'boss-raid-ui-alpha';
const STEPS = [1, 0.75, 0.5, 0.25]; // 보스전 조작 버튼(조이스틱·Q·아이템) 불투명도

export function uiAlpha(): number {
  try {
    const v = Number(localStorage.getItem(KEY));
    return STEPS.includes(v) ? v : 1;
  } catch { return 1; }
}

/** 다음 단계로 바꾸고 새 값을 돌려준다 (100% → 75% → 50% → 25% → 100%) */
export function nextUiAlpha(): number {
  const v = STEPS[(STEPS.indexOf(uiAlpha()) + 1) % STEPS.length];
  try { localStorage.setItem(KEY, String(v)); } catch { /* 이번 판만 적용 안 됨 */ }
  return v;
}
