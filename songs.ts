import type { FavSong, StoryEntry } from '../types/universe';

export const DEFAULT_FAV_SONGS: FavSong[] = [
  {
    id: 'song-1',
    title: 'Perfect',
    artist: 'Ed Sheeran',
    note: 'For slow dances in soft light.',
    spotify: 'https://open.spotify.com/search/Perfect%20Ed%20Sheeran',
    youtube: 'https://www.youtube.com/results?search_query=Perfect+Ed+Sheeran',
  },
  {
    id: 'song-2',
    title: 'Raabta',
    artist: 'Arijit Singh',
    note: 'A melody that feels like us.',
    spotify: 'https://open.spotify.com/search/Raabta%20Arijit%20Singh',
    youtube: 'https://www.youtube.com/results?search_query=Raabta+Arijit+Singh',
  },
  {
    id: 'song-3',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez',
    note: 'Warm, timeless, and full of heart.',
    spotify: 'https://open.spotify.com/search/Until%20I%20Found%20You%20Stephen%20Sanchez',
    youtube: 'https://www.youtube.com/results?search_query=Until+I+Found+You+Stephen+Sanchez',
  },
];

export const DEFAULT_STORY_SONGS: StoryEntry[] = [
  {
    id: 'starter-song-1',
    kind: 'song',
    title: 'Perfect',
    contributor: 'Us',
    content: 'For slow dances in soft light, whenever the room feels quiet and just ours.',
    artist: 'Ed Sheeran',
    artwork_url: '',
    listening_url: 'https://open.spotify.com/track/0tgVpDi06FyKpA1z0VMD4v',
    status: 'published',
    created_at: '2026-03-16T20:00:00.000Z',
  },
  {
    id: 'starter-song-2',
    kind: 'song',
    title: 'Until I Found You',
    contributor: 'Us',
    content: 'Warm, timeless, and full of heart — the song that always brings a smile back.',
    artist: 'Stephen Sanchez',
    artwork_url: '',
    listening_url: 'https://open.spotify.com/track/0T5iIrXA4p5GsubkhuBIKV',
    status: 'published',
    created_at: '2026-03-17T20:00:00.000Z',
  },
];
