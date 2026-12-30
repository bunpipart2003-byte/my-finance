/** สำรองข้อมูลอัตโนมัติบนมือถือ: สัปดาห์ละครั้งตอนเปิดแอป เก็บในพื้นที่ของแอป 5 ไฟล์ล่าสุด
 *  ข้อจำกัด: ถ้าถอนการติดตั้งแอป ไฟล์ในพื้นที่ของแอปจะหายไปด้วย ควรกดแชร์ไฟล์ออกไปเก็บที่อื่นเป็นครั้งคราว */
import { Capacitor } from '@capacitor/core';
import { makeBackup } from '../services/backup';
import { sget, sset } from './security';
import { todayKey } from './format';
import type { AppData } from './types';

const DIR = 'auto-backup';
const KEEP = 5;
const WEEK = 7 * 864e5;
export const autoBackupSupported = () => Capacitor.isNativePlatform();

export async function autoBackupPrefs() { return { on: (await sget('auto_backup')) !== '0', last: Number(await sget('auto_backup_last')) || 0 }; }
export async function setAutoBackup(on: boolean) { await sset('auto_backup', on ? '1' : '0'); }

async function fs() { const m = await import('@capacitor/filesystem'); return m; }

export async function listAutoBackups(): Promise<string[]> {
  if (!autoBackupSupported()) return [];
  const { Filesystem, Directory } = await fs();
  try { const r = await Filesystem.readdir({ path: DIR, directory: Directory.Data }); return r.files.map((f) => f.name).filter((n) => /^myfinance-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().reverse(); }
  catch { return []; }
}
export async function readAutoBackup(name: string): Promise<unknown> {
  const { Filesystem, Directory, Encoding } = await fs();
  const r = await Filesystem.readFile({ path: `${DIR}/${name}`, directory: Directory.Data, encoding: Encoding.UTF8 });
  return JSON.parse(String(r.data));
}

/** สำรองตอนนี้ (force) หรือเมื่อครบสัปดาห์ คืนชื่อไฟล์ที่สร้าง */
export async function runAutoBackup(d: AppData, force = false): Promise<string | null> {
  if (!autoBackupSupported() || !d.profile) return null;
  const p = await autoBackupPrefs();
  if (!force && (!p.on || Date.now() - p.last < WEEK)) return null;
  if (!d.transactions.length && !d.debts.length && !d.savingsGoals.length) return null; // ยังไม่มีข้อมูลให้สำรอง
  const { Filesystem, Directory, Encoding } = await fs();
  const name = `myfinance-${todayKey()}.json`;
  await Filesystem.writeFile({ path: `${DIR}/${name}`, directory: Directory.Data, data: JSON.stringify(makeBackup(d)), encoding: Encoding.UTF8, recursive: true });
  await sset('auto_backup_last', String(Date.now()));
  // เก็บแค่ 5 ไฟล์ล่าสุด (ลบเฉพาะไฟล์สำรองอัตโนมัติที่แอปสร้างเอง)
  for (const old of (await listAutoBackups()).slice(KEEP)) await Filesystem.deleteFile({ path: `${DIR}/${old}`, directory: Directory.Data }).catch(() => {});
  return name;
}
