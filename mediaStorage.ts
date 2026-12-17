import { DEFAULT_MEMORIES, LIB_ADMIN_CODE, LIB_STORAGE_KEY, PDF_ADDED_MEMORIES } from '../data/memories';
import { DEFAULT_FAV_SONGS, DEFAULT_STORY_SONGS } from '../data/songs';
import { FOREVER_NAME_KEY, FOREVER_STORAGE_KEY } from '../data/forever';
import { isSameAuthorName, removeWishById } from './foreverHelpers';
import type {
  DiaryEntry,
  DiaryEntrySaveInput,
  DiaryPhoto,
  ForeverGardenData,
  ForeverGardenStored,
  StoredDiaryEntry,
  WishItem,
} from '../types/forever';
import type {
  LibraryState,
  MemoryItem,
  MomentsProgress,
  StoryEntry,
  StoryEntryDraft,
  StoryKind,
} from '../types/universe';

const DB_NAME = 'our-little-universe-media';
const STORE_NAME = 'blobs';
const MOMENTS_STORAGE_KEY = 'moments-progress';
const STORY_STORAGE_KEY = 'our-story-entries-v1';
const FOREVER_MEDIA_PREFIX = 'forever-photo-';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function putMediaDataUrl(id: string, dataUrl: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback silently if storage is blocked in private mode
  }
}

export async function getMediaDataUrl(id: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    const val = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return val;
  } catch {
    return null;
  }
}

