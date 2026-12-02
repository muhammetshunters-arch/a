import type { ArenaItem } from '../types/arena';

export function shuffleItems<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickDeck(pool: readonly ArenaItem[], size: number): ArenaItem[] {
  const shuffled = shuffleItems(pool);
  return shuffled.slice(0, Math.min(size, shuffled.length));
}

export function buildPairs(items: readonly ArenaItem[]): Array<[ArenaItem, ArenaItem]> {
  const pairs: Array<[ArenaItem, ArenaItem]> = [];
  for (let i = 0; i + 1 < items.length; i += 2) {
    pairs.push([items[i], items[i + 1]]);
  }
  return pairs;
}

export function buildOpeningRound(items: readonly ArenaItem[]): {
  pairs: Array<[ArenaItem, ArenaItem]>;
  byes: ArenaItem[];
  isPreliminary: boolean;
} {
  const n = items.length;
  if (n <= 1) {
    return { pairs: [], byes: [...items], isPreliminary: false };
  }
  const pow2 = Math.pow(2, Math.floor(Math.log2(n)));
  if (pow2 === n) {
    return { pairs: buildPairs(items), byes: [], isPreliminary: false };
  }
  const matchCount = n - pow2;
  const activeCount = matchCount * 2;
  return {
    pairs: buildPairs(items.slice(0, activeCount)),
    byes: items.slice(activeCount),
    isPreliminary: true,
  };
}

export function getRoundLabel(matchCount: number, isPreliminary = false): string {
  if (isPreliminary) return 'Ön Eleme';
  if (matchCount === 1) return 'Final';
  if (matchCount === 2) return 'Yarı Final';
  if (matchCount === 4) return 'Çeyrek Final';
  return `Son ${matchCount * 2}`;
}
