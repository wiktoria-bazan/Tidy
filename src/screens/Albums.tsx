import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { usePickPhotos } from '../lib/usePick';
import { fmtDateRange } from '../lib/format';
import { PhotoThumb } from '../components/PhotoThumb';
import { AnalyzeBanner } from '../components/AnalyzeBanner';
import { IcImage, IcUser } from '../lib/icons';
import type { PhotoMeta } from '../lib/types';

interface Cluster { photos: PhotoMeta[]; cover: PhotoMeta; label: string; range: string }

const GAP = 1000 * 60 * 60 * 6; // 6h gap starts a new cluster

function cluster(photos: PhotoMeta[]): Cluster[] {
  const sorted = [...photos].sort((a, b) => a.createdAt - b.createdAt);
  const groups: PhotoMeta[][] = [];
  for (const p of sorted) {
    const last = groups[groups.length - 1];
    if (last && p.createdAt - last[last.length - 1].createdAt <= GAP) last.push(p);
    else groups.push([p]);
  }
  return groups
    .map((g) => {
      const cover = g.reduce((b, c) => (c.blurScore > b.blurScore ? c : b), g[0]);
      const d = new Date(g[0].createdAt);
      const label = d.toLocaleDateString(undefined, { month: 'long' });
      return { photos: g, cover, label, range: fmtDateRange(g.map((p) => p.createdAt)) };
    })
    .sort((a, b) => b.photos[0].createdAt - a.photos[0].createdAt);
}

export function Albums() {
  const { photos } = useStore();
  const pick = usePickPhotos();
  const nav = useNavigate();
  const clusters = useMemo(() => cluster(photos), [photos]);
  const trips = clusters.filter((c) => c.photos.length >= 4);
  const moments = clusters.filter((c) => c.photos.length < 4 && c.photos.length >= 1);

  if (photos.length === 0) {
    return (
      <div className="screen">
        <div className="screen-head">
          <div className="eyebrow">Smart albums</div>
          <h1 className="title">Sorted<br />automatically.</h1>
        </div>
        <div className="empty">
          <div className="big"><IcImage size={30} /></div>
          <p className="lede" style={{ margin: 0 }}>Add photos and Tidy groups them by time and place, on your device.</p>
          <button className="btn btn-primary" onClick={pick}>Add photos</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="screen-head">
        <div className="eyebrow">Smart albums</div>
        <h1 className="title">Sorted for<br />you.</h1>
        <p className="lede">Tidy groups your library by time and place — automatically, and always private on your phone.</p>
      </div>

      <AnalyzeBanner />

      {trips.length > 0 && (
        <>
          <div className="section-head"><div className="eyebrow">Trips &amp; days</div></div>
          <div className="trip-grid">
            {trips.map((c, i) => (
              <button className={'trip' + (i === 0 ? ' wide' : '')} key={c.cover.id} onClick={() => nav(`/albums/${c.cover.id}`)}>
                <div className="tcov"><PhotoThumb photo={c.cover} /></div>
                <div className="tcap"><div className="tt">{c.label}</div><div className="tm num">{c.photos.length} · {c.range}</div></div>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="section-head"><div className="eyebrow">People</div></div>
      <div className="card insight">
        <div className="spark"><IcUser size={18} /></div>
        <p>Face grouping runs <span className="k">entirely on your device</span> and is coming soon — no face ever leaves your phone.</p>
      </div>

      {moments.length > 0 && (
        <>
          <div className="section-head"><div className="eyebrow">Moments</div></div>
          <div className="event-row">
            {moments.slice(0, 12).map((c) => (
              <button className="event" key={c.cover.id} onClick={() => nav(`/albums/${c.cover.id}`)}>
                <div className="ev-cover"><PhotoThumb photo={c.cover} /></div>
                <div className="ev-name">{c.label}</div>
                <div className="ev-meta num">{c.range} · {c.photos.length}</div>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="spacer" />
    </div>
  );
}
