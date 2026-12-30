import { createContext, useContext, useState, type ReactNode } from 'react';
import { getName, getSpots, saveSpots, setName as saveName, SPOTS, type Spot } from '../lib/character';
import { useMedia, type Item } from './MediaContext';

interface Ctx { front: string | null; side: string | null; frontItem?: Item; sideItem?: Item; name: string; loaded: boolean; rename: (n: string) => void; spots: Record<string, Spot>; setSpot: (id: string, p: Partial<Spot>) => void; resetSpots: () => void }
const C = createContext<Ctx>({ front: null, side: null, name: 'KARINA', loaded: false, rename: () => {}, spots: getSpots(), setSpot: () => {}, resetSpots: () => {} });

/** ตัวละครประจำแอป: ชื่อเก็บในเครื่อง รูปหรือวิดีโอมาจากช่องตัวละครในศูนย์รูปและวิดีโอ */
export function CharacterProvider({ children }: { children: ReactNode }) {
  const m = useMedia();
  const [name, setName] = useState(getName());
  const [spots, setSpots] = useState(getSpots());
  const frontItem = m.active('char_front'), sideItem = m.active('char_side');
  const value: Ctx = { front: frontItem?.url ?? null, side: sideItem?.url ?? null, frontItem, sideItem, name, loaded: m.loaded, rename: (n) => { saveName(n); setName(getName()); },
    spots, setSpot: (id, p) => { const v = { ...spots, [id]: { ...spots[id], ...p } }; saveSpots(v); setSpots(getSpots()); },
    resetSpots: () => { saveSpots({}); setSpots(getSpots()); void SPOTS; } };
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useCharacter = () => useContext(C);
