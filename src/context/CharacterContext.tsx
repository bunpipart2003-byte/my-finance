import { createContext, useContext, useState, type ReactNode } from 'react';
import { getName, setName as saveName } from '../lib/character';
import { useMedia, type Item } from './MediaContext';

interface Ctx { front: string | null; side: string | null; frontItem?: Item; sideItem?: Item; name: string; loaded: boolean; rename: (n: string) => void }
const C = createContext<Ctx>({ front: null, side: null, name: 'KARINA', loaded: false, rename: () => {} });

/** ตัวละครประจำแอป: ชื่อเก็บในเครื่อง รูปหรือวิดีโอมาจากช่องตัวละครในศูนย์รูปและวิดีโอ */
export function CharacterProvider({ children }: { children: ReactNode }) {
  const m = useMedia();
  const [name, setName] = useState(getName());
  const frontItem = m.active('char_front'), sideItem = m.active('char_side');
  const value: Ctx = { front: frontItem?.url ?? null, side: sideItem?.url ?? null, frontItem, sideItem, name, loaded: m.loaded, rename: (n) => { saveName(n); setName(getName()); } };
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useCharacter = () => useContext(C);
