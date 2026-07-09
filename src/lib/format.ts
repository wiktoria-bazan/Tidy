export function fmtSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(1) + ' GB';
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + ' MB';
  if (bytes >= 1024) return Math.round(bytes / 1024) + ' KB';
  return bytes + ' B';
}

export function fmtCount(n: number): string {
  return n.toLocaleString();
}

// short, human date range for a cluster of timestamps
export function fmtDateRange(times: number[]): string {
  if (!times.length) return '';
  const sorted = [...times].sort((a, b) => a - b);
  const a = new Date(sorted[0]);
  const b = new Date(sorted[sorted.length - 1]);
  const mon = (d: Date) => d.toLocaleDateString(undefined, { month: 'short' });
  if (a.toDateString() === b.toDateString())
    return `${a.getDate()} ${mon(a)}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear())
    return `${a.getDate()}–${b.getDate()} ${mon(a)}`;
  return `${a.getDate()} ${mon(a)} – ${b.getDate()} ${mon(b)}`;
}

export const uid = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
