import { useRef, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { PhotoThumb } from '../components/PhotoThumb';
import { PhotoEditor } from '../components/PhotoEditor';
import { IcClose, IcTrash, IcHeart, IcCheck, IcSparkle, IcUndo, IcWand } from '../lib/icons';
import type { PhotoMeta } from '../lib/types';

type Action = 'keep' | 'remove' | 'love';
interface HistItem { action: Action; photo: PhotoMeta }

const DUR = 380; // exit-animation duration (ms)
const TH = 88; // swipe commit threshold (px)

// Where a card flies when an action is committed.
function exitStyle(action: Action): { transform: string; opacity: string } {
  if (action === 'love') return { transform: 'translate(0,-640px) scale(0.92)', opacity: '0' };
  const dir = action === 'remove' ? -1 : 1;
  return { transform: `translate(${dir * 620}px, 26px) rotate(${dir * 14}deg)`, opacity: '0' };
}

export function Swipe() {
  const { photos, removeIds, learn, isReviewed, markReviewed, unmarkReviewed } = useStore();
  const nav = useNavigate();
  // exclude photos already swiped earlier this session; a fresh app open clears that set
  const [deck] = useState<PhotoMeta[]>(() =>
    photos.filter((p) => !isReviewed(p.id)).sort((a, b) => b.blurScore - a.blurScore),
  );
  const [idx, setIdx] = useState(0);
  const [exiting, setExiting] = useState<Action | null>(null);
  const [editing, setEditing] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, sx: 0, sy: 0, moved: false });
  const busy = useRef(false);
  const history = useRef<HistItem[]>([]);
  const rewind = useRef<Action | null>(null);
  const committed = useRef(false);

  const current = deck[idx];
  const done = idx >= deck.length;

  // Commit the session's deferred deletions + learning exactly once (on finish / leave).
  const commit = useCallback(() => {
    if (committed.current) return;
    committed.current = true;
    const hist = history.current;
    const rm = hist.filter((h) => h.action === 'remove').map((h) => h.photo.id);
    if (rm.length) void removeIds(rm);
    hist.forEach((h) => {
      if (h.action === 'keep') learn('keep', h.photo.vibe ? [h.photo.vibe] : [], h.photo.embedding);
      else if (h.action === 'love') learn('keep', h.photo.vibe ? [h.photo.vibe, 'loved'] : ['loved'], h.photo.embedding);
    });
  }, [removeIds, learn]);

  useEffect(() => { if (done) commit(); }, [done, commit]);
  useEffect(() => () => commit(), [commit]); // safety on unmount

  const leave = () => { commit(); nav('/gallery'); };

  // Play the returning card back in after an undo.
  useEffect(() => {
    const action = rewind.current;
    if (action === null || !cardRef.current) return;
    rewind.current = null;
    const card = cardRef.current;
    const from = exitStyle(action);
    card.style.transition = 'none';
    card.style.transform = from.transform;
    card.style.opacity = '0';
    requestAnimationFrame(() => {
      card.style.transition = `transform ${DUR}ms cubic-bezier(.22,.61,.36,1), opacity ${DUR}ms ease`;
      card.style.transform = 'translate(0,0) rotate(0)';
      card.style.opacity = '1';
    });
  }, [idx]);

  const advance = (action: Action) => {
    if (busy.current || !current || editing) return;
    busy.current = true;
    setExiting(action); // state-driven exit → survives any re-render, no flash
    markReviewed(current.id); // don't resurface this photo later in the same session
    window.setTimeout(() => {
      history.current.push({ action, photo: current });
      setExiting(null);
      setIdx((i) => i + 1);
      busy.current = false;
    }, DUR);
  };

  const undo = () => {
    if (busy.current || idx === 0 || editing) return;
    const last = history.current.pop();
    if (!last) return;
    unmarkReviewed(last.photo.id); // undo makes it eligible again
    rewind.current = last.action;
    setIdx((i) => i - 1);
  };

  const openEditor = () => { if (!busy.current && current) setEditing(true); };

  // ---- drag (imperative for smoothness; commit switches to state-driven exit) ----
  const setHints = (dx: number, dy: number) => {
    const h = cardRef.current?.querySelector<HTMLElement>('.sc-hints');
    if (!h) return;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    (h.querySelector('.hint.keep') as HTMLElement).style.opacity = String(dx > 0 && ax > ay ? Math.min(1, dx / 90) : 0);
    (h.querySelector('.hint.del') as HTMLElement).style.opacity = String(dx < 0 && ax > ay ? Math.min(1, -dx / 90) : 0);
    (h.querySelector('.hint.edit') as HTMLElement).style.opacity = String(dy > 0 && ay > ax ? Math.min(1, dy / 90) : 0);
  };

  const onDown = (e: React.PointerEvent) => {
    if (busy.current) return;
    drag.current = { on: true, sx: e.clientX, sy: e.clientY, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    if (cardRef.current) cardRef.current.style.transition = 'none';
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current.on || !cardRef.current) return;
    const dx = e.clientX - drag.current.sx;
    const dy = e.clientY - drag.current.sy;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.current.moved = true;
    // bias toward the dominant axis so left/right vs down reads cleanly
    cardRef.current.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.045}deg)`;
    setHints(dx, dy);
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drag.current.on) return;
    drag.current.on = false;
    const dx = e.clientX - drag.current.sx;
    const dy = e.clientY - drag.current.sy;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const card = cardRef.current;
    if (dy > TH && ay > ax) { snapBack(); openEditor(); return; }
    if (dx > TH && ax > ay) { advance('keep'); return; }
    if (dx < -TH && ax > ay) { advance('remove'); return; }
    snapBack();
    function snapBack() {
      if (!card) return;
      card.style.transition = `transform ${DUR}ms cubic-bezier(.22,.61,.36,1)`;
      card.style.transform = 'translate(0,0) rotate(0)';
      setHints(0, 0);
    }
  };

  const stats = {
    kept: history.current.filter((h) => h.action === 'keep').length,
    removed: history.current.filter((h) => h.action === 'remove').length,
    loved: history.current.filter((h) => h.action === 'love').length,
  };

  return (
    <div className="screen swipe-screen">
      <div className="sheet-head" style={{ position: 'static' }}>
        <button className="icon-btn" onClick={leave} aria-label="Close"><IcClose size={20} /></button>
        <div style={{ flex: '1 1 auto', textAlign: 'center' }}>
          <div className="eyebrow num">{Math.min(idx + 1, deck.length)} of {deck.length}</div>
        </div>
        <button className="icon-btn" onClick={undo} disabled={idx === 0} aria-label="Undo"><IcUndo size={20} /></button>
      </div>

      {done ? (
        <div className="swipe-done">
          <div className="big"><IcSparkle size={22} /></div>
          <div className="serif" style={{ fontSize: 24 }}>A lovely edit</div>
          <div className="done-stats">
            <div><div className="ds-v num">{stats.kept}</div><div className="ds-l">Kept</div></div>
            <div><div className="ds-v num">{stats.removed}</div><div className="ds-l">Removed</div></div>
            <div><div className="ds-v num">{stats.loved}</div><div className="ds-l">Loved</div></div>
          </div>
          <button className="btn btn-primary btn-block" style={{ maxWidth: 260 }} onClick={leave}>Back to gallery</button>
        </div>
      ) : (
        <>
          <div className="swipe-stage">
            <div className="swipe-stack">
              {deck.slice(idx, idx + 2).reverse().map((p, i, arr) => {
                const isTop = i === arr.length - 1;
                const style: React.CSSProperties = { zIndex: i };
                if (!isTop) { style.transform = 'translateY(12px) scale(0.95)'; style.opacity = 0.7; }
                else if (exiting) {
                  const ex = exitStyle(exiting);
                  style.transition = `transform ${DUR}ms cubic-bezier(.22,.61,.36,1), opacity ${DUR}ms ease`;
                  style.transform = ex.transform;
                  style.opacity = Number(ex.opacity);
                }
                return (
                  <div
                    key={p.id}
                    ref={isTop ? cardRef : undefined}
                    className="swipe-card"
                    style={style}
                    onPointerDown={isTop ? onDown : undefined}
                    onPointerMove={isTop ? onMove : undefined}
                    onPointerUp={isTop ? onUp : undefined}
                    onPointerCancel={isTop ? onUp : undefined}
                  >
                    <div className="sc-photo"><PhotoThumb photo={p} /></div>
                    {isTop && (
                      <div className="sc-hints">
                        <span className="hint keep">Keep</span>
                        <span className="hint del">Remove</span>
                        <span className="hint edit">Edit</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="swipe-actions">
            <button className="sbtn del" onClick={() => advance('remove')} aria-label="Remove"><IcTrash size={24} /></button>
            <button className="sbtn edit" onClick={openEditor} aria-label="Edit"><IcWand size={22} /></button>
            <button className="sbtn love" onClick={() => advance('love')} aria-label="Love"><IcHeart size={28} /></button>
            <button className="sbtn keep" onClick={() => advance('keep')} aria-label="Keep"><IcCheck size={26} /></button>
          </div>
          <div className="swipe-help">Swipe left to remove · right to keep · down to edit · tap ♥ to love</div>
        </>
      )}

      {editing && current && <PhotoEditor photo={current} onClose={() => setEditing(false)} />}
    </div>
  );
}
