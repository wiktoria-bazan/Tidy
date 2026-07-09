import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { usePickPhotos } from '../lib/usePick';
import { catStats, reclaimBytes } from '../lib/stats';
import { CATEGORY_LABELS } from '../lib/categorize';
import { fmtSize } from '../lib/format';
import { catIcon, IcChevron, IcImage } from '../lib/icons';
import { AnalyzeBanner } from '../components/AnalyzeBanner';
import type { CategoryId } from '../lib/types';

const CAT_COLOR: Record<CategoryId, string> = {
  screenshots: '#8a6fb0',
  duplicates: 'var(--gold)',
  similar: 'var(--rose)',
  blurry: '#7f93a6',
  videos: 'var(--del)',
  receipts: 'var(--keep)',
};

export function Clean() {
  const { photos } = useStore();
  const pick = usePickPhotos();
  const nav = useNavigate();
  const stats = catStats(photos);
  const withItems = stats.filter((s) => s.count > 0);
  const totalBytes = withItems.reduce((s, c) => s + c.bytes, 0);
  const reclaim = reclaimBytes(photos);

  return (
    <div className="screen">
      <div className="screen-head">
        <div className="eyebrow">Clean up</div>
        <h1 className="title">Ways to free<br />up space.</h1>
        <p className="lede">Tidy grouped your library so you can review a whole type at once — nothing is deleted until you say so.</p>
      </div>

      <AnalyzeBanner />

      {photos.length === 0 ? (
        <div className="empty">
          <div className="big"><IcImage size={30} /></div>
          <div className="serif" style={{ fontSize: 20 }}>Nothing to clean yet</div>
          <button className="btn btn-primary" onClick={pick}>Add photos</button>
        </div>
      ) : withItems.length === 0 ? (
        <div className="empty">
          <div className="serif" style={{ fontSize: 20 }}>All tidy ✦</div>
          <p className="lede" style={{ margin: 0 }}>No duplicates, screenshots or blurry shots found. Beautiful library.</p>
        </div>
      ) : (
        <>
          <div className="card card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div className="eyebrow" style={{ color: 'var(--muted)' }}>Reclaimable now</div>
              <div className="serif num" style={{ fontSize: 22, color: 'var(--gold)' }}>{fmtSize(reclaim)}</div>
            </div>
            <div className="storagebar" role="img" aria-label="Storage by category">
              {withItems.map((s) => (
                <span key={s.id} style={{ width: `${(s.bytes / totalBytes) * 100}%`, background: CAT_COLOR[s.id] }} />
              ))}
            </div>
          </div>
          <div className="spacer" />
          <div className="cat-list">
            {withItems.map((s) => {
              const Ic = catIcon[s.id];
              return (
                <button className="cat-row" key={s.id} onClick={() => nav(`/clean/${s.id}`)}>
                  <span className="ci"><Ic size={20} /></span>
                  <span className="cbody">
                    <span className="cname">{CATEGORY_LABELS[s.id].name}</span>
                    <span className="cdesc">{CATEGORY_LABELS[s.id].desc}</span>
                  </span>
                  <span className="cmeta">
                    <span className="csize num">{fmtSize(s.bytes)}</span>
                    <span className="ccount num">{s.count} items</span>
                  </span>
                  <span className="chev"><IcChevron size={18} /></span>
                </button>
              );
            })}
          </div>
          <div className="spacer" />
          <p className="lede" style={{ textAlign: 'center', padding: '0 20px' }}>Protected: favourites and everyone in your People albums.</p>
        </>
      )}
    </div>
  );
}
