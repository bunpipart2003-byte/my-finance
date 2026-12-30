import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getImage, getName, getVideo, getVideoPrefs, removeImage, removeVideo, setImage, setName as saveName, setVideo, setVideoPrefs, type VideoPrefs, type View } from '../lib/character';

interface Ctx { front: string | null; side: string | null; name: string; loaded: boolean; set: (v: View, f: File) => Promise<void>; remove: (v: View) => Promise<void>; rename: (n: string) => void;
  video: string | null; videoPrefs: VideoPrefs; setVid: (f: File) => Promise<void>; removeVid: () => Promise<void>; setVidPrefs: (p: VideoPrefs) => void }
const C = createContext<Ctx>({ front: null, side: null, name: 'KARINA', loaded: false, set: async () => {}, remove: async () => {}, rename: () => {}, video: null, videoPrefs: { on: true, opacity: 14 }, setVid: async () => {}, removeVid: async () => {}, setVidPrefs: () => {} });

/** โหลดรูปตัวละครจากเครื่องครั้งเดียว ให้ทุกหน้าใช้ร่วมกัน */
export function CharacterProvider({ children }: { children: ReactNode }) {
  const [urls, setUrls] = useState<{ front: string | null; side: string | null }>({ front: null, side: null });
  const [name, setName] = useState(getName());
  const [loaded, setLoaded] = useState(false);
  const [video, setVideoUrl] = useState<string | null>(null);
  const [videoPrefs, setVP] = useState<VideoPrefs>(getVideoPrefs());
  const loadVideo = useCallback(async () => {
    const v = await getVideo();
    setVideoUrl((old) => { if (old) URL.revokeObjectURL(old); return v ? URL.createObjectURL(v) : null; });
  }, []);
  useEffect(() => { void loadVideo(); }, [loadVideo]);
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
    video, videoPrefs,
    setVid: async (f) => { await setVideo(f); await loadVideo(); },
    removeVid: async () => { await removeVideo(); await loadVideo(); },
    setVidPrefs: (p) => { setVideoPrefs(p); setVP(getVideoPrefs()); },
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useCharacter = () => useContext(C);
