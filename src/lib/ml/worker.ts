// On-device photo-analysis Web Worker (module worker).
//
// Instantiated by the main thread as:
//   new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
//
// It implements the WorkerIn -> WorkerOut protocol from ../types. All fast
// features (perceptual hash, blur, screenshot heuristic, EXIF) run with zero
// network access; the optional CLIP embedding/vibe is lazily downloaded from
// the Hugging Face hub and degrades gracefully if unavailable.

import exifr from 'exifr';
import { blurScore, dHash, screenshotHeuristic, toGrayscale } from './analysis';

// transformers.js is imported lazily (only when CLIP is enabled) so the fast
// feature path stays light and never blocks on the multi-MB ML runtime.
type TF = typeof import('@huggingface/transformers');
import type { PhotoFeatures, WorkerIn, WorkerOut, WorkerPhotoInput } from '../types';

// The DOM lib types `self` as a Window; in a dedicated worker it is really a
// DedicatedWorkerGlobalScope. (Requires "WebWorker" in tsconfig `lib`.)
const worker = self as unknown as DedicatedWorkerGlobalScope;

// Downscale targets. 32x32 gives the Laplacian enough pixels to measure focus
// while staying cheap; 9x8 is the canonical dHash grid (64 comparison bits).
const BLUR_SIZE = 32;
const HASH_W = 9;
const HASH_H = 8;
// Cap the longer edge fed to CLIP so its 224px resize/centre-crop has headroom
// without decoding a full-resolution bitmap.
const CLIP_MAX_EDGE = 256;
// Emit a progress message at most this often (in photos).
const PROGRESS_EVERY = 4;

const CLIP_MODEL = 'Xenova/clip-vit-base-patch32';
// Small fixed label set for a coarse "vibe" via zero-shot cosine similarity.
const VIBE_LABELS = [
  'portrait', 'beach', 'nature', 'food', 'city',
  'night', 'flowers', 'document', 'pet', 'sunset',
] as const;

// ---------- lightweight structural typings ----------
// The transformers model/processor calls are typed as `any`; these interfaces
// capture just the tensor shape we consume so the rest of the file stays typed.
interface EmbedTensor {
  normalize(p?: number, dim?: number): EmbedTensor;
  tolist(): number[][];
}

interface ExifResult {
  DateTimeOriginal?: Date | string | number;
  CreateDate?: Date | string | number;
  Make?: string;
  Model?: string;
  latitude?: number;
  longitude?: number;
}

interface ExifInfo {
  createdAt?: number;
  lat?: number;
  lng?: number;
  hasCameraExif: boolean;
}

interface ClipState {
  processor: (image: unknown) => Promise<unknown>;
  visionModel: (inputs: unknown) => Promise<{ image_embeds: EmbedTensor }>;
  // Normalized text embeddings for VIBE_LABELS, or null if the text model
  // failed to load (image embeddings still work in that case).
  labelEmbeds: number[][] | null;
  RawImage: TF['RawImage'];
  cosSim: TF['cos_sim'];
}

// ---------- CLIP (lazy, load-once) ----------
let clipState: ClipState | null = null;
let clipLoad: Promise<ClipState | null> | null = null;

function loadClip(): Promise<ClipState | null> {
  if (clipState) return Promise.resolve(clipState);
  if (clipLoad) return clipLoad;
  clipLoad = (async () => {
    try {
      const tf: TF = await import('@huggingface/transformers');
      const processor = await tf.AutoProcessor.from_pretrained(CLIP_MODEL);
      const visionModel = await tf.CLIPVisionModelWithProjection.from_pretrained(CLIP_MODEL);

      // Precompute the label text embeddings once. This is the only part that
      // also needs the text tower, so we isolate it: if it fails we still keep
      // image embeddings and simply skip the vibe label.
      let labelEmbeds: number[][] | null = null;
      try {
        const tokenizer = await tf.AutoTokenizer.from_pretrained(CLIP_MODEL);
        const textModel = await tf.CLIPTextModelWithProjection.from_pretrained(CLIP_MODEL);
        const prompts = VIBE_LABELS.map((label) => `a photo of ${label}`);
        const textInputs = await tokenizer(prompts, { padding: true, truncation: true });
        const out = (await textModel(textInputs)) as { text_embeds: EmbedTensor };
        labelEmbeds = out.text_embeds.normalize(2, -1).tolist();
      } catch {
        labelEmbeds = null;
      }

      clipState = {
        processor: processor as unknown as ClipState['processor'],
        visionModel: visionModel as unknown as ClipState['visionModel'],
        labelEmbeds,
        RawImage: tf.RawImage,
        cosSim: tf.cos_sim,
      };
      return clipState;
    } catch {
      // Model download / init failed — CLIP disabled for this session.
      return null;
    }
  })();
  return clipLoad;
}

