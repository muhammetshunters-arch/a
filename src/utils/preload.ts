import type { ArenaItem } from '../types/arena';

const preloadedUrls = new Set<string>();

export function preloadImages(items: readonly (ArenaItem | null | undefined)[]): void {
  if (typeof window === 'undefined') return;
  for (const item of items) {
    const url = item?.image;
    if (!url || preloadedUrls.has(url)) continue;
    preloadedUrls.add(url);
    const img = new window.Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.src = url;
  }
}
