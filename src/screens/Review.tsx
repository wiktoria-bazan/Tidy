import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { useToast } from '../components/Toast';
import { categoryPhotos } from '../lib/stats';
import { CATEGORY_LABELS, CATEGORY_ORDER } from '../lib/categorize';
import { fmtSize } from '../lib/format';
import { PhotoThumb } from '../components/PhotoThumb';
import { IcClose, IcCheck, IcSparkle } from '../lib/icons';
import type { CategoryId, PhotoMeta } from '../lib/types';

export function Review() {
  const { cat } = useParams<{ cat: string }>();
  const { photos, removeIds } = useStore();
  const { toast } = useToast();
  const nav = useNavigate();
  const valid = CATEGORY_ORDER.includes(cat as CategoryId);
  const categoryId = cat as CategoryId;

  const items = useMemo(
    () => (valid ? categoryPhotos(photos, categoryId) : []),
    [photos, categoryId, valid],
  );

  // pre-select the removable ones (non-best of dup/similar sets; all others)
  const [sel, setSel] = useState<Set<string>>(() => {
    const s = new Set<string>();
    for (const p of items) {
      const inGroup = p.dupGroup !== undefined || p.similarGroup !== undefined;
      if (inGroup ? !p.bestInGroup : cat === 'screenshots' || cat === 'duplicates') s.add(p.id);
    }
    return s;
  });

  if (!valid) { nav('/clean'); return null; }
  const label = CATEGORY_LABELS[categoryId];

  const toggle = (id: string) => setSel((prev) => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });
  const allSel = items.length > 0 && items.every((p) => sel.has(p.id));
  const selectAll = () => setSel(allSel ? new Set() : new Set(items.map((p) => p.id)));

  const selBytes = items.filter((p) => sel.has(p.id)).reduce((s, p) => s + p.size, 0);

  const doRemove = async () => {
    const ids = [...sel];
    if (!ids.length) return;
    await removeIds(ids);
    toast(<span><b>{fmtSize(selBytes)}</b> freed · {ids.length} removed</span>, 'trash');
    setSel(new Set());
  };

  const badgeFor = (p: PhotoMeta) =>
    p.bestInGroup && (p.dupGroup !== undefined || p.similarGroup !== undefined)
      ? (p.dupGroup !== undefined ? 'Keep' : 'Best')
      : undefined;

  return (
    <div className="screen">
      <div className="sheet-head">
        <button className="icon-btn" onClick={() => nav('/clean')} aria-label="Back"><IcClose size={20} /></button>
        <div style={{ flex: '1 1 auto' }}>
          <div className="eyebrow" style={{ fontSize: 10 }}>{items.length} items</div>
          <div className="serif" style={{ fontSize: 19, lineHeight: 1 }}>{label.name}</div>
        </div>
        {items.length > 0 && <button className="chip" onClick={selectAll}>{allSel ? 'Deselect' : 'Select all'}</button>}
      </div>

      {items.length === 0 ? (
        <div className="cleared">
          <div className="big"><IcSparkle size={22} /></div>
          <div className="serif" style={{ fontSize: 22 }}>All tidy here</div>
          <p className="lede" style={{ margin: 0 }}>You cleared {label.name.toLowerCase()}. That felt good, didn't it?</p>
          <button className="btn btn-ghost" onClick={() => nav('/clean')}>Back to categories</button>
        </div>
      ) : (
        <>
          <p className="lede" style={{ margin: '2px 4px 14px' }}>{label.desc}. Selected photos are removed only when you tap Remove.</p>
          <div className="grid3">
            {items.map((p) => (
              <div className={'tile' + (sel.has(p.id) ? ' sel' : '')} key={p.id} onClick={() => toggle(p.id)}>
                <div className="check"><IcCheck size={12} /></div>
                <PhotoThumb photo={p} badge={badgeFor(p)} />
              </div>
            ))}
          </div>
          <div className="spacer" /><div className="spacer" />
        </>
      )}

      <div className={'review-bar' + (sel.size > 0 ? ' show' : '')}>
        <div className="review-bar-inner">
          <div className="rb-text"><b className="num">{sel.size}</b> selected · <span className="num">{fmtSize(selBytes)}</span></div>
          <button className="btn btn-danger" onClick={doRemove} style={{ padding: '11px 16px' }}>Remove</button>
        </div>
      </div>
    </div>
  );
}
