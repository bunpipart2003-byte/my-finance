import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Celebrate, type CelebrateInfo } from '../components/Celebrate';
import { success } from '../lib/haptics';
import { useCharacter } from './CharacterContext';

type Toast = { id: number; text: string; kind: 'ok' | 'err' };
interface UiCtx { toast: (text: string, kind?: 'ok' | 'err') => void; celebrate: (c: CelebrateInfo) => void }
const Ctx = createContext<UiCtx | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const [queue, setQueue] = useState<CelebrateInfo[]>([]);
  const celebrate = useCallback((c: CelebrateInfo) => { success(); setQueue((q) => [...q, c]); }, []);
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);
  const toast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((a) => [...a, { id, text, kind }]);
    setTimeout(() => setItems((a) => a.filter((t) => t.id !== id)), kind === 'err' ? 4500 : 2500);
  }, []);
  const ch = useCharacter();
  return (
    <Ctx.Provider value={{ toast, celebrate }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ${t.kind === 'ok' ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-white' : 'bg-red-600 text-white'}`}>
            {t.kind === 'ok' ? (ch.front ? <img src={ch.front} alt="" className="-my-2 -ml-2 h-10 w-8 flex-none object-contain object-bottom" /> : <CheckCircle2 size={18} />) : <AlertTriangle size={18} />}
            {t.text}
          </div>
        ))}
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
