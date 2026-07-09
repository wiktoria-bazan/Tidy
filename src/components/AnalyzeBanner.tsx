import { useStore } from '../lib/store';

export function AnalyzeBanner() {
  const { analyzing } = useStore();
  if (!analyzing.active) return null;
  const pct = analyzing.total ? Math.round((analyzing.done / analyzing.total) * 100) : 0;
  return (
    <div className="progress-banner">
      <div className="spin" />
      <div className="pb-txt">
        {analyzing.stage} · {analyzing.done}/{analyzing.total}
        <div className="pb-bar"><span style={{ width: pct + '%' }} /></div>
      </div>
    </div>
  );
}
