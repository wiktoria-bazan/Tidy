import { get, set, del, keys, getMany, createStore } from 'idb-keyval';
import type { PhotoMeta, Consent, Prefs, Taste } from './types';

// Separate IndexedDB databases (each with a single 'kv' store) keeps upgrades simple.
const metaStore = createStore('tidy-meta', 'kv');
const blobStore = createStore('tidy-blobs', 'kv');
const thumbStore = createStore('tidy-thumbs', 'kv');
const kvStore = createStore('tidy-kv', 'kv');

// ---- photo metadata ----
export const savePhotoMeta = (m: PhotoMeta) => set(m.id, m, metaStore);
export async function getAllPhotoMeta(): Promise<PhotoMeta[]> {
  const ks = await keys(metaStore);
  if (!ks.length) return [];
  const rows = await getMany(ks as IDBValidKey[], metaStore);
  return rows.filter(Boolean) as PhotoMeta[];
}

// ---- image blobs & thumbnails ----
export const savePhotoBlob = (id: string, b: Blob) => set(id, b, blobStore);
export const getPhotoBlob = (id: string) => get<Blob>(id, blobStore);
export const savePhotoThumb = (id: string, b: Blob) => set(id, b, thumbStore);
export const getPhotoThumb = (id: string) => get<Blob>(id, thumbStore);

export async function deletePhoto(id: string) {
  await Promise.all([del(id, metaStore), del(id, blobStore), del(id, thumbStore)]);
}

// ---- key/value (consent, prefs, taste) ----
export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const v = await get<T>(key, kvStore);
  return v ?? fallback;
}
export const kvSet = <T>(key: string, value: T) => set(key, value, kvStore);

export async function wipeEverything() {
  const ks = await keys(metaStore);
  await Promise.all((ks as string[]).map((id) => deletePhoto(id)));
  await Promise.all(['consent', 'prefs', 'taste'].map((k) => del(k, kvStore)));
}

export const DEFAULT_CONSENT: Consent = { analytics: false, improve: false, crash: false, email: false, decided: false };
export const DEFAULT_PREFS: Prefs = { autosuggest: true, protect: true, weekly: true, videos: false };
export const DEFAULT_TASTE: Taste = { keep: [], rm: [], confidence: 40, keepCount: 0, rmCount: 0 };
