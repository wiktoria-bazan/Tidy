import type { JSX } from 'react';

type P = { size?: number; className?: string };
const svg = (path: JSX.Element, vb = '0 0 24 24') => ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox={vb} className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{path}</svg>
);
const filled = (path: JSX.Element) => ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">{path}</svg>
);

// tabs
export const IcHome = filled(<path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />);
export const IcClean = filled(<><path d="M9 3h6l1 3h3v2H5V6h3z" /><path d="M6 8h12l-1 12a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z" /></>);
export const IcGallery = filled(<><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.8" fill="var(--bg)" /><path d="M4 18l5-5 3 3 4-4 4 4" fill="none" stroke="var(--bg)" strokeWidth={1.8} strokeLinejoin="round" /></>);
export const IcAlbums = filled(<><rect x="3" y="6" width="18" height="14" rx="2.5" /><path d="M6 6V4h12v2" fill="none" stroke="currentColor" strokeWidth={1.8} /></>);
export const IcUser = filled(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" /></>);

// ui
export const IcChevron = svg(<path d="M9 6l6 6-6 6" />);
export const IcCheck = svg(<path d="M20 6 9 17l-5-5" />);
export const IcTrash = svg(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />);
export const IcSparkle = filled(<path d="M12 2l1.6 5.4L19 9l-5.4 1.6L12 16l-1.6-5.4L5 9l5.4-1.6L12 2z" />);
export const IcShield = svg(<><path d="M12 3 5 6v5c0 4.4 3 7.7 7 9 4-1.3 7-4.6 7-9V6z" /><path d="m9 12 2 2 4-4" /></>);
export const IcWand = svg(<><path d="M4 20 14 10" /><path d="m11 7 6 6" /><path d="M17 3v4M15 5h4M6 4v2M5 5h2" /></>);
export const IcUndo = svg(<><path d="M9 7 4 12l5 5" /><path d="M4 12h11a5 5 0 0 1 0 10h-1" /></>);
export const IcPlus = svg(<path d="M12 5v14M5 12h14" />);
export const IcClose = svg(<path d="M6 6l12 12M18 6L6 18" />);
export const IcSun = svg(<><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2.4M12 19.6V22M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2 12h2.4M19.6 12H22M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" /></>);
export const IcMoon = svg(<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />);
export const IcImage = svg(<><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="M4 18l5-5 3 3 4-4 4 4" /></>);
export const IcHeart = filled(<path d="M12 21s-7.5-4.7-10-9.5C.6 8.4 2.2 5 5.5 5c2 0 3.3 1.1 4.5 2.6C11.2 6.1 12.5 5 14.5 5 17.8 5 19.4 8.4 22 11.5 19.5 16.3 12 21 12 21z" />);
export const IcCrop = svg(<><path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M2 6h14a2 2 0 0 1 2 2v14" /></>);
export const IcSliders = svg(<><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M18 18h2" /><circle cx="15" cy="6" r="2" fill="var(--surface)" /><circle cx="9" cy="12" r="2" fill="var(--surface)" /><circle cx="16" cy="18" r="2" fill="var(--surface)" /></>);

// category icons
export const catIcon: Record<string, (p: P) => JSX.Element> = {
  screenshots: filled(<><rect x="5" y="3" width="14" height="18" rx="2.5" /><path d="M9 6h6" stroke="var(--gold-tint)" strokeWidth={1.6} /></>),
  duplicates: filled(<><rect x="7" y="7" width="12" height="12" rx="2" /><rect x="4" y="4" width="12" height="12" rx="2" fill="var(--gold-tint)" stroke="currentColor" strokeWidth={1.6} /></>),
  similar: filled(<><rect x="3" y="6" width="7" height="12" rx="1.5" /><rect x="11" y="6" width="7" height="12" rx="1.5" opacity=".6" /><rect x="18" y="7" width="4" height="10" rx="1.2" opacity=".3" /></>),
  blurry: filled(<><circle cx="12" cy="12" r="8" opacity=".4" /><circle cx="12" cy="12" r="4" /></>),
  videos: filled(<><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3z" /></>),
  receipts: filled(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" stroke="var(--gold-tint)" strokeWidth={1.4} /></>),
};
