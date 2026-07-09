import { useStore } from '../lib/store';
import { useToast } from '../components/Toast';
import { useConsentGate } from '../components/Consent';
import { Ring } from '../components/Ring';
import { libraryBytes } from '../lib/stats';
import { fmtSize } from '../lib/format';
import { IcSun, IcMoon } from '../lib/icons';
import type { Prefs } from '../lib/types';

const PREF_ROWS: { k: keyof Prefs; t: string; d: string }[] = [
  { k: 'autosuggest', t: 'Suggest photos to clear', d: 'Pre-select likely clutter, so you just confirm' },
  { k: 'protect', t: 'Protect people & favourites', d: 'Never suggest removing faces you love' },
  { k: 'weekly', t: 'Gentle weekly tidy', d: 'A soft reminder each Sunday morning' },
  { k: 'videos', t: 'Auto-flag large videos', d: 'Surface clips over 200 MB first' },
];

function toggleTheme() {
  const el = document.documentElement;
  const cur = el.dataset.theme;
  el.dataset.theme = cur === 'dark' ? 'light' : 'dark';
}

export function You() {
  const { photos, taste, prefs, savePrefs, resetLearning, wipeAll } = useStore();
  const { toast } = useToast();
  const { openConsent } = useConsentGate();
  const isDark = document.documentElement.dataset.theme === 'dark';

  return (
    <div className="screen">
      <div className="screen-head">
        <div className="greet-row">
          <div>
            <div className="eyebrow">Your taste, learned</div>
            <h1 className="title">Getting to<br />know you.</h1>
          </div>
          <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">{isDark ? <IcSun size={18} /> : <IcMoon size={18} />}</button>
        </div>
        <p className="lede">Every keep and clear teaches Tidy your eye — all on your device. The more you tidy, the better its suggestions.</p>
      </div>

      <div className="card confidence">
        <Ring size={104} stroke={8} value={taste.confidence / 100}>
          <span className="conf-num"><span className="num">{taste.confidence}</span><span style={{ fontFamily: 'var(--serif)', fontSize: 18, color: 'var(--gold)' }}>%</span></span>
        </Ring>
        <div>
          <div className="serif" style={{ fontSize: 19, marginBottom: 2 }}>{taste.confidence < 50 ? 'Still learning' : 'Confident in your taste'}</div>
          <p className="lede" style={{ margin: 0 }}>React to a few suggestions in the Gallery — swipe to keep or love — and this sharpens.</p>
        </div>
      </div>
      <div className="spacer" />

      <div className="card taste-block keep">
        <h3>You tend to keep</h3>
        {taste.keep.length ? (
          <div className="tags">{taste.keep.map((t) => <span className="tag keep" key={t}>{t}</span>)}</div>
        ) : <p className="lede" style={{ margin: '10px 0 0' }}>Nothing yet — love a few photos in the Gallery.</p>}
      </div>
      {taste.rm.length > 0 && (
        <>
          <div className="spacer" />
          <div className="card taste-block rm">
            <h3>You usually clear</h3>
            <div className="tags">{taste.rm.map((t) => <span className="tag rm" key={t}>{t}</span>)}</div>
          </div>
        </>
      )}

      <div className="section-head"><div className="eyebrow">Your library</div></div>
      <div className="stat-grid">
        <div className="stat"><div className="sv num">{photos.length.toLocaleString()}</div><div className="sl">Photos</div></div>
        <div className="stat"><div className="sv num">{fmtSize(libraryBytes(photos)).split(' ')[0]}</div><div className="sl">{fmtSize(libraryBytes(photos)).split(' ')[1] || 'MB'} stored</div></div>
        <div className="stat"><div className="sv num">{taste.confidence}</div><div className="sl">% taste</div></div>
      </div>

      <div className="section-head"><div className="eyebrow">How Tidy helps</div></div>
      <div className="cat-list">
        {PREF_ROWS.map((r) => (
          <div className="cat-row pref" key={r.k} style={{ cursor: 'default' }}>
            <span className="pbody"><span className="pt">{r.t}</span><span className="pd">{r.d}</span></span>
            <button className={'switch' + (prefs[r.k] ? ' on' : '')} role="switch" aria-checked={prefs[r.k]} aria-label={r.t} onClick={() => savePrefs({ [r.k]: !prefs[r.k] })} />
          </div>
        ))}
      </div>

      <div className="spacer" />
      <button className="btn btn-ghost btn-block" onClick={openConsent}>Manage data &amp; privacy</button>
      <div className="spacer" />
      <button className="btn btn-ghost btn-block" onClick={() => { resetLearning(); toast('Learning reset — we\'ll start fresh.'); }}>Reset what Tidy has learned</button>
      <div className="spacer" />
      <button className="btn btn-ghost btn-block" style={{ color: 'var(--del)' }} onClick={() => { if (confirm('Remove all imported photos and data from this device?')) { void wipeAll(); toast('Everything cleared from this device', 'shield'); } }}>Erase all Tidy data</button>
      <div className="spacer" />
      <p className="lede" style={{ textAlign: 'center' }}>Everything Tidy learns stays on your phone.</p>
      <div className="spacer" />
    </div>
  );
}
