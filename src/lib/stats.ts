import type { PhotoMeta, CategoryId } from './types';
import { CATEGORY_ORDER } from './categorize';

export interface CatStat { id: CategoryId; count: number; bytes: number; ids: string[] }

export function catStats(photos: PhotoMeta[]): CatStat[] {
  const map = new Map<CategoryId, CatStat>();
  for (const id of CATEGORY_ORDER) map.set(id, { id, count: 0, bytes: 0, ids: [] });
  for (const p of photos) {
    for (const c of p.categories) {
      const s = map.get(c)!;
      s.count++;
      s.bytes += p.size;
      s.ids.push(p.id);
    }
  }
  return CATEGORY_ORDER.map((id) => map.get(id)!);
}

export const libraryBytes = (photos: PhotoMeta[]) => photos.reduce((s, p) => s + p.size, 0);

// reclaimable estimate: everything flagged, minus the keeper of each dup/similar set
export function reclaimBytes(photos: PhotoMeta[]): number {
  return photos.reduce((s, p) => {
    if (!p.categories.length) return s;
    if ((p.dupGroup !== undefined || p.similarGroup !== undefined) && p.bestInGroup) return s;
    return s + p.size;
  }, 0);
}

// photos to display in a category review, with the removable ones flagged for pre-selection
export function categoryPhotos(photos: PhotoMeta[], cat: CategoryId): PhotoMeta[] {
  return photos.filter((p) => p.categories.includes(cat));
}
