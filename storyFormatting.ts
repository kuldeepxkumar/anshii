import type { StoryEntryDraft } from '../types/universe';

export function paginateLetterContent(text: string, wordsPerPage = 180): string[] {
  const tokens = text.match(/\S+\s*/g) ?? [];
  if (!tokens.length) return [''];
  const pages: string[] = [];
  for (let i = 0; i < tokens.length; i += wordsPerPage) {
    pages.push(tokens.slice(i, i + wordsPerPage).join(''));
  }
  return pages;
}

export function clampPageIndex(page: number, totalPages: number): number {
  return Math.max(0, Math.min(Math.max(0, totalPages - 1), Math.trunc(page) || 0));
}

export interface RichTextSegment {
  type: 'text' | 'bold' | 'italic';
  value: string;
}

export function parseRichSegments(text: string): RichTextSegment[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return { type: 'bold', value: part.slice(2, -2) };
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return { type: 'italic', value: part.slice(1, -1) };
    }
    return { type: 'text', value: part };
  });
}

const SPOTIFY_OR_YT_RE =
  /^https:\/\/(open\.spotify\.com\/track\/|www\.youtube\.com\/watch\?v=|youtu\.be\/)/;

export function validateStoryEntry(draft: StoryEntryDraft): string | null {
  if (!draft.title.trim()) return 'Give this memory a title.';
  if (draft.title.trim().length > 200) return 'Title must be 200 characters or fewer.';
  if (!draft.contributor.trim()) return 'Add your name.';
  if (draft.contributor.trim().length > 100) return 'Name must be 100 characters or fewer.';
  if (draft.artwork_url && !/^https:\/\//.test(draft.artwork_url)) {
    return 'Artwork must use HTTPS.';
  }
  if (draft.kind === 'song') {
    if (!draft.artist.trim()) return 'Add the artist name.';
    if (!draft.listening_url || !SPOTIFY_OR_YT_RE.test(draft.listening_url)) {
      return 'Use a Spotify track or YouTube video link.';
    }
  } else if (draft.listening_url && !SPOTIFY_OR_YT_RE.test(draft.listening_url)) {
    return 'Use a Spotify track or YouTube video link.';
  }
  return null;
}
