import { useStore } from '../lib/store';
import type { PhotoMeta } from '../lib/types';

// Deterministic soft gradient fallback (videos / thumbnails still processing).
const GRADS = [
  'linear-gradient(158deg,#f5d2e2,#c98d5c)',
  'linear-gradient(158deg,#e2ecb4,#6f9c6a)',
  'linear-gradient(158deg,#f7e3a1,#b5643c)',
  'linear-gradient(158deg,#d3d9e0,#3f4757)',
  'linear-gradient(158deg,#f4dae6,#a3c0e8)',
  'linear-gradient(158deg,#e8c4d4,#6d3a63)',
];
function gradFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return GRADS[h % GRADS.length];
}

export function PhotoThumb({ photo, badge }: { photo: PhotoMeta; badge?: string }) {
  const { thumbUrl } = useStore();
  const url = thumbUrl(photo.id);
  const isVideo = photo.type.startsWith('video');
  return (
    <div className="thumb" style={url ? undefined : { background: gradFor(photo.id) }}>
      {url && <img src={url} alt={photo.name} loading="lazy" />}
      {isVideo && !url && (
        <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,.85)' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
        </span>
      )}
      {badge && <span className={'thumb-badge' + (badge === 'Best' || badge === 'Keep' ? ' best' : '')}>{badge}</span>}
    </div>
  );
}
