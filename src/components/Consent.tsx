import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useStore } from '../lib/store';
import { useToast } from './Toast';
import { IcShield } from '../lib/icons';
import type { Consent } from '../lib/types';

const Ctx = createContext<{ openConsent: () => void }>({ openConsent: () => {} });
export const useConsentGate = () => useContext(Ctx);

type Key = 'analytics' | 'improve' | 'crash' | 'email';
const ITEMS: { k: Key; t: string; d: string }[] = [
  { k: 'analytics', t: 'Anonymous usage analytics', d: 'Which features you use, so we can improve Tidy. Never your photos.' },
  { k: 'improve', t: "Improve Tidy's suggestions", d: 'Share anonymised signals about your edits so its taste gets smarter.' },
  { k: 'crash', t: 'Crash & diagnostics', d: 'Automatic reports when something goes wrong, so we can fix it faster.' },
  { k: 'email', t: 'Tips & news by email', d: 'Occasional tips and updates sent to your email. Unsubscribe anytime.' },
];

export function ConsentProvider({ children }: { children: ReactNode }) {
  const { ready, consent, saveConsent } = useStore();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Consent>(consent);

  useEffect(() => {
    if (ready && !consent.decided) { setDraft(consent); setOpen(true); }
  }, [ready, consent]);

  const openConsent = useCallback(() => { setDraft(consent); setOpen(true); }, [consent]);

  const toggle = (k: Key) => setDraft((d) => ({ ...d, [k]: !d[k] }));

  const decide = (mode: 'accept' | 'reject' | 'save') => {
    let next: Consent;
    if (mode === 'accept') next = { analytics: true, improve: true, crash: true, email: true, decided: true };
    else if (mode === 'reject') next = { analytics: false, improve: false, crash: false, email: false, decided: true };
    else next = { ...draft, decided: true };
    saveConsent(next);
    setOpen(false);
    if (mode === 'reject') toast('Done — only private, on-device features are used', 'shield');
    else if (mode === 'accept') toast('Thank you — change this anytime in You › Privacy', 'shield');
    else {
      const n = (['analytics', 'improve', 'crash', 'email'] as Key[]).filter((k) => next[k]).length;
      toast(n ? `Saved · sharing ${n} type${n > 1 ? 's' : ''} of data` : 'Saved · nothing shared', 'shield');
    }
  };

  return (
    <Ctx.Provider value={{ openConsent }}>
      {children}
      <div className={'consent' + (open ? '' : ' closed')} role="dialog" aria-modal="true" aria-label="Privacy and data choices">
        <div className="consent-inner">
          <div className="consent-brand">Tidy</div>
          <div className="eyebrow">Welcome · Privacy by design</div>
          <h1 className="title" style={{ fontSize: 30, margin: '8px 0 0' }}>Your photos<br />stay yours.</h1>
          <p className="lede">
            Tidy sorts and tidies your gallery right on your device — your photos, and the faces in them, are never
            uploaded. To keep getting better we'd love your permission to collect a little anonymous data. You're always
            in control.
          </p>
          <div className="consent-note">
            <span className="cn-ic"><IcShield size={20} /></span>
            <p>On-device by default. Photos are analysed locally and never leave your phone — whatever you choose below.</p>
          </div>

          <div className="eyebrow" style={{ display: 'block', margin: '24px 0 10px' }}>Choose what to share</div>
          <div className="cat-list">
            {ITEMS.map((it) => (
              <div className="cat-row pref" key={it.k} style={{ cursor: 'default' }}>
                <span className="pbody"><span className="pt">{it.t}</span><span className="pd">{it.d}</span></span>
                <button
                  className={'switch' + (draft[it.k] ? ' on' : '')}
                  role="switch" aria-checked={draft[it.k]} aria-label={it.t}
                  onClick={() => toggle(it.k)}
                />
              </div>
            ))}
          </div>

          <div className="consent-actions">
            <button className="btn btn-ghost" onClick={() => decide('reject')}>Reject all</button>
            <button className="btn btn-primary" onClick={() => decide('accept')}>Accept all</button>
          </div>
          <button className="btn btn-soft btn-block" style={{ marginTop: 10 }} onClick={() => decide('save')}>Save my choices</button>

          <p className="consent-legal">
            Data controller: <b>Tidy SAS</b>, Paris, France. We follow the EU GDPR and CNIL guidance — you can access,
            export or delete your data, or withdraw consent, at any time. Read our{' '}
            <a className="clink" onClick={(e) => e.preventDefault()} href="#">Privacy Policy</a>. You can change these
            choices later in <b>You › Privacy</b>.
          </p>
        </div>
      </div>
    </Ctx.Provider>
  );
}
