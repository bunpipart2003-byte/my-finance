import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { SLOTS, delMedia, getAllPrefs, getMedia, kindOf, putMedia, resetPrefs, savePrefs, type Kind, type Prefs } from '../lib/media';

export interface Item { url: string; kind: Kind }
interface Ctx {
  items: Record<string, Item | undefined>; prefs: Record<string, Prefs>; loaded: boolean; saver: boolean;
  set: (id: string, f: File | null, p: Prefs) => Promise<void>; remove: (id: string) => Promise<void>; reset: (id: string) => void; resetAll: () => Promise<void>;
  active: (id: string) => Item | undefined;
}
const C = createContext<Ctx>({ items: {}, prefs: getAllPrefs(), loaded: false, saver: false, set: async () => {}, remove: async () => {}, reset: () => {}, resetAll: async () => {}, active: () => undefined });

/** โหลดรูปและวิดีโอทุกช่องจากเครื่องครั้งเดียว และบอกว่าควรหยุดวิดีโอเพื่อประหยัดแบตหรือไม่ */
export function MediaProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Record<string, Item | undefined>>({});
  const [prefs, setPrefs] = useState(getAllPrefs());
  const [loaded, setLoaded] = useState(false);
  const [saver, setSaver] = useState(false);

  const loadOne = useCallback(async (id: string) => {
    const b = await getMedia(id);
    const k = b ? kindOf(b.type) : null;
    setItems((old) => { const o = old[id]; if (o) URL.revokeObjectURL(o.url); return { ...old, [id]: b && k ? { url: URL.createObjectURL(b), kind: k } : undefined }; });
  }, []);
  useEffect(() => { void Promise.all(SLOTS.map((s) => loadOne(s.id))).finally(() => setLoaded(true)); }, [loadOne]);

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let bat: { level: number; charging: boolean; addEventListener: (e: string, f: () => void) => void } | null = null;
    const check = () => setSaver(document.hidden || rm.matches || (!!bat && bat.level < 0.2 && !bat.charging));
    check();
    const nav = navigator as Navigator & { getBattery?: () => Promise<typeof bat> };
    nav.getBattery?.().then((b) => { bat = b; check(); b?.addEventListener('levelchange', check); b?.addEventListener('chargingchange', check); }).catch(() => {});
    rm.addEventListener('change', check);
    document.addEventListener('visibilitychange', check);
    return () => { rm.removeEventListener('change', check); document.removeEventListener('visibilitychange', check); };
  }, []);

  const value: Ctx = {
    items, prefs, loaded, saver,
    set: async (id, f, p) => { if (f) { await putMedia(id, f); await loadOne(id); } savePrefs(id, p); setPrefs(getAllPrefs()); },
    remove: async (id) => { await delMedia(id); await loadOne(id); },
    reset: (id) => { resetPrefs(id); setPrefs(getAllPrefs()); },
    resetAll: async () => { for (const s of SLOTS) { await delMedia(s.id); resetPrefs(s.id); await loadOne(s.id); } setPrefs(getAllPrefs()); },
    active: (id) => (prefs[id]?.on ? items[id] : undefined),
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useMedia = () => useContext(C);
