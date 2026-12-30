import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import { Celebrate, type CelebrateInfo } from '../components/Celebrate';
import { success } from '../lib/haptics';

export type ToastKind = 'ok' | 'err' | 'warn' | 'info';
type Toast = { id: number; text: string; kind: ToastKind; ms: number };
interface UiCtx { toast: (text: string, kind?: ToastKind) => void; celebrate: (c: CelebrateInfo) => void }
const Ctx = createContext<UiCtx | null>(null);

const TONE = {
  ok: { Icon: CheckCircle2, bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300', bar: 'bg-emerald-400' },
  err: { Icon: XCircle, bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-300', bar: 'bg-rose-400' },
  warn: { Icon: AlertTriangle, bg: 'bg-amber-500/15 text-amber-600 dark:text-amber-300', bar: 'bg-amber-400' },
  info: { Icon: Info, bg: 'bg-brand-500/10 text-brand-600 dark:text-brand-300', bar: 'bg-brand-400' },
} as const;

export function UiProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const [queue, setQueue] = useState<CelebrateInfo[]>([]);
  const celebrate = useCallback((c: CelebrateInfo) => { success(); setQueue((q) => [...q, c]); }, []);
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);
  const toast = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random();
    const ms = kind === 'err' || kind === 'warn' ? 4500 : 2600;
    setItems((a) => [...a.filter((t) => t.text !== text).slice(-2), { id, text, kind, ms }]);
    setTimeout(() => setItems((a) => a.filter((t) => t.id !== id)), ms);
  }, []);
  const dismiss = (id: number) => setItems((a) => a.filter((t) => t.id !== id));
  return (
    <Ctx.Provider value={{ toast, celebrate }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[max(.75rem,env(safe-area-inset-top))] z-[96] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {items.map((t) => {
          const st = TONE[t.kind];
          return (
            <button key={t.id} type="button" onClick={() => dismiss(t.id)} className="pointer-events-auto relative flex w-full max-w-sm animate-toast items-center gap-3 overflow-hidden rounded-2xl border border-black/5 bg-white/95 py-3 pl-3 pr-4 text-left text-sm font-medium text-neutral-800 shadow-[0_18px_40px_-18px_rgb(0_0_0/.45)] dark:border-white/10 dark:bg-ink-800/95 dark:text-white">
              <span className={`relative grid h-9 w-9 flex-none place-items-center rounded-full ${st.bg}`}>
                {t.kind === 'ok' ? (<>
                  <span className="absolute inset-0 animate-ping-once rounded-full bg-emerald-400/40" />
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" className="animate-draw" style={{ strokeDasharray: 24, strokeDashoffset: 24 }} /></svg>
                </>) : <st.Icon size={19} />}
              </span>
              <span className="min-w-0 flex-1">{t.text}</span>
              <span className={`absolute bottom-0 left-0 h-[3px] animate-drain ${st.bar}`} style={{ animationDuration: `${t.ms}ms` }} />
            </button>
          );
        })}
      </div>
      {queue[0] && <Celebrate key={queue[0].title + (queue[0].text ?? "")} info={queue[0]} onDone={next} />}
    </Ctx.Provider>
  );
}

export function useUi() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useUi outside provider');
  return c;
}