export async function deleteMediaDataUrl(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export function loadLibraryStateSync(): LibraryState {
  try {
    const raw = localStorage.getItem(LIB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LibraryState>;
      if (parsed && Array.isArray(parsed.memories) && parsed.memories.length > 0) {
        const defaultById = new Map(DEFAULT_MEMORIES.map((m) => [m.id, m]));
        const merged = parsed.memories.map((m) => {
          const def = defaultById.get(m.id);
          if (def && (!m.src || m.src.startsWith('data:'))) {
            return { ...def, ...m, src: def.src };
          }
          return m;
        });
        const missingAdded = PDF_ADDED_MEMORIES.filter(
          (m) => !merged.some((saved) => saved.id === m.id)
        );
        return {
          memories: merged.concat(missingAdded.map((m) => ({ ...m }))),
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
          songs: Array.isArray(parsed.songs) ? parsed.songs : DEFAULT_FAV_SONGS.slice(),
          customAudioSrc: parsed.customAudioSrc || '',
          customAudioName: parsed.customAudioName || '',
          customAudioId: parsed.customAudioId,
        };
      }
    }
  } catch {
    // Corrupted localStorage falls back to defaults
  }
  return {
    memories: DEFAULT_MEMORIES.map((m) => ({ ...m })),
    bookmarks: [],
    songs: DEFAULT_FAV_SONGS.slice(),
    customAudioSrc: '',
    customAudioName: '',
  };
}

export function saveLibraryStateSync(state: LibraryState): void {
  try {
    // Strip large inline data URIs for items backed by IndexedDB so localStorage never overflows 5MB
    const serializable: LibraryState = {
      ...state,
      memories: state.memories.map((m: MemoryItem) =>
        m.customMediaId ? { ...m, src: '' } : m
      ),
      customAudioSrc: state.customAudioId ? '' : state.customAudioSrc,
    };
    localStorage.setItem(LIB_STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota issues in restricted contexts
  }
}

export async function hydrateLibraryMedia(state: LibraryState): Promise<LibraryState> {
  const memories = await Promise.all(
    state.memories.map(async (m) => {
      if (m.customMediaId && !m.src) {
        const url = await getMediaDataUrl(m.customMediaId);
        return url ? { ...m, src: url } : m;
      }
      return m;
    })
  );
  let customAudioSrc = state.customAudioSrc;
  if (state.customAudioId && !customAudioSrc) {
    customAudioSrc = (await getMediaDataUrl(state.customAudioId)) || '';
  }
  return { ...state, memories, customAudioSrc };
}

export function loadMomentsProgress(): MomentsProgress {
  try {
    const raw = localStorage.getItem(MOMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MomentsProgress;
      if (parsed && Array.isArray(parsed.stars)) {
        return {
          unlocked: typeof parsed.unlocked === 'number' ? parsed.unlocked : 1,
          stars: parsed.stars,
        };
      }
    }
  } catch {
    // Ignore
  }
  return { unlocked: 1, stars: [] };
}

export function saveMomentsProgress(progress: MomentsProgress): void {
  try {
    localStorage.setItem(MOMENTS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore
  }
}

/* ---- Our Story local-first collection storage ---- */

export function checkStoryPassword(password: string): boolean {
  return password.trim() === LIB_ADMIN_CODE;
}

function readAllStoryEntries(): StoryEntry[] {
  try {
    const raw = localStorage.getItem(STORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as StoryEntry[];
    }
  } catch {
    // Fallback
  }
  return DEFAULT_STORY_SONGS.slice();
}

function writeAllStoryEntries(entries: StoryEntry[]): void {
  try {
    localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore
  }
}

export function listStoryEntries(params: {
  kind: StoryKind;
  search?: string;
  date?: string;
  offset?: number;
}): { entries: StoryEntry[]; total: number } {
  const all = readAllStoryEntries().filter((e) => e.kind === params.kind);
  const q = (params.search || '').trim().toLowerCase();
  const dateFilter = (params.date || '').trim();

  const filtered = all
    .filter((entry) => {
      if (q) {
        const hay = `${entry.title} ${entry.contributor} ${entry.artist} ${entry.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dateFilter) {
        if (!entry.created_at.startsWith(dateFilter)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const offset = Math.max(0, params.offset || 0);
  return {
    entries: filtered.slice(offset, offset + 100),
    total: filtered.length,
  };
}

export function saveStoryEntry(draft: StoryEntryDraft): StoryEntry {
  const all = readAllStoryEntries();
  if (draft.id) {
    const idx = all.findIndex((e) => e.id === draft.id);
    if (idx >= 0) {
      const updated: StoryEntry = {
        ...all[idx],
        ...draft,
        id: all[idx].id,
      };
      all[idx] = updated;
      writeAllStoryEntries(all);
      return updated;
    }
  }

  const created: StoryEntry = {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `story-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    kind: draft.kind,
    title: draft.title.trim(),
    contributor: draft.contributor.trim(),
    content: draft.content,
    artist: draft.artist.trim(),
    artwork_url: draft.artwork_url.trim(),
    listening_url: draft.listening_url.trim(),
    status: draft.status,
    created_at: new Date().toISOString(),
  };
  all.unshift(created);
  writeAllStoryEntries(all);
  return created;
}

export function deleteStoryEntry(id: string): void {
  const next = readAllStoryEntries().filter((e) => e.id !== id);
  writeAllStoryEntries(next);
}

/* ---- Our Forever Garden storage (metadata in localStorage, photos in IndexedDB) ---- */

const foreverPhotoMemoryCache = new Map<string, string>();

function generateForeverId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `forever-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

function readForeverStored(): ForeverGardenStored {
  try {
    const raw = localStorage.getItem(FOREVER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ForeverGardenStored>;
      return {
        wishes: Array.isArray(parsed.wishes) ? parsed.wishes : [],
        entries: Array.isArray(parsed.entries) ? parsed.entries : [],
        photos: parsed.photos && typeof parsed.photos === 'object' ? parsed.photos : {},
      };
    }
  } catch {
    // Fallback to empty garden state
  }
  return { wishes: [], entries: [], photos: {} };
}

function writeForeverStored(state: ForeverGardenStored): void {
  try {
    const compact: ForeverGardenStored = {
      wishes: state.wishes,
      entries: state.entries,
    };
    localStorage.setItem(FOREVER_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore quota failures in restricted browsing contexts
  }
}

async function resolveForeverPhotos(
  photoPaths: string[],
  legacyPhotos?: Record<string, string>
): Promise<DiaryPhoto[]> {
  const resolved = await Promise.all(
    photoPaths.map(async (path): Promise<DiaryPhoto | null> => {
      const cached = foreverPhotoMemoryCache.get(path);
      if (cached) return { path, url: cached };

      const fromIdb = await getMediaDataUrl(`${FOREVER_MEDIA_PREFIX}${path}`);
      if (fromIdb) {
        foreverPhotoMemoryCache.set(path, fromIdb);
        return { path, url: fromIdb };
      }

      const legacy = legacyPhotos?.[path];
      if (legacy) {
        foreverPhotoMemoryCache.set(path, legacy);
        return { path, url: legacy };
      }
      return null;
    })
  );
  return resolved.filter((item): item is DiaryPhoto => item !== null);
}

export function loadForeverName(): string {
  try {
    return localStorage.getItem(FOREVER_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveForeverName(name: string): void {
  try {
    localStorage.setItem(FOREVER_NAME_KEY, name);
  } catch {
    // Ignore
  }
}

export async function loadForeverGarden(): Promise<ForeverGardenData> {
  const stored = readForeverStored();

  // Migrate any legacy inline photos stored in localStorage into IndexedDB
  if (stored.photos && Object.keys(stored.photos).length > 0) {
    await Promise.all(
      Object.entries(stored.photos).map(async ([photoId, dataUrl]) => {
        foreverPhotoMemoryCache.set(photoId, dataUrl);
        await putMediaDataUrl(`${FOREVER_MEDIA_PREFIX}${photoId}`, dataUrl);
      })
    );
    writeForeverStored({ wishes: stored.wishes, entries: stored.entries });
  }

  const entries: DiaryEntry[] = await Promise.all(
    stored.entries.map(async (entry) => ({
      id: entry.id,
      authorName: entry.authorName,
      entryDate: entry.entryDate,
      ...(entry.context ? { context: entry.context } : {}),
      body: entry.body,
      updatedAt: entry.updatedAt,
      photos: await resolveForeverPhotos(entry.photoPaths || [], stored.photos),
    }))
  );

  return {
    wishes: stored.wishes,
    entries,
  };
}

export async function addForeverWish(authorName: string, body: string): Promise<WishItem> {
  const stored = readForeverStored();
  const wish: WishItem = {
    id: generateForeverId(),
    authorName,
    body,
    createdAt: new Date().toISOString(),
  };
  writeForeverStored({
    wishes: [...stored.wishes, wish],
    entries: stored.entries,
  });
  return wish;
}

export async function completeForeverWish(wishId: string): Promise<WishItem[]> {
  const stored = readForeverStored();
  const nextWishes = removeWishById(stored.wishes, wishId);
  writeForeverStored({
    wishes: nextWishes,
    entries: stored.entries,
  });
  return nextWishes;
}

export async function saveForeverEntry(input: DiaryEntrySaveInput): Promise<DiaryEntry> {
  const stored = readForeverStored();
  const existing = stored.entries.find(
    (entry) =>
      entry.entryDate === input.entryDate &&
      isSameAuthorName(entry.authorName, input.authorName)
  );
  const trimmedContext = (input.context ?? '').trim();

  const nextStoredEntry: StoredDiaryEntry = {
    id: existing?.id ?? generateForeverId(),
    authorName: existing?.authorName ?? input.authorName,
    entryDate: input.entryDate,
    ...(trimmedContext ? { context: trimmedContext } : {}),
    body: input.body,
    photoPaths: input.photoPaths.slice(0, 2),
    updatedAt: new Date().toISOString(),
  };

  const nextEntries = existing
    ? stored.entries.map((entry) => (entry.id === nextStoredEntry.id ? nextStoredEntry : entry))
    : [...stored.entries, nextStoredEntry];

  writeForeverStored({
    wishes: stored.wishes,
    entries: nextEntries,
  });

  return {
    id: nextStoredEntry.id,
    authorName: nextStoredEntry.authorName,
    entryDate: nextStoredEntry.entryDate,
    ...(nextStoredEntry.context ? { context: nextStoredEntry.context } : {}),
    body: nextStoredEntry.body,
    updatedAt: nextStoredEntry.updatedAt,
    photos: await resolveForeverPhotos(nextStoredEntry.photoPaths, stored.photos),
  };
}

export async function deleteForeverEntry(entryId: string): Promise<void> {
  const stored = readForeverStored();
  const target = stored.entries.find((entry) => entry.id === entryId);
  const nextEntries = stored.entries.filter((entry) => entry.id !== entryId);
  writeForeverStored({
    wishes: stored.wishes,
    entries: nextEntries,
  });

  if (target?.photoPaths?.length) {
    const stillUsed = new Set(nextEntries.flatMap((entry) => entry.photoPaths || []));
    await Promise.all(
      target.photoPaths
        .filter((path) => !stillUsed.has(path))
        .map(async (path) => {
          foreverPhotoMemoryCache.delete(path);
          await deleteMediaDataUrl(`${FOREVER_MEDIA_PREFIX}${path}`);
        })
    );
  }
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Photo failed'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadForeverPhoto(blob: Blob): Promise<DiaryPhoto> {
  const dataUrl = await readBlobAsDataUrl(blob);
  const path = generateForeverId();
  foreverPhotoMemoryCache.set(path, dataUrl);
  await putMediaDataUrl(`${FOREVER_MEDIA_PREFIX}${path}`, dataUrl);
  return { path, url: dataUrl };
}

