import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getImage, getName, removeImage, setImage, setName as saveName, type View } from '../lib/character';

interface Ctx { front: string | null; side: string | null; name: string; loaded: boolean; set: (v: View, f: File) => Promise<void>; remove: (v: View) => Promise<void>; rename: (n: string) => void }
const C = createContext<Ctx>({ front: null, side: null, name: 'KARINA', loaded: false, set: async () => {}, remove: async () => {}, rename: () => {} });

/** โหลดรูปตัวละครจากเครื่องครั้งเดียว ให้ทุกหน้าใช้ร่วมกัน */
export function CharacterProvider({ children }: { children: ReactNode }) {
  const [urls, setUrls] = useState<{ front: string | null; side: string | null }>({ front: null, side: null });
  const [name, setName] = useState(getName());
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    const [f, s] = await Promise.all([getImage('front'), getImage('side')]);
    setUrls((old) => { if (old.front) URL.revokeObjectURL(old.front); if (old.side) URL.revokeObjectURL(old.side); return { front: f ? URL.createObjectURL(f) : null, side: s ? URL.createObjectURL(s) : null }; });
    setLoaded(true);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const value: Ctx = {
    ...urls, name, loaded,
    set: async (v, f) => { await setImage(v, f); await load(); },
    remove: async (v) => { await removeImage(v); await load(); },
    rename: (n) => { saveName(n); setName(getName()); },
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useCharacter = () => useContext(C);
