import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIntelligentPages } from './albumLayout';
import type { MemoryItem } from '../types/universe';

function mem(id: string, orient: 'portrait' | 'landscape', ratio = orient === 'portrait' ? 0.6 : 1.5): MemoryItem {
  return {
    id,
    title: id,
    caption: '',
    date: '',
    location: '',
    note: '',
    w: orient === 'portrait' ? 600 : 1500,
    h: 1000,
    ratio,
    orient,
    fav: false,
    src: `/assets/library/${id}.jpg`,
  };
}

test('first memory always gets a hero opening page', () => {
  const pages = buildIntelligentPages([mem('m1', 'portrait'), mem('m2', 'portrait'), mem('m3', 'portrait')]);
  assert.equal(pages[0].layout, 'hero');
  assert.equal(pages[0].items.length, 1);
  assert.equal(pages[1].layout, 'two-h');
  assert.equal(pages[1].items.length, 2);
});

test('mixed layout groups 1 landscape + 2 portraits', () => {
  const items = [mem('m1', 'portrait'), mem('m2', 'landscape'), mem('m3', 'portrait'), mem('m4', 'portrait')];
  const pages = buildIntelligentPages(items);
  assert.equal(pages[1].layout, 'mixed');
  assert.equal(pages[1].items.map((x) => x.id).join(','), 'm2,m3,m4');
});

test('appended boundary keeps original pages grouped separately and numbers sequentially', () => {
  const items = [
    mem('orig-1', 'portrait'),
    mem('orig-2', 'portrait'),
    mem('pdf-1', 'portrait'),
    mem('pdf-2', 'portrait'),
  ];
  const pages = buildIntelligentPages(items, new Set(['pdf-1', 'pdf-2']));
  assert.equal(pages.length, 4);
  assert.deepEqual(
    pages.map((p) => p.pageNum),
    [1, 2, 3, 4]
  );
  assert.equal(pages[2].items[0].id, 'pdf-1');
});
