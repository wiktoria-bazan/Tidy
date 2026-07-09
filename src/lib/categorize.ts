import type { PhotoMeta, CategoryId } from './types';
import { hamming } from './ml/analysis';

const DUP_BITS = 6; // <= near-exact duplicate
const SIM_BITS = 14; // <= visually similar (bursts)
const SIM_WINDOW = 1000 * 60 * 3; // 3 min for "burst"
const BLUR_THRESHOLD = 90; // Laplacian variance below this = blurry

// Simple union-find for clustering.
class UF {
  p: number[];
  constructor(n: number) {
    this.p = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.p[x] !== x) {
      this.p[x] = this.p[this.p[x]];
      x = this.p[x];
    }
    return x;
  }
  union(a: number, b: number) {
    this.p[this.find(a)] = this.find(b);
  }
}

/**
 * Assign duplicate/similar clusters and categories across the whole library.
 * Pure: returns new PhotoMeta objects. O(n^2) hash comparisons — fine for
 * libraries up to a few thousand; bucket by hash prefix later if needed.
 */
export function categorize(input: PhotoMeta[]): PhotoMeta[] {
  const photos = input.map((p) => ({
    ...p,
    dupGroup: undefined as number | undefined,
    similarGroup: undefined as number | undefined,
    bestInGroup: false,
    categories: [] as CategoryId[],
  }));
  const n = photos.length;
  const dup = new UF(n);
  const sim = new UF(n);

  for (let i = 0; i < n; i++) {
    const a = photos[i];
    if (!a.phash) continue;
    for (let j = i + 1; j < n; j++) {
      const b = photos[j];
      if (!b.phash) continue;
      const dist = hamming(a.phash, b.phash);
      if (dist <= DUP_BITS) {
        dup.union(i, j);
        sim.union(i, j);
      } else if (dist <= SIM_BITS && Math.abs(a.createdAt - b.createdAt) <= SIM_WINDOW) {
        sim.union(i, j);
      }
    }
  }

  const dupMembers = new Map<number, number[]>();
  const simMembers = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const dr = dup.find(i);
    const sr = sim.find(i);
    (dupMembers.get(dr) ?? dupMembers.set(dr, []).get(dr)!).push(i);
    (simMembers.get(sr) ?? simMembers.set(sr, []).get(sr)!).push(i);
  }

  // "best" of a cluster = sharpest, then largest file.
  const best = (idxs: number[]) =>
    idxs.reduce((bi, ci) => {
      const bp = photos[bi];
      const cp = photos[ci];
      if (cp.blurScore !== bp.blurScore) return cp.blurScore > bp.blurScore ? ci : bi;
      return cp.size > bp.size ? ci : bi;
    }, idxs[0]);

  let dupId = 0;
  for (const idxs of dupMembers.values()) {
    if (idxs.length < 2) continue;
    const b = best(idxs);
    for (const i of idxs) {
      photos[i].dupGroup = dupId;
      if (i === b) photos[i].bestInGroup = true;
    }
    dupId++;
  }

  let simId = 0;
  for (const idxs of simMembers.values()) {
    if (idxs.length < 2) continue;
    // if the whole cluster is already one dup group, it's a duplicate, not "similar"
    const allDup = idxs.every((i) => photos[i].dupGroup !== undefined);
    if (allDup) continue;
    const b = best(idxs);
    for (const i of idxs) {
      if (photos[i].dupGroup !== undefined) continue;
      photos[i].similarGroup = simId;
      if (i === b) photos[i].bestInGroup = true;
    }
    simId++;
  }

  // per-photo category assignment
  for (const p of photos) {
    const cats: CategoryId[] = [];
    const isVideo = p.type.startsWith('video');
    const isDoc = p.vibe === 'document';
    if (isVideo) cats.push('videos');
    if (p.dupGroup !== undefined) cats.push('duplicates');
    else if (p.similarGroup !== undefined) cats.push('similar');
    if (isDoc && !isVideo) cats.push('receipts');
    else if (p.isScreenshot && !isVideo) cats.push('screenshots');
    if (!isVideo && p.blurScore > 0 && p.blurScore < BLUR_THRESHOLD && !p.isScreenshot) cats.push('blurry');
    p.categories = cats;
  }

  return photos;
}

export const CATEGORY_LABELS: Record<CategoryId, { name: string; desc: string }> = {
  screenshots: { name: 'Screenshots', desc: 'Saved images & app captures' },
  duplicates: { name: 'Exact duplicates', desc: 'Same photo saved more than once' },
  similar: { name: 'Similar shots', desc: 'Bursts & near-identical frames' },
  blurry: { name: 'Blurry & dark', desc: 'Out of focus or underexposed' },
  videos: { name: 'Large videos', desc: 'Clips that take up real space' },
  receipts: { name: 'Notes & receipts', desc: 'Whiteboards, docs, receipts' },
};

export const CATEGORY_ORDER: CategoryId[] = ['screenshots', 'duplicates', 'similar', 'blurry', 'videos', 'receipts'];
