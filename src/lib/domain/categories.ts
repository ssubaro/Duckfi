export const CATEGORY_COLORS = 6;

/** Color para un rubro nuevo: el primero sin usar; si todos se usan, el menos usado (el menor en empate). */
export function nextFreeColor(usedColorIndexes: readonly number[]): number {
  const counts = Array.from({ length: CATEGORY_COLORS }, () => 0);
  for (const i of usedColorIndexes) {
    if (Number.isInteger(i) && i >= 0 && i < CATEGORY_COLORS) counts[i] = (counts[i] ?? 0) + 1;
  }
  let best = 0;
  for (let i = 1; i < CATEGORY_COLORS; i++) {
    if ((counts[i] ?? 0) < (counts[best] ?? 0)) best = i;
  }
  return best;
}
