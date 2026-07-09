// ---------- Domain types ----------
export type CategoryId =
  | 'screenshots'
  | 'duplicates'
  | 'similar'
  | 'blurry'
  | 'videos'
  | 'receipts';

export interface PhotoMeta {
  id: string;
  name: string;
  type: string; // mime
  size: number; // bytes
  width: number;
  height: number;
  createdAt: number; // ms (from EXIF DateTimeOriginal, else file lastModified)
  lat?: number;
  lng?: number;
  isScreenshot: boolean;
  hasCameraExif: boolean;
  blurScore: number; // Laplacian variance — higher = sharper
  phash: string; // 16-hex-char dHash
  dupGroup?: number; // exact/near-exact duplicate cluster id
  similarGroup?: number; // looser "burst / similar" cluster id
  categories: CategoryId[];
  vibe?: string; // aesthetic vibe from CLIP zero-shot (optional)
  embedding?: number[]; // CLIP image embedding (optional, for taste learning)
  removed?: boolean; // marked for removal
  bestInGroup?: boolean; // the keeper of a dup/similar set
}

export interface Consent {
  analytics: boolean;
  improve: boolean;
  crash: boolean;
  email: boolean;
  decided: boolean;
}

export interface Prefs {
  autosuggest: boolean;
  protect: boolean;
  weekly: boolean;
  videos: boolean;
}

export interface Taste {
  keep: string[]; // human-readable learned tags
  rm: string[];
  confidence: number; // 0..100
  keepVec?: number[]; // centroid of kept embeddings
  rmVec?: number[]; // centroid of removed embeddings
  keepCount?: number;
  rmCount?: number;
}

// ---------- ML worker protocol ----------
// Per-photo feature extraction happens in the worker; cross-photo grouping
// (duplicates / similar) and category assignment happen on the main thread.

export interface WorkerPhotoInput {
  id: string;
  blob: Blob;
  name: string;
  size: number;
  type: string;
  lastModified: number;
}

export interface PhotoFeatures {
  id: string;
  width: number;
  height: number;
  createdAt: number;
  lat?: number;
  lng?: number;
  hasCameraExif: boolean;
  isScreenshot: boolean;
  blurScore: number;
  phash: string;
  vibe?: string;
  embedding?: number[];
}

export type WorkerIn =
  | { kind: 'init'; enableCLIP: boolean }
  | { kind: 'analyze'; photos: WorkerPhotoInput[]; enableCLIP: boolean };

export type WorkerOut =
  | { kind: 'ready' }
  | { kind: 'progress'; done: number; total: number; stage: string }
  | { kind: 'photo'; features: PhotoFeatures }
  | { kind: 'complete' }
  | { kind: 'error'; message: string; id?: string };
