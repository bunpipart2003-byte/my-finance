import { useEffect, useRef, useState } from 'react';
import { Check, Eye, Moon, RotateCcw, Smartphone, Sun } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, PageHeader } from '../components/ui';
import { DEFAULT_MODE, DEFAULT_THEME, THEMES, applyMode, applyPalette, customColor, isDark, setCustomColor, saveMode, saveTheme, savedMode, savedTheme, type Mode, type ThemeDef, type ThemeId } from '../lib/theme';
import { clsx } from '../lib/format';
import { tap } from '../lib/haptics';

/** ตัวอย่างธีมขนาดใหญ่: วาดจากสีของธีมนั้นโดยตรง ไม่ขึ้นกับธีมที่ใช้อยู่ */
function Preview({ t, dark }: { t: ThemeDef; dark: boolean }) {
  const bg = dark ? t.bgDark : t.bgLight, card = dark ? t.ink[2] : '#ffffff', text = dark ? '#f5f8ff' : '#1e2633', muted = dark ? t.muted : '#5f6672';
  return (
    <div className="relative overflow-hidden rounded-[18px] p-3" style={{ background: `radial-gradient(260px 140px at 50% -40px, ${t.brand[4]}33, transparent 70%), ${bg}` }} aria-hidden="true">
      <div className="mb-2 flex items-center justify-between"><span className="text-[11px] font-semibold" style={{ color: t.brand[dark ? 3 : 7] }}>MY FINANCE</span><span className="h-5 w-5 rounded-full" style={{ background: card, border: `1px solid ${t.brand[4]}40` }} /></div>
      <div className="rounded-2xl p-3 text-white" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${t.brand[3]}55, transparent 55%), linear-gradient(140deg, ${t.brand[7]}, ${t.brand[9]} 52%, ${t.ink[1]})` }}>
        <p className="text-[10px] opacity-75">เงินคงเหลือ</p>
        <p className="num text-xl font-extrabold leading-tight">฿48,250</p>
        <div className="mt-2 grid grid-cols-3 gap-1 text-[9px]">
          <span className="rounded-lg bg-white/10 px-1.5 py-1 text-[#a7f3d0]">รายรับ</span><span className="rounded-lg bg-white/10 px-1.5 py-1 text-orange-200">รายจ่าย</span><span className="rounded-lg bg-white/10 px-1.5 py-1 text-rose-200">หนี้</span>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: card, border: `1px solid ${t.brand[4]}2e` }}>
        <span className="h-6 w-6 rounded-lg" style={{ background: `${t.brand[4]}30` }} />
        <span className="flex-1"><span className="block h-1.5 w-2/3 rounded-full" style={{ background: text, opacity: 0.8 }} /><span className="mt-1 block h-1.5 w-1/3 rounded-full" style={{ background: muted, opacity: 0.6 }} /></span>
        <span className="h-5 w-12 rounded-full" style={{ background: `linear-gradient(180deg, ${t.onPrimary === '#ffffff' ? t.brand[6] : t.brand[3]}, ${t.onPrimary === '#ffffff' ? t.brand[7] : t.brand[5]})` }} />
      </div>
      <div className="mt-2 flex justify-around rounded-xl py-1.5" style={{ background: dark ? `${t.ink[1]}cc` : '#ffffffd9', border: `1px solid ${t.brand[4]}26` }}>
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-2 w-2 rounded-full" style={{ background: i === 0 ? t.brand[dark ? 3 : 6] : muted, opacity: i === 0 ? 1 : 0.45, boxShadow: i === 0 ? `0 0 8px ${t.brand[4]}` : undefined }} />)}
      </div>
    </div>
  );
}

/** ปรับแต่งธีม: เลือก ลองดู คืนค่าเริ่มต้น และโหมดมืด/สว่าง เปลี่ยนทั้งแอปทันที เก็บในเครื่อง */
export function ThemePage() {
  const { data, saveProfile } = useData();
  const { toast } = useUi();
  const [active, setActive] = useState<ThemeId>(savedTheme());
  const [custom, setCustom] = useState(customColor());
  const [mode, setMode] = useState<Mode>(savedMode());
  const [trying, setTrying] = useState<ThemeId | null>(null);
  const tryRef = useRef<ThemeId | null>(null);
  tryRef.current = trying;
  const dark = isDark(mode);

  // ออกจากหน้านี้ระหว่างลองดู: กลับไปใช้ธีมที่เลือกไว้
  useEffect(() => () => { if (tryRef.current) { applyPalette(savedTheme()); applyMode(savedMode()); } }, []);

  const choose = (id: ThemeId) => { saveTheme(id); setActive(id); setTrying(null); tap(); toast(`ใช้ธีม ${THEMES.find((t) => t.id === id)!.name} แล้ว`); };
  const tryOn = (id: ThemeId) => { applyPalette(id); applyMode(mode); setTrying(id); tap(); };
  const cancelTry = () => { applyPalette(active); applyMode(mode); setTrying(null); };
  const setM = (m: Mode) => {
    saveMode(m); setMode(m); tap();
    if (m !== 'system' && data.profile && data.profile.theme !== m) void saveProfile({ theme: m }).catch(() => {}); // เก็บไว้ในโปรไฟล์ด้วย เผื่อเปลี่ยนเครื่อง
    if (trying) applyPalette(trying);
  };
  const reset = () => { saveTheme(DEFAULT_THEME); saveMode(DEFAULT_MODE); setActive(DEFAULT_THEME); setMode(DEFAULT_MODE); setTrying(null); toast('คืนค่าเป็น Karina Midnight Ice โหมดมืดแล้ว'); };

  return (
    <div className="space-y-4">
      <PageHeader title="ปรับแต่งธีม" back />
      {trying && (
        <div className="neon sticky top-[max(.5rem,env(safe-area-inset-top))] z-20 flex items-center gap-2 p-3">
          <Eye size={18} className="flex-none text-brand-600 dark:text-brand-300" />
          <p className="min-w-0 flex-1 truncate text-sm">กำลังลองธีม <b>{THEMES.find((t) => t.id === trying)!.name}</b></p>
          <Button variant="ghost" className="h-10 px-3 text-sm" onClick={cancelTry}>ยกเลิก</Button>
          <Button className="h-10 px-3 text-sm" onClick={() => choose(trying)}>ใช้ธีมนี้</Button>
        </div>
      )}
      <Card>
        <p className="mb-2 text-sm font-semibold">โหมดสี</p>
        <div className="grid grid-cols-3 gap-2">
          {([['dark', 'มืด', Moon], ['light', 'สว่าง', Sun], ['system', 'ตามเครื่อง', Smartphone]] as const).map(([m, label, Icon]) => (
            <button key={m} onClick={() => setM(m)} aria-pressed={mode === m} className={clsx('press flex h-12 items-center justify-center gap-1.5 rounded-2xl text-sm font-semibold', mode === m ? 'btn-primary' : 'btn-glass')}>
              <Icon size={17} />{label}
            </button>
          ))}
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2">
        {THEMES.map((t) => {
          const on = active === t.id, isTry = trying === t.id;
          return (
            <Card key={t.id} className={clsx('!p-3', on && 'ring-2 ring-brand-400')}>
              <Preview t={t} dark={dark} />
              <div className="mt-3 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold">{t.name}{t.id === DEFAULT_THEME && <span className="rounded-full bg-brand-500/15 px-2 py-0.5 text-[10px] text-brand-700 dark:text-brand-200">ค่าเริ่มต้น</span>}</p>
                  <p className="truncate text-xs text-neutral-500">{t.desc} · แนะนำโหมด{t.mode === 'dark' ? 'มืด' : 'สว่าง'}</p>
                </div>
                {on ? <span className="flex h-10 items-center gap-1 rounded-full bg-brand-500/15 px-3 text-sm font-semibold text-brand-700 dark:text-brand-200"><Check size={16} />ใช้อยู่</span> : (
                  <div className="flex gap-1.5">
                    <Button variant="ghost" className="h-10 px-3 text-sm" disabled={isTry} onClick={() => tryOn(t.id)}>{isTry ? 'กำลังลอง' : 'ลองดู'}</Button>
                    <Button className="h-10 px-3 text-sm" onClick={() => choose(t.id)}>เลือกใช้</Button>
                  </div>
                )}
              </div>
              {t.id === 'custom' && (
                <label className="mt-3 flex items-center gap-3 rounded-2xl bg-black/5 p-2.5 text-sm dark:bg-white/5">
                  <input type="color" value={custom} onChange={(e) => { setCustom(e.target.value); setCustomColor(e.target.value); }} className="h-10 w-14 flex-none cursor-pointer rounded-lg border-0 bg-transparent" aria-label="เลือกสีหลักของธีม" />
                  <span className="min-w-0 flex-1">เลือกสีหลักของคุณ แอปจะสร้างเฉดสีที่เหลือให้อัตโนมัติ<span className="block text-xs text-neutral-500">สีที่เลือก {custom.toUpperCase()}</span></span>
                </label>
              )}
            </Card>
          );
        })}
      </div>
      <Button block variant="ghost" onClick={reset}><RotateCcw size={17} />คืนค่าธีมเริ่มต้น</Button>
      <p className="px-1 text-xs text-neutral-500">ธีมเก็บไว้ในเครื่องนี้ เปิดแอปครั้งหน้าจะใช้ธีมเดิม เปลี่ยนแค่สี ข้อมูลการเงินไม่เปลี่ยน ทุกธีมตรวจความคมชัดของตัวอักษรแล้ว</p>
    </div>
  );
}
