// Non-destructive photo editing primitives: filter looks, crop/rotate, and a
// small on-device "AI" recommendation derived from the image's own pixels.
// Everything runs on a <canvas>, so the editor preview is exactly what we export.

export interface Filter {
  key: string;
  label: string;
  css: string; // valid CSS/canvas filter string ('none' for the original)
}

export const FILTERS: Filter[] = [
  { key: 'original', label: 'Original', css: 'none' },
  { key: 'warm', label: 'Warm', css: 'saturate(1.16) sepia(0.16) brightness(1.03)' },
  { key: 'cool', label: 'Cool', css: 'saturate(1.06) hue-rotate(-12deg) brightness(1.02) contrast(1.03)' },
  { key: 'bright', label: 'Bright', css: 'brightness(1.14) contrast(1.02) saturate(1.04)' },
  { key: 'crisp', label: 'Crisp', css: 'contrast(1.18) saturate(1.1)' },
  { key: 'vivid', label: 'Vivid', css: 'saturate(1.5) contrast(1.08)' },
  { key: 'fade', label: 'Fade', css: 'saturate(0.82) brightness(1.08) contrast(0.92)' },
  { key: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.12) brightness(1.02)' },
];

export const filterCss = (key: string): string =>
  FILTERS.find((f) => f.key === key)?.css ?? 'none';

export interface Aspect {
  key: string;
  label: string;
  ratio: number | null; // width / height; null = keep original
}

export const ASPECTS: Aspect[] = [
  { key: 'original', label: 'Original', ratio: null },
  { key: 'square', label: '1:1', ratio: 1 },
  { key: 'portrait', label: '4:5', ratio: 4 / 5 },
  { key: 'photo', label: '3:4', ratio: 3 / 4 },
  { key: 'wide', label: '16:9', ratio: 16 / 9 },
];

export interface EditState {
  filter: string; // filter key
  aspect: string; // aspect key
  rotate: number; // degrees, multiples of 90
}

export const DEFAULT_EDIT: EditState = { filter: 'original', aspect: 'original', rotate: 0 };

export const isEdited = (e: EditState): boolean =>
  e.filter !== 'original' || e.aspect !== 'original' || (((e.rotate % 360) + 360) % 360) !== 0;

function cropRect(w: number, h: number, ratio: number | null) {
  if (!ratio) return { sx: 0, sy: 0, sw: w, sh: h };
  const cur = w / h;
  if (cur > ratio) {
    const nw = h * ratio;
    return { sx: (w - nw) / 2, sy: 0, sw: nw, sh: h };
  }
  const nh = w / ratio;
  return { sx: 0, sy: (h - nh) / 2, sw: w, sh: nh };
}

type Source = HTMLImageElement | ImageBitmap | HTMLCanvasElement;
const dimsOf = (s: Source) => ({
  w: (s as HTMLImageElement).naturalWidth || (s as ImageBitmap).width,
  h: (s as HTMLImageElement).naturalHeight || (s as ImageBitmap).height,
});

// Render source → a canvas with rotate, then crop-to-aspect + filter, scaled so the
// longest edge is at most `maxEdge`. Two passes keeps the geometry easy to reason about.
export function renderEdit(source: Source, edit: EditState, maxEdge: number): HTMLCanvasElement {
  const { w: sw, h: sh } = dimsOf(source);
  const rot = (((edit.rotate % 360) + 360) % 360);
  const swap = rot === 90 || rot === 270;

  // pass 1 — rotate to upright orientation
  const r1 = document.createElement('canvas');
  r1.width = swap ? sh : sw;
  r1.height = swap ? sw : sh;
  const c1 = r1.getContext('2d')!;
  c1.translate(r1.width / 2, r1.height / 2);
  c1.rotate((rot * Math.PI) / 180);
  c1.drawImage(source, -sw / 2, -sh / 2);

  // pass 2 — crop to aspect, scale, apply the look
  const ratio = ASPECTS.find((a) => a.key === edit.aspect)?.ratio ?? null;
  const cr = cropRect(r1.width, r1.height, ratio);
  const scale = Math.min(1, maxEdge / Math.max(cr.sw, cr.sh));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(cr.sw * scale));
  out.height = Math.max(1, Math.round(cr.sh * scale));
  const c2 = out.getContext('2d')!;
  c2.filter = filterCss(edit.filter);
  c2.drawImage(r1, cr.sx, cr.sy, cr.sw, cr.sh, 0, 0, out.width, out.height);
  return out;
}

export const canvasToBlob = (canvas: HTMLCanvasElement, quality = 0.9): Promise<Blob> =>
  new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/jpeg', quality),
  );

// ---------- on-device recommendation ----------
export interface Suggestion {
  title: string;
  detail: string;
  apply: Partial<EditState>; // controls to nudge when the user accepts
}

// Sample a tiny version of the image to estimate exposure & saturation, then
// map that to a concrete, honest suggestion the user can apply in one tap.
export function recommend(source: Source): Suggestion {
  const { w, h } = dimsOf(source);
  const n = 40;
  const cw = Math.max(1, Math.round(n * Math.min(1, w / h)));
  const ch = Math.max(1, Math.round(n * Math.min(1, h / w)));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, cw, ch);
  const data = ctx.getImageData(0, 0, cw, ch).data;

  let lum = 0, sat = 0, px = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    lum += 0.299 * r + 0.587 * g + 0.114 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat += mx === 0 ? 0 : ((mx - mn) / mx) * 100;
    px++;
  }
  lum /= px; sat /= px;

  if (lum < 85)
    return { title: 'A touch dark', detail: `This shot reads as underexposed. “Bright” lifts the shadows without blowing out the highlights.`, apply: { filter: 'bright' } };
  if (lum > 195)
    return { title: 'Slightly overexposed', detail: `The highlights are hot. “Fade” pulls them back for a softer, filmic look.`, apply: { filter: 'fade' } };
  if (sat < 22)
    return { title: 'Muted colour', detail: `Colours look flat here. “Vivid” makes them pop while keeping skin tones natural.`, apply: { filter: 'vivid' } };
  if (sat > 95)
    return { title: 'Very saturated', detail: `Colours are running hot. “Fade” calms them for a more balanced frame.`, apply: { filter: 'fade' } };
  if (w / h > 1.7)
    return { title: 'Wide crop suits this', detail: `A cinematic frame flatters this composition — try a 16:9 crop.`, apply: { aspect: 'wide' } };
  return { title: 'Beautifully balanced', detail: `Exposure and colour are already in a lovely place. A subtle “Warm” look adds a little mood.`, apply: { filter: 'warm' } };
}
