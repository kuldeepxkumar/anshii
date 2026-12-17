import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIsoDate,
  formatWishDate,
  getEntriesForDate,
  getMarkedEntryDates,
  getMonthGridCells,
  getRecentWishes,
  getTodayIsoDate,
  isEntryOwnedBy,
  isSameAuthorName,
  isValidAuthorName,
  parseIsoDate,
  removeDiaryEntryById,
  removeWishById,
  shiftIsoDate,
  sortDiaryEntriesForIndex,
  upsertDiaryEntry,
} from './foreverHelpers.ts';
import type { DiaryEntry, WishItem } from '../types/forever.ts';

describe('foreverHelpers date and calendar math', () => {
  it('formats and parses ISO dates reliably', () => {
    assert.equal(formatIsoDate(2026, 2, 5), '2026-02-05');
    assert.deepEqual(parseIsoDate('2026-02-05'), { year: 2026, month: 2, day: 5 });
    assert.equal(getTodayIsoDate(new Date(2026, 11, 16)), '2026-12-16');
  });

  it('shifts ISO dates across month and leap-year boundaries', () => {
    assert.equal(shiftIsoDate('2024-02-28', 1), '2024-02-29');
    assert.equal(shiftIsoDate('2024-03-01', -1), '2024-02-29');
    assert.equal(shiftIsoDate('2026-01-01', -1), '2025-12-31');
  });

  it('builds month calendar cells with leading weekday blanks', () => {
    // December 2026 starts on Tuesday (weekday index 2) and has 31 days
    const cells = getMonthGridCells(2026, 12);
    assert.equal(cells[0], null);
    assert.equal(cells[1], null);
    assert.equal(cells[2], 1);
    assert.equal(cells[cells.length - 1], 31);
    assert.equal(cells.length, 33);
  });

  it('formats wish dates in en-GB long format', () => {
    assert.equal(formatWishDate('2026-12-16T12:00:00Z'), '16 December 2026');
    assert.equal(formatWishDate(''), '');
  });
});

describe('foreverHelpers authors, wishes, and diary entries', () => {
  it('validates and compares author names case-insensitively', () => {
    assert.equal(isValidAuthorName('Alex'), true);
    assert.equal(isValidAuthorName('   '), false);
    assert.equal(isValidAuthorName('bad%name'), false);
    assert.equal(isValidAuthorName('bad_name'), false);
    assert.equal(isValidAuthorName('bad\\name'), false);
    assert.equal(isSameAuthorName('  Alex ', 'alex'), true);
  });

  it('filters, sorts, upserts, and marks diary entries by date', () => {
    const entries: DiaryEntry[] = [
      {
        id: '2',
        authorName: 'Sam',
        entryDate: '2026-12-16',
        body: 'Sunset walk',
        updatedAt: '2026-12-16T18:00:00Z',
        photos: [],
      },
      {
        id: '1',
        authorName: 'Alex',
        entryDate: '2026-12-16',
        body: 'Cherry blossoms',
        updatedAt: '2026-12-16T17:00:00Z',
        photos: [],
      },
      {
        id: '3',
        authorName: 'Alex',
        entryDate: '2026-12-15',
        body: 'Yesterday',
        updatedAt: '2026-12-15T12:00:00Z',
        photos: [],
      },
    ];

    const dayEntries = getEntriesForDate(entries, '2026-12-16');
    assert.deepEqual(
      dayEntries.map((e) => e.authorName),
      ['Alex', 'Sam']
    );
    assert.equal(isEntryOwnedBy(dayEntries[0], 'alex'), true);
    assert.equal(isEntryOwnedBy(dayEntries[1], 'alex'), false);

    const marked = getMarkedEntryDates(entries);
    assert.equal(marked.has('2026-12-16'), true);
    assert.equal(marked.has('2026-12-15'), true);
    assert.equal(marked.has('2026-12-14'), false);

    const updated = upsertDiaryEntry(entries, {
      ...entries[1],
      body: 'Updated blossoms',
    });
    assert.equal(updated.length, 3);
    assert.equal(updated.find((e) => e.id === '1')?.body, 'Updated blossoms');

    const inserted = upsertDiaryEntry(entries, {
      id: '4',
      authorName: 'Alex',
      entryDate: '2026-12-17',
      body: 'Tomorrow',
      updatedAt: '2026-12-17T10:00:00Z',
      photos: [],
    });
    assert.equal(inserted.length, 4);
  });

  it('slices most recent wishes for tree display', () => {
    const wishes: WishItem[] = [
      { id: 'w1', authorName: 'A', body: '1', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'w2', authorName: 'B', body: '2', createdAt: '2026-01-02T00:00:00Z' },
      { id: 'w3', authorName: 'C', body: '3', createdAt: '2026-01-03T00:00:00Z' },
    ];
    assert.deepEqual(
      getRecentWishes(wishes, 2).map((w) => w.id),
      ['w2', 'w3']
    );

    const remaining = removeWishById(wishes, 'w2');
    assert.deepEqual(
      remaining.map((w) => w.id),
      ['w1', 'w3']
    );
    assert.equal(removeWishById(remaining, 'missing').length, 2);
  });

  it('sorts diary entries for the index newest-first and removes deleted notes', () => {
    const entries: DiaryEntry[] = [
      {
        id: 'e1',
        authorName: 'Sam',
        entryDate: '2026-12-10',
        context: 'Morning walk',
        body: 'Cool air',
        updatedAt: '2026-12-10T09:00:00Z',
        photos: [],
      },
      {
        id: 'e2',
        authorName: 'Alex',
        entryDate: '2026-12-17',
        body: 'Starlight',
        updatedAt: '2026-12-17T20:00:00Z',
        photos: [],
      },
      {
        id: 'e3',
        authorName: 'Anshika',
        entryDate: '2026-12-17',
        body: 'Forever',
        updatedAt: '2026-12-17T21:00:00Z',
        photos: [],
      },
    ];

    const sorted = sortDiaryEntriesForIndex(entries);
    assert.deepEqual(
      sorted.map((e) => e.id),
      ['e2', 'e3', 'e1']
    );

    const afterDelete = removeDiaryEntryById(entries, 'e2');
    assert.deepEqual(
      afterDelete.map((e) => e.id),
      ['e1', 'e3']
    );
  });
});
