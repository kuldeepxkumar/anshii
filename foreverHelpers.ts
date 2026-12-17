import type { DiaryEntry, WishItem } from '../types/forever';

export function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${padTwo(month)}-${padTwo(day)}`;
}

export function getTodayIsoDate(date: Date = new Date()): string {
  return formatIsoDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return {
    year: Number.isFinite(y) && y > 0 ? y : 2000,
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m : 1,
    day: Number.isFinite(d) && d >= 1 && d <= 31 ? d : 1,
  };
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const { year, month, day } = parseIsoDate(iso);
  const next = new Date(year, month - 1, day + deltaDays);
  return formatIsoDate(next.getFullYear(), next.getMonth() + 1, next.getDate());
}

export function getMonthGridCells(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<number | null> = Array.from({ length: firstWeekday }, () => null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(d);
  }
  return cells;
}

export function formatLongDiaryDate(iso: string): string {
  const { year, month, day } = parseIsoDate(iso);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatWishDate(isoTimestamp?: string): string {
  if (!isoTimestamp) return '';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function isValidAuthorName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length > 0 && !/[%_\\]/.test(trimmed);
}

export function isSameAuthorName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function isEntryOwnedBy(entry: Pick<DiaryEntry, 'authorName'>, name: string): boolean {
  return name.trim() !== '' && isSameAuthorName(entry.authorName, name);
}

export function getEntriesForDate(entries: DiaryEntry[], entryDate: string): DiaryEntry[] {
  return entries
    .filter((entry) => entry.entryDate === entryDate)
    .sort((a, b) => a.authorName.localeCompare(b.authorName));
}

export function getMarkedEntryDates(entries: ReadonlyArray<Pick<DiaryEntry, 'entryDate'>>): Set<string> {
  return new Set(entries.map((entry) => entry.entryDate));
}

export function upsertDiaryEntry(entries: DiaryEntry[], saved: DiaryEntry): DiaryEntry[] {
  return entries.some((item) => item.id === saved.id)
    ? entries.map((item) => (item.id === saved.id ? saved : item))
    : [...entries, saved];
}

export function getRecentWishes(wishes: WishItem[], maxCount: number): WishItem[] {
  if (maxCount <= 0) return [];
  return wishes.slice(Math.max(0, wishes.length - maxCount));
}

export function removeWishById(wishes: WishItem[], wishId: string): WishItem[] {
  return wishes.filter((wish) => wish.id !== wishId);
}

export function removeDiaryEntryById(entries: DiaryEntry[], entryId: string): DiaryEntry[] {
  return entries.filter((entry) => entry.id !== entryId);
}

export function sortDiaryEntriesForIndex(entries: DiaryEntry[]): DiaryEntry[] {
  return [...entries].sort((a, b) => {
    const dateDiff = b.entryDate.localeCompare(a.entryDate);
    if (dateDiff !== 0) return dateDiff;
    return a.authorName.localeCompare(b.authorName);
  });
}

