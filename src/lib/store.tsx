import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { PhotoMeta, Consent, Prefs, Taste, WorkerIn, WorkerOut, PhotoFeatures } from './types';
import {
  getAllPhotoMeta, savePhotoMeta, savePhotoBlob, savePhotoThumb, getPhotoThumb,
  deletePhoto, kvGet, kvSet, wipeEverything,
  DEFAULT_CONSENT, DEFAULT_PREFS, DEFAULT_TASTE,
} from './db';
import { makeThumbnail } from './thumbnail';
import { categorize } from './categorize';
import { uid } from './format';

interface Analyzing { active: boolean; done: number; total: number; stage: string }

interface StoreValue {
  ready: boolean;
  photos: PhotoMeta[];
  consent: Consent;
  prefs: Prefs;
  taste: Taste;
  analyzing: Analyzing;
  thumbUrl: (id: string) => string | undefined;
  importFiles: (files: FileList | File[]) => Promise<void>;
  removeIds: (ids: string[]) => Promise<void>;
  updatePhotoImage: (id: string, blob: Blob) => Promise<void>;
  learn: (kind: 'keep' | 'remove', tags: string[], emb?: number[]) => void;
  // session-only: photos already swiped in the swipe deck this app run (resets on reload)
  isReviewed: (id: string) => boolean;
  markReviewed: (id: string) => void;
  unmarkReviewed: (id: string) => void;
  saveConsent: (c: Consent) => void;
  savePrefs: (p: Partial<Prefs>) => void;
  resetLearning: () => void;
  wipeAll: () => Promise<void>;
}

const Ctx = createContext<StoreValue | null>(null);
export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used within <StoreProvider>');
  return v;
};

