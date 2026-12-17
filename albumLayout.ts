import type { AlbumPage, MemoryItem, PageLayoutType } from '../types/universe';

const PAGE_HEADINGS = [
  'Golden Beginnings',
  'Soft Moments',
  'Side by Side',
  'Little Details',
  'Warm Smiles',
  'Sunlit Memories',
  'Quiet Magic',
  'Together Always',
  'Sweet Scrapbook',
  'Captured Hearts',
  'Timeless Frames',
  'Forever Ours',
];

function buildSequentialPages(memories: MemoryItem[]): AlbumPage[] {
  const pages: AlbumPage[] = [];
  let i = 0;
  let hIdx = 0;

  while (i < memories.length) {
    const rem = memories.length - i;
    const m0 = memories[i];
    const m1 = memories[i + 1];
    const m2 = memories[i + 2];
    const m3 = memories[i + 3];
    let take = 1;
    let layout: PageLayoutType = 'hero';

    if (i === 0) {
      take = 1;
      layout = 'hero';
    } else if (
      rem >= 4 &&
      m0.orient === 'portrait' &&
      m1.orient === 'portrait' &&
      m2.orient === 'portrait' &&
      m3.orient === 'portrait' &&
      pages.length % 3 === 2
    ) {
      take = 4;
      layout = 'four';
    } else if (
      rem >= 3 &&
      m0.orient === 'landscape' &&
      m1.orient === 'portrait' &&
      m2.orient === 'portrait'
    ) {
      take = 3;
      layout = 'mixed';
    } else if (
      rem >= 3 &&
      m0.orient === 'portrait' &&
      m1.orient === 'portrait' &&
      m2.orient === 'portrait' &&
      pages.length % 2 === 1
    ) {
      take = 3;
      layout = 'three';
    } else if (rem >= 2 && m0.orient === 'landscape' && m1.orient === 'landscape') {
      take = 2;
      layout = 'two-v';
    } else if (rem >= 2 && m0.orient === 'portrait' && m1.orient === 'portrait') {
      take = 2;
      layout = 'two-h';
    } else if (
      rem >= 2 &&
      ((m0.orient === 'landscape' && m1.orient === 'portrait') ||
        (m0.orient === 'portrait' && m1.orient === 'landscape'))
    ) {
      if (m0.ratio > 1.65) {
        take = 1;
        layout = 'hero';
      } else {
        take = 2;
        layout = 'two-v';
      }
    } else {
      take = 1;
      layout = 'hero';
    }

    pages.push({
      pageNum: pages.length + 1,
      heading: PAGE_HEADINGS[hIdx++ % PAGE_HEADINGS.length],
      layout,
      items: memories.slice(i, i + take),
    });
    i += take;
  }

  return pages;
}

/**
 * Composes balanced 1, 2, 3, or 4-photo scrapbook pages while preserving
 * the split boundary between original and appended PDF memories.
 */
export function buildIntelligentPages(
  memories: MemoryItem[],
  appendedIds: Set<string> = new Set()
): AlbumPage[] {
  if (appendedIds.size > 0) {
    const appendedAt = memories.findIndex((m) => appendedIds.has(m.id));
    if (appendedAt > 0) {
      const originalPages = buildSequentialPages(memories.slice(0, appendedAt));
      const appendedPages = buildSequentialPages(memories.slice(appendedAt));
      return originalPages.concat(
        appendedPages.map((page, index) => ({
          ...page,
          pageNum: originalPages.length + index + 1,
        }))
      );
    }
  }
  return buildSequentialPages(memories);
}
