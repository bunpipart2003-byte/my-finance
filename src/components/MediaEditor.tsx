import { useEffect, useRef, useState } from 'react';
import { ChevronRight, ImagePlus, RotateCcw, Trash2, Video } from 'lucide-react';
import { Button, Seg, Sheet } from './ui';
import { MediaLayer, MediaView } from './Media';
import { useMedia, type Item } from '../context/MediaContext';
import { useUi } from '../context/UiContext';
import { checkFile, slotDef, typeOf, type Prefs } from '../lib/media';
import { clsx } from '../lib/format';

const DARK = new Set(['lock', 'auth', 'splash', 'home_hero']);

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={clsx('relative h-7 w-12 flex-none rounded-full transition-colors', on ? 'bg-brand-500' : 'bg-neutral-300 dark:bg-white/20')}>
      <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-6' : 'left-1')} />
    </button>
  );
}

function Slider({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="w-24 flex-none">{label}</span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-sky-400" aria-label={label} />
      <span className="w-12 text-right tabular-nums">{value}{unit}</span>
    </label>
  );
}

/** ตัวอย่างก่อนใช้: จำลองตำแหน่งจริงของช่อง มีข้อความตัวอย่างทับเพื่อดูว่ายังอ่านง่าย */
function Preview({ id, item, prefs, onPan }: { id: string; item?: Item; prefs: Prefs; onPan: (x: number, y: number) => void }) {
  const d = slotDef(id); const m = useMedia();
  const drag = useRef<{ sx: number; sy: number; x: number; y: number; w: number; h: number } | null>(null);
  const pan = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => { if (!item) return; const r = e.currentTarget.getBoundingClientRect(); drag.current = { sx: e.clientX, sy: e.clientY, x: prefs.x, y: prefs.y, w: r.width, h: r.height }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => { const g = drag.current; if (!g) return; const k = 100 / Math.max(1, prefs.zoom / 100); onPan(Math.round(Math.min(100, Math.max(0, g.x - ((e.clientX - g.sx) / g.w) * k))), Math.round(Math.min(100, Math.max(0, g.y - ((e.clientY - g.sy) / g.h) * k)))); },
    onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
    style: { touchAction: 'none' as const },
  };
  if (d.role === 'card') return (
    <div {...pan} className="neon relative isolate overflow-hidden p-4">
      {item && <MediaLayer slot={id} tone="card" under item={item} prefs={prefs} />}
      <p className="text-sm text-neutral-500">ข้อความตัวอย่าง</p>
      <p className="num text-3xl font-extrabold text-brand-700 dark:text-brand-300">0.00 ฿</p>
      <div className="mt-2 h-2 rounded-full bg-black/10 dark:bg-white/10"><div className="h-2 w-1/2 rounded-full bg-brand-500" /></div>
      {!item && <p className="mt-2 text-center text-sm text-neutral-500">ยังไม่ได้เลือกรูปหรือวิดีโอ</p>}
    </div>
  );
  if (d.role === 'figure') return (
    <div {...pan} className="grid h-44 place-items-center rounded-2xl bg-gradient-to-b from-brand-400/15 to-transparent">
      {item ? <span className="block h-40 w-56 overflow-hidden rounded-2xl"><MediaView item={item} prefs={prefs} saver={m.saver} /></span> : <span className="text-sm text-neutral-500">ยังไม่ได้เลือกรูปหรือวิดีโอ</span>}
    </div>
  );
  if (d.role === 'banner') return (
    <div {...pan} className="relative h-36 overflow-hidden rounded-2xl bg-brand-900">
      {item ? <MediaLayer slot={id} tone="dark" item={item} prefs={prefs} /> : <span className="absolute inset-0 grid place-items-center text-sm text-white/70">ยังไม่ได้เลือกรูปหรือวิดีโอ</span>}
    </div>
  );
  const dark = DARK.has(id);
  return (
    <div {...pan} className={clsx('relative mx-auto h-72 w-44 overflow-hidden rounded-[28px] border-4 border-black/10 dark:border-white/10', dark ? 'bg-brand-900 text-white' : 'bg-cream-50 text-neutral-800 dark:bg-ink-950 dark:text-white')}>
      {item && <MediaLayer slot={id} tone={dark ? 'dark' : 'page'} item={item} prefs={prefs} />}
      <div className="relative z-10 flex h-full flex-col gap-2 p-3 text-[10px]">
        <p className="text-xs font-semibold">ตัวอย่างข้อความ</p>
        <div className={clsx('rounded-xl p-2', dark ? 'bg-white/10' : 'neon')}><p className="opacity-70">ยอดตัวอย่าง</p><p className="text-base font-bold">0.00 ฿</p></div>
        <div className={clsx('rounded-xl p-2', dark ? 'bg-white/10' : 'neon')}>ข้อความในการ์ด</div>
        {!item && <p className="m-auto text-center text-neutral-500">ยังไม่ได้เลือกรูปหรือวิดีโอ</p>}
      </div>
    </div>
  );
}

