import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPageIndex,
  paginateLetterContent,
  parseRichSegments,
  validateStoryEntry,
} from './storyFormatting';

test('paginateLetterContent splits long letters into bounded word pages', () => {
  const words = Array.from({ length: 370 }, (_, i) => `word${i}`).join(' ');
  const pages = paginateLetterContent(words, 180);
  assert.equal(pages.length, 3);
});

test('clampPageIndex constrains page within bounds', () => {
  assert.equal(clampPageIndex(-4, 5), 0);
  assert.equal(clampPageIndex(10, 5), 4);
  assert.equal(clampPageIndex(2, 0), 0);
});

test('parseRichSegments parses bold and italic markdown spans', () => {
  const segs = parseRichSegments('Hello **my love** and *always*');
  assert.deepEqual(segs, [
    { type: 'text', value: 'Hello ' },
    { type: 'bold', value: 'my love' },
    { type: 'text', value: ' and ' },
    { type: 'italic', value: 'always' },
    { type: 'text', value: '' },
  ]);
});

test('validateStoryEntry enforces required fields and Spotify/YouTube URLs', () => {
  assert.equal(
    validateStoryEntry({
      kind: 'song',
      title: 'Our Song',
      contributor: 'Me',
      content: 'Memory',
      artist: 'Artist',
      artwork_url: '',
      listening_url: 'https://example.com/bad',
      status: 'published',
    }),
    'Use a Spotify track or YouTube video link.'
  );
  assert.equal(
    validateStoryEntry({
      kind: 'song',
      title: 'Our Song',
      contributor: 'Me',
      content: 'Memory',
      artist: 'Artist',
      artwork_url: 'https://i.ytimg.com/vi/abc/hqdefault.jpg',
      listening_url: 'https://open.spotify.com/track/0tgVpDi06FyKpA1z0VMD4v',
      status: 'published',
    }),
    null
  );
});
