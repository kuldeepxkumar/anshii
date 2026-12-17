export type ForeverView = 'garden' | 'temple';

export interface WishItem {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface DiaryPhoto {
  path: string;
  url: string;
}

export interface DiaryEntry {
  id: string;
  authorName: string;
  entryDate: string;
  context?: string;
  body: string;
  updatedAt: string;
  photos: DiaryPhoto[];
}

export interface StoredDiaryEntry {
  id: string;
  authorName: string;
  entryDate: string;
  context?: string;
  body: string;
  photoPaths: string[];
  updatedAt: string;
}

export interface ForeverGardenStored {
  wishes: WishItem[];
  entries: StoredDiaryEntry[];
  photos?: Record<string, string>;
}

export interface ForeverGardenData {
  wishes: WishItem[];
  entries: DiaryEntry[];
}

export interface DiaryEntrySaveInput {
  authorName: string;
  entryDate: string;
  context?: string;
  body: string;
  photoPaths: string[];
}
