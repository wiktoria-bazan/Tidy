import type { ReactNode } from 'react';

export function Ring({
  size = 120, stroke = 11, value, color = 'var(--gold)', track = 'var(--line)', children,
}: {
  size?: number; stroke?: number; value: number; color?: string; track?: string; children?: ReactNode;
}) {
  const r = size / 2 - stroke;
  const C = 2 * Math.PI * r;
  const d = C * Math.max(0, Math.min(1, value));
  const c = size / 2;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }} className="ring">
      <svg width={size} height={size}>
        <circle cx={c} cy={c} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${d} ${C - d}`} transform={`rotate(-90 ${c} ${c})`} />
      </svg>
      {children && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          {children}
        </div>
      )}
    </div>
  );
}