// centroid update helper
function pushCentroid(vec: number[] | undefined, count: number, emb: number[]): number[] {
  if (!vec) return [...emb];
  return vec.map((v, i) => (v * count + emb[i]) / (count + 1));
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [consent, setConsent] = useState<Consent>(DEFAULT_CONSENT);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [taste, setTaste] = useState<Taste>(DEFAULT_TASTE);
  const [analyzing, setAnalyzing] = useState<Analyzing>({ active: false, done: 0, total: 0, stage: '' });

  const thumbUrls = useRef<Map<string, string>>(new Map());
  const workerRef = useRef<Worker | null>(null);
  // in-memory only — intentionally NOT persisted, so it clears on a fresh app open
  const reviewed = useRef<Set<string>>(new Set());

  // ---- initial load ----
  useEffect(() => {
    (async () => {
      const [meta, c, p, t] = await Promise.all([
        getAllPhotoMeta(),
        kvGet<Consent>('consent', DEFAULT_CONSENT),
        kvGet<Prefs>('prefs', DEFAULT_PREFS),
        kvGet<Taste>('taste', DEFAULT_TASTE),
      ]);
      // build thumb object URLs
      await Promise.all(
        meta.map(async (m) => {
          const b = await getPhotoThumb(m.id);
          if (b) thumbUrls.current.set(m.id, URL.createObjectURL(b));
        }),
      );
      meta.sort((a, b) => b.createdAt - a.createdAt);
      setPhotos(meta);
      setConsent(c);
      setPrefs(p);
      setTaste(t);
      setReady(true);
    })();
    return () => { thumbUrls.current.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  const thumbUrl = useCallback((id: string) => thumbUrls.current.get(id), []);

  const getWorker = () => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL('./ml/worker.ts', import.meta.url), { type: 'module' });
    }
    return workerRef.current;
  };

  // ---- run ML analysis over photos missing features, then categorize ----
  const analyze = useCallback(
    (targets: PhotoMeta[], enableCLIP: boolean) =>
      new Promise<void>((resolve) => {
        if (!targets.length) return resolve();
        const worker = getWorker();
        const featureById = new Map<string, PhotoFeatures>();
        setAnalyzing({ active: true, done: 0, total: targets.length, stage: 'Analysing' });

        const onMsg = async (e: MessageEvent<WorkerOut>) => {
          const msg = e.data;
          if (msg.kind === 'progress') {
            setAnalyzing((a) => ({ ...a, done: msg.done, total: msg.total, stage: msg.stage }));
          } else if (msg.kind === 'photo') {
            featureById.set(msg.features.id, msg.features);
          } else if (msg.kind === 'complete') {
            worker.removeEventListener('message', onMsg);
            // merge features into meta
            setPhotos((prev) => {
              const merged = prev.map((m) => {
                const f = featureById.get(m.id);
                return f ? { ...m, ...f, hasCameraExif: f.hasCameraExif } : m;
              });
              const categorized = categorize(merged);
              categorized.forEach((m) => void savePhotoMeta(m));
              return categorized;
            });
            setAnalyzing({ active: false, done: targets.length, total: targets.length, stage: '' });
            resolve();
          } else if (msg.kind === 'error') {
            // keep going; a failed photo just lacks features
            console.warn('analysis error', msg.message, msg.id);
          }
        };
        worker.addEventListener('message', onMsg);

        (async () => {
          const inputs = await Promise.all(
            targets.map(async (m) => {
              const blob = (await getPhotoThumb(m.id)) as Blob;
              return { id: m.id, blob, name: m.name, size: m.size, type: m.type, lastModified: m.createdAt };
            }),
          );
          const req: WorkerIn = { kind: 'analyze', photos: inputs.filter((i) => i.blob), enableCLIP };
          worker.postMessage(req);
        })();
      }),
    [],
  );

  // ---- import ----
  const importFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/'),
      );
      if (!files.length) return;
      const added: PhotoMeta[] = [];
      setAnalyzing({ active: true, done: 0, total: files.length, stage: 'Importing' });

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const id = uid();
        let width = 0, height = 0;
        try {
          if (f.type.startsWith('image/')) {
            const { thumb, width: w, height: h } = await makeThumbnail(f);
            width = w; height = h;
            await savePhotoThumb(id, thumb);
            thumbUrls.current.set(id, URL.createObjectURL(thumb));
          }
          await savePhotoBlob(id, f);
        } catch (err) {
          console.warn('import failed for', f.name, err);
          continue;
        }
        const meta: PhotoMeta = {
          id, name: f.name, type: f.type, size: f.size, width, height,
          createdAt: f.lastModified || Date.now(), isScreenshot: false, hasCameraExif: false,
          blurScore: 0, phash: '', categories: [],
        };
        await savePhotoMeta(meta);
        added.push(meta);
        setAnalyzing((a) => ({ ...a, done: i + 1 }));
      }

      setPhotos((prev) => {
        const next = [...added, ...prev].sort((a, b) => b.createdAt - a.createdAt);
        return next;
      });
      // analyse the newly added images (CLIP enabled if user allowed "improve")
      await analyze(added.filter((m) => m.type.startsWith('image/')), consent.improve);
    },
    [analyze, consent.improve],
  );

  // dev-only test hook so headless checks can seed photos
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { tidyImport?: typeof importFiles }).tidyImport = importFiles;
  }, [importFiles]);

  // ---- remove (commit deletion) ----
  const removeIds = useCallback(async (ids: string[]) => {
    const set = new Set(ids);
    await Promise.all(ids.map((id) => deletePhoto(id)));
    ids.forEach((id) => {
      const u = thumbUrls.current.get(id);
      if (u) { URL.revokeObjectURL(u); thumbUrls.current.delete(id); }
    });
    setPhotos((prev) => categorize(prev.filter((p) => !set.has(p.id))));
  }, []);

  // ---- replace a photo's pixels (from the editor) ----
  const updatePhotoImage = useCallback(async (id: string, blob: Blob) => {
    const { thumb, width, height } = await makeThumbnail(blob);
    await savePhotoThumb(id, thumb);
    await savePhotoBlob(id, blob);
    const old = thumbUrls.current.get(id);
    if (old) URL.revokeObjectURL(old);
    thumbUrls.current.set(id, URL.createObjectURL(thumb));
    setPhotos((prev) => prev.map((m) => {
      if (m.id !== id) return m;
      const next = { ...m, width, height, size: blob.size };
      void savePhotoMeta(next);
      return next;
    }));
  }, []);

  // ---- learning ----
  const learn = useCallback((kind: 'keep' | 'remove', tags: string[], emb?: number[]) => {
    setTaste((prev) => {
      const next: Taste = { ...prev, keep: [...prev.keep], rm: [...prev.rm] };
      const bucket = kind === 'keep' ? next.keep : next.rm;
      tags.forEach((t) => { if (t && !bucket.includes(t)) bucket.push(t); });
      if (emb) {
        if (kind === 'keep') { next.keepVec = pushCentroid(prev.keepVec, prev.keepCount ?? 0, emb); next.keepCount = (prev.keepCount ?? 0) + 1; }
        else { next.rmVec = pushCentroid(prev.rmVec, prev.rmCount ?? 0, emb); next.rmCount = (prev.rmCount ?? 0) + 1; }
      }
      next.confidence = Math.min(99, prev.confidence + (kind === 'keep' ? 2 : 1));
      void kvSet('taste', next);
      return next;
    });
  }, []);

  const isReviewed = useCallback((id: string) => reviewed.current.has(id), []);
  const markReviewed = useCallback((id: string) => { reviewed.current.add(id); }, []);
  const unmarkReviewed = useCallback((id: string) => { reviewed.current.delete(id); }, []);

  const saveConsent = useCallback((c: Consent) => { setConsent(c); void kvSet('consent', c); }, []);
  const savePrefs = useCallback((p: Partial<Prefs>) => {
    setPrefs((prev) => { const next = { ...prev, ...p }; void kvSet('prefs', next); return next; });
  }, []);
  const resetLearning = useCallback(() => { setTaste(DEFAULT_TASTE); void kvSet('taste', DEFAULT_TASTE); }, []);
  const wipeAll = useCallback(async () => {
    await wipeEverything();
    thumbUrls.current.forEach((u) => URL.revokeObjectURL(u));
    thumbUrls.current.clear();
    setPhotos([]); setTaste(DEFAULT_TASTE); setPrefs(DEFAULT_PREFS);
  }, []);

  const value: StoreValue = {
    ready, photos, consent, prefs, taste, analyzing,
    thumbUrl, importFiles, removeIds, updatePhotoImage, learn,
    isReviewed, markReviewed, unmarkReviewed,
    saveConsent, savePrefs, resetLearning, wipeAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
