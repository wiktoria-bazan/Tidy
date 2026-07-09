// Pure, dependency-free computer-vision helpers used by the ML worker.
//
// Everything here is deterministic and side-effect free so it can be unit
// tested without a browser, a canvas, or any model. The worker is responsible
// for turning a Blob into the grayscale / RGBA buffers these functions expect.

/**
 * Difference hash (dHash) — a perceptual hash that is robust to scaling,
 * compression and small colour shifts, making it ideal for near-duplicate
 * detection.
 *
 * The caller passes a grayscale buffer already downscaled to `w`x`h`. The
 * canonical size is 9x8 (72 samples): for every one of the 8 rows we compare
 * each pixel with its immediate right neighbour, producing `w-1` = 8 bits per
 * row and 8 * 8 = 64 bits total. A bit is 1 when the left pixel is brighter
 * than the one to its right. The 64 bits are packed, MSB-first, into a
 * 16-character lowercase hex string.
 */
export function dHash(gray: Uint8ClampedArray | number[], w: number, h: number): string {
  let bits = '';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      const left = gray[y * w + x];
      const right = gray[y * w + x + 1];
      // Relative-brightness comparison — absolute values do not matter, only
      // the gradient direction, which is why dHash survives exposure changes.
      bits += left > right ? '1' : '0';
    }
  }
  // Pack the bit string into hex, 4 bits (one nibble) at a time.
  let hex = '';
  for (let i = 0; i < bits.length; i += 4) {
    const nibble = bits.slice(i, i + 4).padEnd(4, '0');
    hex += parseInt(nibble, 2).toString(16);
  }
  return hex;
}

// Popcount for a single hex nibble (0..15). NaN (invalid hex char) counts as 0.
function nibbleBits(value: number): number {
  if (Number.isNaN(value)) return 0;
  let v = value & 0xf;
  let count = 0;
  while (v) {
    v &= v - 1; // clear the lowest set bit
    count++;
  }
  return count;
}

/**
 * Hamming distance between two hex hash strings: the number of differing bits.
 * Two identical perceptual hashes have distance 0; a distance <= ~10 (out of
 * 64) usually means the images are near-duplicates.
 *
 * Guards against unequal-length inputs: bits are compared over the shared
 * prefix, and every extra nibble in the longer string is counted in full.
 */
export function hamming(a: string, b: string): number {
  const shared = Math.min(a.length, b.length);
  let dist = 0;
  for (let i = 0; i < shared; i++) {
    const xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    dist += nibbleBits(xor);
  }
  const longer = a.length > b.length ? a : b;
  for (let i = shared; i < longer.length; i++) {
    dist += nibbleBits(parseInt(longer[i], 16));
  }
  return dist;
}

/**
 * Blur score = variance of the Laplacian of the grayscale image. The Laplacian
 * is a second-derivative (edge) operator; a sharp, in-focus image has strong
 * high-frequency content and therefore a high variance, while a blurry image
 * has a low, flat response. Higher score = sharper.
 *
 * Uses the standard 3x3 kernel:
 *     0  1  0
 *     1 -4  1
 *     0  1  0
 * i.e. lap = up + down + left + right - 4*center. Border pixels are skipped
 * because the kernel would read outside the buffer.
 */
export function blurScore(gray: Uint8ClampedArray | number[], w: number, h: number): number {
  if (w < 3 || h < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = gray[i - w] + gray[i + w] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  // Var(X) = E[X^2] - E[X]^2
  return sumSq / count - mean * mean;
}

/**
 * Convert a packed RGBA buffer (4 bytes per pixel) to a single-channel
 * grayscale buffer (1 byte per pixel) using the Rec. 601 luma weights
 * (0.299 R + 0.587 G + 0.114 B), which approximate human brightness
 * perception. The Uint8ClampedArray rounds and clamps each result to 0..255.
 */
export function toGrayscale(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const pixels = rgba.length >> 2; // length / 4
  const out = new Uint8ClampedArray(pixels);
  for (let i = 0; i < pixels; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    out[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return out;
}

// Common exact screen resolutions (phones, tablets, desktops), stored
// orientation-independently as `${short}x${long}`. A pixel-perfect match here
// is a very strong screenshot signal.
const SCREEN_RESOLUTIONS = new Set<string>([
  // iPhone
  '640x1136', '750x1334', '828x1792', '1080x1920', '1080x2340',
  '1125x2436', '1170x2532', '1179x2556', '1242x2688', '1284x2778',
  '1290x2796', '1440x3200',
  // iPad
  '1536x2048', '1620x2160', '1668x2224', '1668x2388', '2048x2732',
  // Android common
  '1080x2160', '1080x2220', '1080x2280', '1080x2400', '1440x2560',
  '1440x2960', '1440x3120',
  // Desktop / laptop
  '1280x720', '1280x800', '1366x768', '1440x900', '1512x982',
  '1536x864', '1600x900', '1680x1050', '1920x1080', '1792x1120',
  '2048x1280', '2560x1440', '2560x1600', '2880x1800', '3024x1964',
  '3456x2234', '3840x2160',
]);

// Aspect ratios (expressed as long-side / short-side) that are characteristic
// of screens rather than cameras. Cameras almost always shoot 3:2 (~1.5) or
// 4:3 (~1.333); the tall phone ratios and 16:9 / 16:10 desktop ratios below
// are strong screen tells. 4:3 is included per spec for portrait-UI captures,
// but it is the weakest of these signals.
const SCREEN_ASPECTS = [
  4 / 3, //  1.3333  older devices / iPad / 3:4 portrait UI
  16 / 10, // 1.6000  many laptop panels
  16 / 9, //  1.7778  widescreen desktop / 9:16 phone
  18 / 9, //  2.0000  "univisium" / 2:1 phones
  19.5 / 9, // 2.1667 modern iPhone / Android
  20 / 9, //  2.2222 tall Android flagships
];

/**
 * Heuristic guess of whether an image is a screenshot.
 *
 * A real photo taken with a camera embeds Make/Model EXIF, so the presence of
 * camera EXIF is treated as a hard veto. Otherwise we flag the image when
 * either:
 *   1. the filename mentions a screenshot/capture, or
 *   2. the pixel dimensions exactly match a known screen resolution, or
 *   3. the aspect ratio closely matches a typical screen ratio.
 *
 * PNG is the default format for most desktop screenshots, so the aspect-ratio
 * tolerance is loosened slightly for PNGs and kept tight for lossy formats to
 * avoid mis-flagging cropped/edited photos.
 */
export function screenshotHeuristic(input: {
  hasCameraExif: boolean;
  width: number;
  height: number;
  type: string;
  name: string;
}): boolean {
  const { hasCameraExif, width, height, type, name } = input;

  // Rule 0: genuine camera captures are never screenshots.
  if (hasCameraExif) return false;

  // Rule 1: explicit filename evidence.
  if (/screenshot|screen shot|capture/i.test(name)) return true;

  if (width <= 0 || height <= 0) return false;

  const short = Math.min(width, height);
  const long = Math.max(width, height);

  // Rule 2: exact known screen resolution (orientation independent).
  if (SCREEN_RESOLUTIONS.has(`${short}x${long}`)) return true;

  // Rule 3: aspect ratio close to a screen ratio. PNG (typical desktop
  // screenshot format) is given a slightly wider tolerance.
  const ratio = long / short;
  const tolerance = type === 'image/png' ? 0.02 : 0.01;
  for (const target of SCREEN_ASPECTS) {
    if (Math.abs(ratio - target) / target <= tolerance) return true;
  }

  return false;
}