/** แผ่นตั้งค่าช่องเดียว: เลือกรูปหรือวิดีโอ ปรับ ดูตัวอย่าง แล้วกดใช้ (ยังไม่บันทึกจนกว่าจะกดใช้) */
export function MediaEditorSheet({ id, onClose, label }: { id: string | null; onClose: () => void; label?: string }) {
  const m = useMedia(); const { toast } = useUi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [draftItem, setDraftItem] = useState<Item | undefined>();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!id) return; setFile(null); setDraftItem(undefined); setPrefs(m.prefOf(id)); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (draftItem) URL.revokeObjectURL(draftItem.url); }, [draftItem]);
  if (!id || !prefs) return null;
  const d0 = slotDef(id); const d = label ? { ...d0, label } : d0;
  const item = draftItem ?? m.items[id];
  const set = (p: Partial<Prefs>) => setPrefs({ ...prefs, ...p });
  const pick = (f?: File) => {
    if (!f) return;
    try { const k = checkFile(f); setFile(f); setDraftItem({ url: URL.createObjectURL(f.slice(0, f.size, typeOf(f))), kind: k }); set({ on: true }); }
    catch (e) { toast(e instanceof Error ? e.message : 'ใช้ไฟล์นี้ไม่ได้', 'err'); }
  };
  async function apply() {
    setBusy(true);
    try { await m.set(id!, file, prefs!); toast(`ตั้งค่า${d.label}แล้ว`); onClose(); }
    catch (e) { toast(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ', 'err'); }
    finally { setBusy(false); }
  }
  return (
    <Sheet open onClose={onClose} title={d.label}>
      <div className="space-y-4">
        <p className="-mt-2 text-sm text-neutral-500">{d.hint}</p>
        <Preview id={id} item={item} prefs={{ ...prefs, on: true }} onPan={(x, y) => set({ x, y })} />
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => fileRef.current?.click()}><ImagePlus size={17} />{item ? 'เปลี่ยนรูปหรือวิดีโอ' : 'เลือกรูปหรือวิดีโอ'}</Button>
          {m.items[id] && !draftItem && <Button variant="danger" className="px-3" aria-label={`ลบสื่อของ${d.label}`} onClick={async () => { await m.remove(id); toast('ลบแล้ว'); }}><Trash2 size={17} /></Button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        {item && (<>
          <div className="flex items-center justify-between"><span className="text-sm font-semibold">แสดงผล</span><Switch on={prefs.on} onChange={(on) => set({ on })} label={`เปิด${d.label}`} /></div>
          <Slider label="ความชัด" value={prefs.opacity} min={5} max={100} unit="%" onChange={(opacity) => set({ opacity })} />
          <Slider label="ความเบลอ" value={prefs.blur} min={0} max={12} unit="px" onChange={(blur) => set({ blur })} />
          {d.role !== 'figure' && <Slider label={d.role === 'card' ? 'ชั้นกันตัวหนังสือ' : 'สีธีมทับ'} value={prefs.tint} min={0} max={80} unit="%" onChange={(tint) => set({ tint })} />}
          <div className="space-y-1.5"><p className="text-sm">การจัดภาพ</p><Seg value={prefs.fit} onChange={(fit) => set({ fit })} options={[{ value: 'cover', label: 'เต็มกรอบ' }, { value: 'contain', label: 'เห็นทั้งภาพ' }]} /></div>
          <Slider label="ซูม" value={prefs.zoom} min={100} max={300} unit="%" onChange={(zoom) => set({ zoom })} />
          <Slider label="เลื่อนซ้าย-ขวา" value={prefs.x} min={0} max={100} unit="%" onChange={(x) => set({ x })} />
          <Slider label="เลื่อนบน-ล่าง" value={prefs.y} min={0} max={100} unit="%" onChange={(y) => set({ y })} />
          {(d.role === 'figure' || d.role === 'banner') && <Slider label="ขอบล่างจาง" value={prefs.fade} min={0} max={40} unit="%" onChange={(fade) => set({ fade })} />}
          <p className="text-xs text-neutral-500">ลากภาพในตัวอย่างเพื่อเลื่อนตำแหน่งได้เลย</p>
          <button type="button" onClick={() => setPrefs({ ...d.def, on: prefs.on })} className="flex items-center gap-1.5 text-sm text-brand-600 dark:text-brand-300"><RotateCcw size={15} />คืนค่าการปรับเป็นค่าเริ่มต้น</button>
        </>)}
        <div className="flex gap-2 pt-1">
          <Button variant="ghost" className="flex-1" onClick={onClose}>ยกเลิก</Button>
          <Button className="flex-1" loading={busy} disabled={!item} onClick={apply}>ใช้</Button>
        </div>
        <p className="text-xs text-neutral-500">ภาพไม่ถูกยืด เลือกได้ว่าจะเต็มกรอบหรือเห็นทั้งภาพ วิดีโอไม่มีเสียงและวนซ้ำ หยุดเองเมื่อแบตต่ำกว่า 20% และไม่ได้ชาร์จ</p>
      </div>
    </Sheet>
  );
}

/** แถวของช่องหนึ่งช่องในรายการ: รูปย่อ ชื่อ สถานะ และสวิตช์เปิดปิด */
export function MediaSlotRow({ id, onOpen, label }: { id: string; onOpen: (id: string) => void; label?: string }) {
  const m = useMedia(); const d0 = slotDef(id); const d = label ? { ...d0, label } : d0; const it = m.items[id]; const p = m.prefOf(id);
  return (
    <div className="flex items-center gap-3 py-2">
      <button onClick={() => onOpen(id)} className="press flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative grid h-12 w-12 flex-none place-items-center overflow-hidden rounded-xl bg-brand-500/10 text-brand-500">
          {it ? <MediaView item={it} prefs={{ ...p, opacity: 100, blur: 0, fit: 'cover' }} saver /> : <ImagePlus size={20} />}
          {it?.kind === 'video' && <Video size={14} className="absolute bottom-1 right-1 text-white drop-shadow" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{d.label}</span>
          <span className="block truncate text-xs text-neutral-500">{it ? `${it.kind === 'video' ? 'วิดีโอ' : 'รูป'} · ${p.on ? `ความชัด ${p.opacity}%` : 'ปิดอยู่'}` : d.hint}</span>
        </span>
        <ChevronRight size={18} className="flex-none text-neutral-400" />
      </button>
      {it && <Switch on={p.on} onChange={(on) => void m.set(id, null, { ...p, on })} label={`เปิด${d.label}`} />}
    </div>
  );
}
