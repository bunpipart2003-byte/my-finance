import { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Select } from './ui';
import { autoBackupPrefs, autoBackupSupported, listAutoBackups, readAutoBackup, runAutoBackup, setAutoBackup } from '../lib/autoBackup';
import { saveFile } from '../lib/export';

/** ตั้งค่าสำรองอัตโนมัติ (เฉพาะแอปมือถือ) */
export function AutoBackup({ onRestore }: { onRestore: (json: unknown) => Promise<void> }) {
  const { data } = useData();
  const { toast } = useUi();
  const [on, setOn] = useState(true), [last, setLast] = useState(0), [files, setFiles] = useState<string[]>([]), [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => { const p = await autoBackupPrefs(); setOn(p.on); setLast(p.last); const f = await listAutoBackups(); setFiles(f); setPick(f[0] ?? ''); };
  useEffect(() => { void load(); }, []);
  if (!autoBackupSupported()) return <p className="mt-3 text-xs text-neutral-500">สำรองอัตโนมัติใช้ได้ในแอป Android บนเว็บให้กดปุ่มสำรองข้อมูลด้านบนเป็นประจำ</p>;
  return (
    <div className="mt-4 space-y-2 border-t border-black/5 pt-3 dark:border-white/5">
      <label className="flex items-center justify-between gap-3">
        <span><span className="block font-medium">สำรองอัตโนมัติทุกสัปดาห์</span><span className="text-xs text-neutral-500">ล่าสุด: {last ? new Date(last).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'ยังไม่เคย'} · เก็บ 5 ไฟล์ล่าสุดในเครื่อง</span></span>
        <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={on} onChange={async (e) => { setOn(e.target.checked); await setAutoBackup(e.target.checked); }} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" loading={busy} onClick={async () => { setBusy(true); try { const n = await runAutoBackup(data, true); toast(n ? 'สำรองแล้ว' : 'ยังไม่มีข้อมูลให้สำรอง'); await load(); } catch { toast('สำรองไม่สำเร็จ', 'err'); } finally { setBusy(false); } }}>สำรองตอนนี้</Button>
        <Button variant="ghost" disabled={!pick} onClick={async () => { try { await saveFile(new Blob([JSON.stringify(await readAutoBackup(pick))], { type: 'application/json' }), pick); } catch { toast('แชร์ไม่สำเร็จ', 'err'); } }}><Share2 size={16} />แชร์ไฟล์</Button>
      </div>
      {files.length > 0 && (
        <div className="flex gap-2">
          <Select value={pick} onChange={(e) => setPick(e.target.value)} className="flex-1">{files.map((f) => <option key={f} value={f}>{f.replace('myfinance-', '').replace('.json', '')}</option>)}</Select>
          <Button variant="ghost" onClick={async () => { try { await onRestore(await readAutoBackup(pick)); } catch { toast('อ่านไฟล์ไม่ได้', 'err'); } }}>กู้คืน</Button>
        </div>
      )}
      <p className="text-xs text-neutral-500">ไฟล์อยู่ในพื้นที่ของแอป ถ้าถอนการติดตั้งแอปไฟล์จะหายด้วย ควรกดแชร์ไฟล์ไปเก็บที่ Google Drive หรือที่อื่นเป็นครั้งคราว</p>
    </div>
  );
}
