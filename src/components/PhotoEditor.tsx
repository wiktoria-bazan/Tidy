import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore } from '../lib/store';
import { getPhotoBlob, getPhotoThumb } from '../lib/db';
import {
  FILTERS, ASPECTS, DEFAULT_EDIT, isEdited, renderEdit, canvasToBlob, recommend,
  type EditState, type Suggestion,
} from '../lib/edit';
import { IcClose, IcSliders, IcCrop, IcSparkle, IcWand } from '../lib/icons';
import type { PhotoMeta } from '../lib/types';

type Tab = 'filter' | 'crop' | 'ai';

export function PhotoEditor({ photo, onClose }: { photo: PhotoMeta; onClose: () => void }) {
  const { updatePhotoImage } = useStore();
  const [src, setSrc] = useState<ImageBitmap | null>(null);
  const [edit, setEdit] = useState<EditState>(DEFAULT_EDIT);
  const [tab, setTab] = useState<Tab>('filter');
  const [tip, setTip] = useState<Suggestion | null>(null);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // load the sharpest source we have (full-res blob, else the thumbnail)
  useEffect(() => {
    let alive = true;
    let bmp: ImageBitmap | null = null;
    (async () => {
      const blob = (await getPhotoBlob(photo.id)) || (await getPhotoThumb(photo.id));
      if (!blob || !alive) return;
      bmp = await createImageBitmap(blob);
      if (!alive) { bmp.close(); return; }
      setSrc(bmp);
      setTip(recommend(bmp));
    })();
    return () => { alive = false; if (bmp) bmp.close(); };
  }, [photo.id]);

  // WYSIWYG preview — the same renderer used for export, sized to the stage
  const draw = useCallback(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap || !src) return;
    const max = Math.round(Math.min(wrap.clientWidth, wrap.clientHeight) * (window.devicePixelRatio || 1));
    const rendered = renderEdit(src, edit, Math.max(320, max));
    canvas.width = rendered.width;
    canvas.height = rendered.height;
    canvas.getContext('2d')!.drawImage(rendered, 0, 0);
  }, [src, edit]);

  useEffect(() => { draw(); }, [draw]);

  const applyTip = () => { if (tip) setEdit((e) => ({ ...e, ...tip.apply })); };

  const save = async () => {
    if (!src || saving) return;
    if (!isEdited(edit)) { onClose(); return; }
    setSaving(true);
    try {
      const full = renderEdit(src, edit, 2048);
      const blob = await canvasToBlob(full, 0.9);
      await updatePhotoImage(photo.id, blob);
      onClose();
    } catch (err) {
      console.warn('edit save failed', err);
      setSaving(false);
    }
  };

  return (
    <div className="editor">
      <div className="editor-head">
        <button className="icon-btn" onClick={onClose} aria-label="Cancel"><IcClose size={20} /></button>
        <div className="serif" style={{ fontSize: 18 }}>Edit</div>
        <button className="ed-save" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </div>

      <div className="editor-stage" ref={wrapRef}>
        {src ? <canvas ref={canvasRef} className="editor-canvas" /> : <div className="ed-loading">Loading…</div>}
      </div>

      <div className="editor-panel">
        {tab === 'filter' && (
          <div className="ed-row">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={'ed-chip' + (edit.filter === f.key ? ' on' : '')}
                onClick={() => setEdit((e) => ({ ...e, filter: f.key }))}
              >
                <span className="ed-chip-sw" style={{ filter: f.css === 'none' ? undefined : f.css }} />
                <span className="ed-chip-l">{f.label}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'crop' && (
          <div className="ed-row">
            {ASPECTS.map((a) => (
              <button
                key={a.key}
                className={'ed-crop' + (edit.aspect === a.key ? ' on' : '')}
                onClick={() => setEdit((e) => ({ ...e, aspect: a.key }))}
              >{a.label}</button>
            ))}
            <button className="ed-crop" onClick={() => setEdit((e) => ({ ...e, rotate: e.rotate + 90 }))}>Rotate 90°</button>
          </div>
        )}

        {tab === 'ai' && (
          <div className="ed-ai">
            {tip ? (
              <>
                <div className="ed-ai-ic"><IcSparkle size={18} /></div>
                <div className="ed-ai-txt">
                  <div className="ed-ai-t">{tip.title}</div>
                  <div className="ed-ai-d">{tip.detail}</div>
                </div>
                <button className="ed-ai-apply" onClick={applyTip}><IcWand size={16} /> Apply</button>
              </>
            ) : <div className="ed-ai-d" style={{ padding: 8 }}>Reading the photo…</div>}
          </div>
        )}
      </div>

      <div className="editor-tabs">
        <button className={'ed-tab' + (tab === 'filter' ? ' on' : '')} onClick={() => setTab('filter')}><IcSliders size={20} /><span>Filter</span></button>
        <button className={'ed-tab' + (tab === 'crop' ? ' on' : '')} onClick={() => setTab('crop')}><IcCrop size={20} /><span>Crop</span></button>
        <button className={'ed-tab' + (tab === 'ai' ? ' on' : '')} onClick={() => setTab('ai')}><IcSparkle size={20} /><span>AI</span></button>
      </div>
    </div>
  );
}
