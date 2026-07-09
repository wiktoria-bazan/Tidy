import { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { fmtDateRange } from '../lib/format';
import { PhotoThumb } from '../components/PhotoThumb';
import { IcClose } from '../lib/icons';
import type { PhotoMeta } from '../lib/types';

const GAP = 1000 * 60 * 60 * 6;

// find the time-cluster that contains the given cover photo
function clusterFor(photos: PhotoMeta[], coverId: string): PhotoMeta[] {
  const sorted = [...photos].sort((a, b) => a.createdAt - b.createdAt);
  let group: PhotoMeta[] = [];
  const groups: PhotoMeta[][] = [];
  for (const p of sorted) {
    const last = group[group.length - 1];
    if (last && p.createdAt - last.createdAt <= GAP) group.push(p);
    else { if (group.length) groups.push(group); group = [p]; }
  }
  if (group.length) groups.push(group);
  return groups.find((g) => g.some((p) => p.id === coverId)) ?? [];
}

export function AlbumView() {
  const { coverId } = useParams<{ coverId: string }>();
  const { photos } = useStore();
  const nav = useNavigate();
  const group = useMemo(() => clusterFor(photos, coverId ?? ''), [photos, coverId]);
  const d = group.length ? new Date(group[0].createdAt) : null;

  return (
    <div className="screen">
      <div className="sheet-head">
        <button className="icon-btn" onClick={() => nav('/albums')} aria-label="Back"><IcClose size={20} /></button>
        <div style={{ flex: '1 1 auto' }}>
          <div className="eyebrow" style={{ fontSize: 10 }}>{group.length} photos</div>
          <div className="serif" style={{ fontSize: 20, lineHeight: 1 }}>{d ? d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'Album'}</div>
        </div>
      </div>
      <p className="lede" style={{ margin: '2px 4px 14px' }}>{fmtDateRange(group.map((p) => p.createdAt))} · gathered automatically.</p>
      <div className="masonry">
        {group.map((p) => <div className="mitem" key={p.id}><PhotoThumb photo={p} /></div>)}
      </div>
      <div className="spacer" />
    </div>
  );
}
