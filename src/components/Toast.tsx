import { createContext, useContext, useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { IcSparkle, IcTrash, IcShield } from '../lib/icons';

type ToastIcon = 'sparkle' | 'trash' | 'shield';
interface ToastCtx { toast: (msg: ReactNode, icon?: ToastIcon) => void }
const Ctx = createContext<ToastCtx | null>(null);
export const useToast = () => useContext(Ctx)!;

const ICONS = { sparkle: IcSparkle, trash: IcTrash, shield: IcShield };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ReactNode>(null);
  const [icon, setIcon] = useState<ToastIcon>('sparkle');
  const [show, setShow] = useState(false);
  const timer = useRef<number>(0);

  const toast = useCallback((m: ReactNode, ic: ToastIcon = 'sparkle') => {
    setMsg(m); setIcon(ic); setShow(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShow(false), 2600);
  }, []);

  const Ic = ICONS[icon];
  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className={'toast' + (show ? ' show' : '')} role="status" aria-live="polite">
        <div className="toast-inner">
          <span className="tk"><Ic size={16} /></span>
          <span>{msg}</span>
        </div>
      </div>
    </Ctx.Provider>
  );
}
