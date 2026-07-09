import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { usePickPhotos } from '../lib/usePick';
import { catStats, libraryBytes, reclaimBytes } from '../lib/stats';
import { CATEGORY_LABELS } from '../lib/categorize';
import { fmtSize } from '../lib/format';
import { Ring } from '../components/Ring';
import { PhotoThumb } from '../components/PhotoThumb';
import { IcSparkle, IcImage, IcShield } from '../lib/icons';
import { AnalyzeBanner } from '../components/AnalyzeBanner';

export function Home() {
  const { photos, taste } = useStore();
  const pick = usePickPhotos();
  const nav = useNavigate();

  if (photos.length === 0) {
    return (
      <div className="screen">
        <div className="screen-head">
          <div className="eyebrow">Welcome</div>
          <h1 className="title">Let's tidy<br />your gallery.</h1>
          <p className="lede">Add photos and Tidy will sort them into categories, find duplicates and blurry shots, and learn what you love — all on your device.</p>
        </div>
        <AnalyzeBanner />
        <div className="empty">
          <div className="big"><IcImage size={30} /></div>
          <div className="serif" style={{ fontSize: 22 }}>No photos yet</div>
          <p className="lede" style={{ margin: 0, maxWidth: 300 }}>Import a few photos to see the magic. They stay on your device — nothing is uploaded.</p>
          <button className="btn btn-primary" onClick={pick} style={{ marginTop: 4 }}>Add your photos</button>
          <p className="lede" style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center', margin: 0 }}>
            <IcShield size={14} /> Private &amp; on-device
          </p>
        </div>
      </div>
    );
  }

  const lib = libraryBytes(photos);
  const reclaim = reclaimBytes(photos);
  const stats = catStats(photos).filter((s) => s.count > 0).sort((a, b) => b.bytes - a.bytes);
  const top = stats.slice(0, 4);
  const newest = photos.slice(0, 1)[0];

  return (
    <div className="screen">
      <div className="screen-head">
        <div className="greet-row">
          <div>
            <div className="eyebrow">Good to see you</div>
            <h1 className="title">Let's tidy up.</h1>
          </div>
          <div className="avatar-sm">A</div>
        </div>
      </div>

      <AnalyzeBanner />

      <div className="card reclaim-card">
        <div className="reclaim-top" />
        <div className="reclaim-flex">
          <Ring size={128} stroke={11} value={lib ? reclaim / lib : 0}>
            <span className="serif num" style={{ fontSize: 21, color: 'var(--ink)' }}>{fmtSize(lib).split(' ')[0]}</span>
            <span style={{ fontSize: 10, letterSpacing: 1, color: 'var(--muted)' }}>{fmtSize(lib).split(' ')[1]} · {photos.length}</span>
          </Ring>
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>Ready to reclaim</div>
            <div><span className="reclaim-num num">{fmtSize(reclaim).split(' ')[0]}</span><span className="reclaim-unit"> {fmtSize(reclaim).split(' ')[1] || 'MB'}</span></div>
            <div className="storage-legend">
              <div className="leg"><span className="dot" style={{ background: 'var(--ink-soft)' }} />In your library</div>
              <div className="leg"><span className="dot" style={{ background: 'var(--gold)' }} />Suggested to clear</div>
            </div>
          </div>
        </div>
        <div className="spacer" />
        <button className="btn btn-primary btn-block" onClick={() => nav('/clean')}>Start tidying</button>
      </div>

      {top.length > 0 && (
        <>
          <div className="section-head">
            <div className="eyebrow">Worth a look</div>
            <button className="link" onClick={() => nav('/clean')}>All categories</button>
          </div>
          <div className="hstrip">
            {top.map((s) => {
              const cover = photos.find((p) => p.id === s.ids[0]);
              return (
                <button className="cat-card" key={s.id} onClick={() => nav(`/clean/${s.id}`)}>
                  <div className="mini">{cover && <PhotoThumb photo={cover} />}</div>
                  <div className="cc-name">{CATEGORY_LABELS[s.id].name}</div>
                  <div className="cc-meta num">{s.count} · {fmtSize(s.bytes)}</div>
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="section-head"><div className="eyebrow">On-device learning</div></div>
      <div className="card insight">
        <div className="spark"><IcSparkle size={18} /></div>
        <p>
          {taste.keep.length
            ? <>You tend to keep <span className="k">{taste.keep.slice(0, 3).join(', ')}</span>. Tidy surfaces the rest first and leaves your keepers alone.</>
            : <>Everything is analysed <span className="k">right on your phone</span>. Keep or clear a few in the Gallery and Tidy starts learning your taste.</>}
        </p>
      </div>

      {newest && (
        <>
          <div className="section-head">
            <div className="eyebrow">Recently added</div>
            <button className="link" onClick={() => nav('/albums')}>All albums</button>
          </div>
          <button className="feature" onClick={() => nav('/albums')}>
            <div className="fcov"><PhotoThumb photo={newest} /></div>
            <div className="fcap">
              <div className="ft">Your latest moments</div>
              <div className="fm num">{photos.length} photos · sorted for you</div>
            </div>
          </button>
        </>
      )}
      <div className="spacer" />
    </div>
  );
}
