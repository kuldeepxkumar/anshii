export type DoorId = 'story' | 'dreams' | 'moments' | 'forever';

export interface DoorInfo {
  id: DoorId;
  name: string;
  symbol: string;
  color: string;
  desc: string;
}

export interface SongTrack {
  title: string;
  src: string;
}

export interface UniverseConfig {
  start: string;
  letter: string;
  quotes: string[];
  songs: SongTrack[];
}

export type PhotoOrientation = 'portrait' | 'landscape' | 'square';

export interface MemoryItem {
  id: string;
  title: string;
  caption: string;
  date: string;
  location: string;
  note: string;
  w: number;
  h: number;
  ratio: number;
  orient: PhotoOrientation;
  fav: boolean;
  src: string;
  /** Set when uploaded by the user and persisted in IndexedDB */
  customMediaId?: string;
}

export type PageLayoutType = 'hero' | 'two-v' | 'two-h' | 'three' | 'four' | 'mixed';

export interface AlbumPage {
  pageNum: number;
  heading: string;
  layout: PageLayoutType;
  items: MemoryItem[];
}

export interface FavSong {
  id: string;
  title: string;
  artist: string;
  note: string;
  spotify?: string;
  youtube?: string;
}

export interface LibraryState {
  memories: MemoryItem[];
  bookmarks: number[];
  songs: FavSong[];
  customAudioSrc: string;
  customAudioName: string;
  customAudioId?: string;
}

export interface CandyType {
  s: string;
  c: string;
  d: string;
}

export interface LevelGoal {
  kind: 'score' | 'collect';
  t?: number;
  v: number;
}

export interface LevelConfig {
  n: number;
  types: number;
  moves: number;
  goal: LevelGoal;
}

export interface MomentsProgress {
  unlocked: number;
  stars: number[];
}

export type StoryKind = 'letter' | 'song';
export type StoryStatus = 'published' | 'draft';

export interface StoryEntry {
  id: string;
  kind: StoryKind;
  title: string;
  contributor: string;
  content: string;
  artist: string;
  artwork_url: string;
  listening_url: string;
  status: StoryStatus;
  created_at: string;
}

export interface StoryEntryDraft {
  id?: string;
  kind: StoryKind;
  title: string;
  contributor: string;
  content: string;
  artist: string;
  artwork_url: string;
  listening_url: string;
  status: StoryStatus;
}
