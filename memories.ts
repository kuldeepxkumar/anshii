import rawMemories from './memories.json';
import type { MemoryItem } from '../types/universe';

export const DEFAULT_MEMORIES: MemoryItem[] = rawMemories as MemoryItem[];

export const PDF_ADDED_MEMORIES: MemoryItem[] = DEFAULT_MEMORIES.slice(23);

export const LIB_STORAGE_KEY = 'our-little-library-v1';
export const LIB_ADMIN_CODE = '1603';
