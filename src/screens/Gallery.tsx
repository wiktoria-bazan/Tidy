import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { usePickPhotos } from '../lib/usePick';
import { catStats } from '../lib/stats';
import { PhotoThumb } from '../components/PhotoThumb';
import { AnalyzeBanner } from '../components/AnalyzeBanner';
import { IcWand, IcChevron, IcImage, IcHeart } from '../lib/icons';

export function Gallery() {
  const { photos } = useStore();
  const pick = usePickPhotos();
  const nav = useNavigate();
  const [vibe, setVibe] = useState<string>('All');

  const vibes = useMemo(() => {
    const set = new Set<string>();
    photos.forEach((p) => p.vibe && set.add(p.vibe));
    return ['All', ...[...set].sort()];
  }, [photos]);

  const shown = useMemo(() => {
    const base = vibe === 'All' ? photos : photos.filter((p) => p.vibe === vibe);
    // loveliest first: sharpest, then newest
    return [...base].sort((a, b) => b.blurScore - a.blurScore).slice(0, 40);
  }, [photos, vibe]);

  const stats = catStats(photos);
  const dup = stats.find((s) => s.id === 'duplicates')!;
  const blur = stats.find((s) => s.id === 'blurry')!;
  const suggestion =
    dup.count > 0 ? { title: `${dup.count} near-duplicate${dup.count > 1 ? 's' : ''}`, body: 'Keep the sharpest of each set and let the extras go.', to: '/clean/duplicates', cta: 'Review duplicates' }
    : blur.count > 0 ? { title: `${blur.count} blurry shot${blur.count > 1 ? 's' : ''}`, body: 'Out-of-focus frames you can probably clear.', to: '/clean/blurry', cta: 'Review blurry' }
    : null;

  if (photos.length === 0) {
    return (
      <div className="screen">
        <div className="screen-head">
          <div className="eyebrow" style={{ color: 'var(--rose)' }}>Aesthetic gallery</div>
          <h1 className="title">Curated to<br />your taste.</h1>
        </div>
        <div className="empty">
          <div className="big"><IcImage size={30} /></div>
          <p className="lede" style={{ margin: 0 }}>Add photos to see your gallery, sorted by mood.</p>
          <button className="btn btn-primary" onClick={pick}>Add photos</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="screen-head">
        <div className="eyebrow" style={{ color: 'var(--rose)' }}>Aesthetic gallery</div>
        <h1 className="title">Curated to<br />your taste.</h1>
        <p className="lede">Pick a mood and Tidy pulls your loveliest shots — with gentle notes on what to keep, polish, or let go.</p>
      </div>

      <AnalyzeBanner />

      {vibes.length > 1 && (
        <div className="vibes">
          {vibes.map((v) => (
            <button key={v} className={'chip' + (v === vibe ? ' on' : '')} onClick={() => setVibe(v)}>
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      )}

      <button className="swipe-cta" onClick={() => nav('/gallery/swipe')}>
        <span className="cta-ic"><IcWand size={24} /></span>
        <span className="cta-txt"><span className="cta-t">Swipe to tidy</span><span className="cta-d">Keep, remove, or love — one photo at a time</span></span>
        <span className="chev"><IcChevron size={18} /></span>
      </button>

      {suggestion && (
        <>
          <div className="section-head"><div className="eyebrow">A suggestion</div></div>
          <div className="card suggest">
            <div className="sg-body">
              <div style={{ marginBottom: 8 }}><span className="pill pill-rose">Tidy noticed</span></div>
              <h3>{suggestion.title}</h3>
              <p>{suggestion.body}</p>
              <div className="sg-actions"><button className="btn btn-primary" onClick={() => nav(suggestion.to)}>{suggestion.cta}</button></div>
            </div>
          </div>
        </>
      )}

      <div className="section-head"><div className="eyebrow">{shown.length} photos · {vibe}</div></div>
      <div className="masonry">
        {shown.map((p) => (
          <div className="mitem" key={p.id}>
            <PhotoThumb photo={p} />
            {p.categories.length === 0 && <span className="heart"><IcHeart size={18} /></span>}
          </div>
        ))}
      </div>
      <div className="spacer" />
    </div>
  );
}