async function clipFeatures(
  state: ClipState,
  bitmap: ImageBitmap,
): Promise<{ embedding?: number[]; vibe?: string }> {
  // Feed CLIP a modestly downscaled copy; its processor does the final
  // 224px resize, centre-crop and normalization internally.
  const scale = Math.min(1, CLIP_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const tw = Math.max(1, Math.round(bitmap.width * scale));
  const th = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(tw, th);
  const ctx = canvas.getContext('2d');
  if (!ctx) return {};
  ctx.drawImage(bitmap, 0, 0, tw, th);
  const image = state.RawImage.fromCanvas(canvas);

  const inputs = await state.processor(image);
  const out = (await state.visionModel(inputs)) as { image_embeds: EmbedTensor };
  // Unit-normalized embedding so cosine similarity == dot product downstream.
  const embedding = out.image_embeds.normalize(2, -1).tolist()[0];

  const result: { embedding?: number[]; vibe?: string } = { embedding };
  if (state.labelEmbeds) {
    let best = -Infinity;
    let bestIdx = -1;
    for (let i = 0; i < state.labelEmbeds.length; i++) {
      const score = state.cosSim(embedding, state.labelEmbeds[i]);
      if (score > best) {
        best = score;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) result.vibe = VIBE_LABELS[bestIdx];
  }
  return result;
}

// ---------- fast feature helpers ----------

// Draw the bitmap into a `w`x`h` OffscreenCanvas and return a grayscale buffer.
function grayAt(bitmap: ImageBitmap, w: number, h: number): Uint8ClampedArray {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('OffscreenCanvas 2d context unavailable');
  ctx.drawImage(bitmap, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  return toGrayscale(data);
}

function toMs(value: Date | string | number | undefined): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

async function readExif(blob: Blob): Promise<ExifInfo> {
  try {
    // ifd0 (which holds Make/Model) is always parsed by exifr; we just enable
    // the exif (dates) and gps (lat/lng) blocks here.
    const meta = (await exifr.parse(blob, {
      tiff: true,
      exif: true,
      gps: true,
    })) as ExifResult | null | undefined;
    if (!meta) return { hasCameraExif: false };

    const info: ExifInfo = {
      // Camera make/model is what distinguishes a real capture from a
      // screenshot or downloaded/edited image.
      hasCameraExif: Boolean(meta.Make || meta.Model),
    };
    const createdAt = toMs(meta.DateTimeOriginal) ?? toMs(meta.CreateDate);
    if (createdAt !== undefined) info.createdAt = createdAt;
    if (typeof meta.latitude === 'number') info.lat = meta.latitude;
    if (typeof meta.longitude === 'number') info.lng = meta.longitude;
    return info;
  } catch {
    // No/unreadable EXIF (very common for screenshots and PNGs).
    return { hasCameraExif: false };
  }
}

async function analyzeOne(photo: WorkerPhotoInput, clip: ClipState | null): Promise<PhotoFeatures> {
  const bitmap = await createImageBitmap(photo.blob);
  try {
    const width = bitmap.width;
    const height = bitmap.height;

    // Blur (Laplacian variance) over a 32x32 grayscale copy.
    const blur = blurScore(grayAt(bitmap, BLUR_SIZE, BLUR_SIZE), BLUR_SIZE, BLUR_SIZE);
    // Perceptual hash over the 9x8 grayscale grid.
    const phash = dHash(grayAt(bitmap, HASH_W, HASH_H), HASH_W, HASH_H);

    const exif = await readExif(photo.blob);
    const createdAt = exif.createdAt ?? photo.lastModified;
    const isScreenshot = screenshotHeuristic({
      hasCameraExif: exif.hasCameraExif,
      width,
      height,
      type: photo.type,
      name: photo.name,
    });

    const features: PhotoFeatures = {
      id: photo.id,
      width,
      height,
      createdAt,
      hasCameraExif: exif.hasCameraExif,
      isScreenshot,
      blurScore: blur,
      phash,
    };
    if (exif.lat !== undefined) features.lat = exif.lat;
    if (exif.lng !== undefined) features.lng = exif.lng;

    if (clip) {
      try {
        const { embedding, vibe } = await clipFeatures(clip, bitmap);
        if (embedding) features.embedding = embedding;
        if (vibe) features.vibe = vibe;
      } catch {
        // CLIP failure for one image must not drop its fast features.
      }
    }

    return features;
  } finally {
    bitmap.close();
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function analyzeAll(photos: WorkerPhotoInput[], enableCLIP: boolean): Promise<void> {
  const total = photos.length;

  // Resolve CLIP once up front so every photo reuses the same loaded model.
  let clip: ClipState | null = null;
  if (enableCLIP) {
    worker.postMessage({ kind: 'progress', done: 0, total, stage: 'loading-clip' } satisfies WorkerOut);
    clip = await loadClip();
  }
  const stage = clip ? 'analyzing+clip' : 'analyzing';

  for (let i = 0; i < total; i++) {
    const photo = photos[i];
    try {
      const features = await analyzeOne(photo, clip);
      worker.postMessage({ kind: 'photo', features } satisfies WorkerOut);
    } catch (err) {
      worker.postMessage({ kind: 'error', message: errorMessage(err), id: photo.id } satisfies WorkerOut);
    }
    const done = i + 1;
    if (done % PROGRESS_EVERY === 0 || done === total) {
      worker.postMessage({ kind: 'progress', done, total, stage } satisfies WorkerOut);
    }
  }

  worker.postMessage({ kind: 'complete' } satisfies WorkerOut);
}

worker.onmessage = (event: MessageEvent<WorkerIn>): void => {
  const msg = event.data;
  switch (msg.kind) {
    case 'init':
      // Optionally start warming the CLIP model, but never block `ready` on it.
      if (msg.enableCLIP) void loadClip();
      worker.postMessage({ kind: 'ready' } satisfies WorkerOut);
      break;
    case 'analyze':
      void analyzeAll(msg.photos, msg.enableCLIP);
      break;
  }
};
