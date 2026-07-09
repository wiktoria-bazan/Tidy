// Build a small JPEG thumbnail + read natural dimensions, on the main thread,
// so photos appear instantly before ML analysis runs.
export async function makeThumbnail(
  blob: Blob,
  max = 640,
): Promise<{ thumb: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(blob);
  const width = bmp.width;
  const height = bmp.height;
  const scale = Math.min(1, max / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const thumb = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/jpeg', 0.82),
  );
  return { thumb, width, height };
}
