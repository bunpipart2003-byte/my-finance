import { clearSnap, loadSnap, saveSnap } from '../lib/offlineCache';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase, thaiError } from '../lib/supabase';
import { TABLES, type AppData, type DataKey, type Profile } from '../lib/types';
import { deleteRow, fetchAll, insertRow, updateRow } from '../services/db';
import { useAuth } from './AuthContext';

const EMPTY: AppData = {
  profile: null, incomeCategories: [], expenseCategories: [], transactions: [], debts: [], debtPayments: [],
  savingsGoals: [], savingsTx: [], budgets: [], bills: [], notifications: [], gameEvents: [], installments: [], debtDocuments: [], quickEntries: [], wallets: [], walletTransfers: [],
};

/** ตารางที่เพิ่มในอัปเดตครั้งที่ 2: ถ้ายังไม่ได้รัน migration_002.sql แอปยังใช้งานส่วนอื่นได้ */
const OPTIONAL: DataKey[] = ['gameEvents', 'installments', 'debtDocuments', 'quickEntries', 'wallets', 'walletTransfers'];

const ORDER: Record<DataKey, [string, boolean]> = {
  incomeCategories: ['sort_order', true],
  expenseCategories: ['sort_order', true],
  transactions: ['occurred_at', false],
  debts: ['created_at', true],
  debtPayments: ['paid_at', false],
  savingsGoals: ['created_at', true],
  savingsTx: ['occurred_at', false],
  budgets: ['month', false],
  bills: ['due_day', true],
  notifications: ['due_date', false],
  gameEvents: ['created_at', false],
  installments: ['no', true],
  debtDocuments: ['page_no', true],
  quickEntries: ['sort_order', true],
  wallets: ['sort_order', true],
  walletTransfers: ['occurred_at', false],
};

type Row = { id: string };

interface DataCtx {
  data: AppData;
  gameReady: boolean;
  quickReady: boolean;
  /** รัน migration_005 แล้ว (มีตารางบัญชี) */
  walletReady: boolean;
  /** ความคืบหน้าการโหลดจริง: จำนวนตารางที่โหลดเสร็จ / ทั้งหมด */
  progress: { done: number; total: number };
  /** เวลาของข้อมูลในเครื่องที่แสดงอยู่ตอนออฟไลน์ (null = ออนไลน์ ข้อมูลล่าสุด) */
  offline: number | null;
  loading: boolean;
  error: string | null;
  reload: (opts?: { silent?: boolean }) => Promise<void>;
  create: <T extends Row>(key: DataKey, row: Record<string, unknown>) => Promise<T>;
  update: <T extends Row>(key: DataKey, id: string, patch: Record<string, unknown>) => Promise<T>;
  remove: (key: DataKey, id: string) => Promise<void>;
  saveProfile: (patch: Partial<Profile>) => Promise<void>;
  setLocal: (key: DataKey, rows: Row[]) => void;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<AppData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gameReady, setGameReady] = useState(true);
  const [quickReady, setQuickReady] = useState(true);
  const [walletReady, setWalletReady] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 1 });
  const [offline, setOffline] = useState<number | null>(null);

  const busyRef = useRef(false);
  const dataRef = useRef<AppData>(EMPTY);
  dataRef.current = data;
  // silent: ซิงก์เบื้องหลัง (ไม่แสดงหน้าโหลด ไม่แจ้งข้อผิดพลาด ไม่เขียนทับถ้าข้อมูลเท่าเดิม)
  const reload = useCallback(async (opts?: { silent?: boolean }) => {
    if (!user) return;
    const silent = !!opts?.silent;
    if (silent && busyRef.current) return;
    busyRef.current = true;
    if (!silent) { setLoading(true); setError(null); }
    let gameMissing = false, quickMissing = false, walletMissing = false;
    try {
      const keys = Object.keys(ORDER) as DataKey[];
      const total = keys.length + 1;
      let done = 0;
      if (!silent) setProgress({ done: 0, total });
      const tick = <T,>(p: PromiseLike<T>): Promise<T> => Promise.resolve(p).finally(() => { done++; if (!silent) setProgress({ done, total }); });
      const [profileRes, ...lists] = await Promise.all([
        tick(supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()),
        ...keys.map((k) => tick( (OPTIONAL.includes(k) ? fetchAll(TABLES[k], ORDER[k][0], ORDER[k][1]).catch(() => { if (k === 'quickEntries') quickMissing = true; else if (k === 'wallets' || k === 'walletTransfers') walletMissing = true; else gameMissing = true; return []; }) : fetchAll(TABLES[k], ORDER[k][0], ORDER[k][1])))),
      ]);
      if (profileRes.error) throw profileRes.error;
      let profile = profileRes.data as Profile | null;
      if (!profile) {
        const ins = await supabase.from('profiles').insert({ id: user.id, display_name: user.email?.split('@')[0] }).select().single();
        if (ins.error) throw ins.error;
        profile = ins.data as Profile;
      }
      const next = { ...EMPTY, profile } as AppData;
      keys.forEach((k, i) => ((next as unknown as Record<string, unknown>)[k] = lists[i]));
      // ผู้ใช้ใหม่หลังรัน migration_005: สร้างบัญชีหลักให้ (ฐานข้อมูลกันซ้ำด้วย unique index)
      if (!walletMissing && !next.wallets.some((w) => w.is_default)) {
        const w = await supabase.from('wallets').insert({ name: 'บัญชีหลัก', kind: 'cash', is_default: true }).select().single();
        if (!w.error && w.data) next.wallets = [w.data as AppData['wallets'][number], ...next.wallets];
        else { const r = await supabase.from('wallets').select('*').order('sort_order'); if (r.data) next.wallets = r.data as AppData['wallets']; }
      }
      if (silent && JSON.stringify(next) === JSON.stringify(dataRef.current)) return;
      setData(next);
      setGameReady(!gameMissing);
      setQuickReady(!quickMissing);
      setWalletReady(!walletMissing);
      setOffline(null);
      void saveSnap({ uid: user.id, at: Date.now(), data: next, flags: { game: !gameMissing, quick: !quickMissing, wallet: !walletMissing } });
    } catch (e) {
      if (silent) return;
      // ไม่มีอินเทอร์เน็ต: แสดงข้อมูลล่าสุดที่เคยโหลด (อ่านอย่างเดียว) ถ้ามี
      const msg = e instanceof Error ? e.message : String(e);
      const net = (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|failed to|load failed|timeout/i.test(msg);
      const snap = net ? await loadSnap<AppData>(user.id) : null;
      if (snap) { setData(snap.data); setGameReady(snap.flags.game); setQuickReady(snap.flags.quick); setWalletReady(snap.flags.wallet); setOffline(snap.at); }
      else setError(thaiError(e));
    } finally {
      busyRef.current = false;
      if (!silent) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) reload();
    else { setData(EMPTY); void clearSnap(); }
  }, [user, reload]);
  // กลับมาออนไลน์: โหลดข้อมูลจริงใหม่อัตโนมัติ
  useEffect(() => {
    if (offline === null) return;
    const on = () => { void reload(); };
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [offline, reload]);

  const sortKey = (key: DataKey, rows: Row[]) => {
    const [f, asc] = ORDER[key];
    return [...rows].sort((a, b) => {
      const x = String((a as Record<string, unknown>)[f] ?? ''), y = String((b as Record<string, unknown>)[f] ?? '');
      const c = typeof (a as Record<string, unknown>)[f] === 'number' ? Number(x) - Number(y) : x.localeCompare(y);
      return asc ? c : -c;
    });
  };

  const setLocal = useCallback((key: DataKey, rows: Row[]) => setData((d) => ({ ...d, [key]: sortKey(key, rows) })), []);

  const value = useMemo<DataCtx>(() => ({
    data, gameReady, quickReady, walletReady, progress, loading, error, reload, setLocal, offline,
    async create<T extends Row>(key: DataKey, row: Record<string, unknown>) {
      const saved = await insertRow<T>(TABLES[key], row);
      setData((d) => ({ ...d, [key]: sortKey(key, [...(d[key] as Row[]).filter((r) => r.id !== saved.id), saved]) }));
      return saved;
    },
    async update<T extends Row>(key: DataKey, id: string, patch: Record<string, unknown>) {
      const saved = await updateRow<T>(TABLES[key], id, patch);
      setData((d) => ({ ...d, [key]: sortKey(key, (d[key] as Row[]).map((r) => (r.id === id ? saved : r))) }));
      return saved;
    },
    async remove(key: DataKey, id: string) {
      await deleteRow(TABLES[key], id);
      setData((d) => {
        const next = { ...d, [key]: (d[key] as Row[]).filter((r) => r.id !== id) } as AppData;
        // ลบลูกที่ผูกไว้ออกจากหน้าจอด้วย (ฐานข้อมูลลบให้แล้วผ่าน on delete cascade)
        if (key === 'debts') { next.debtPayments = d.debtPayments.filter((p) => p.debt_id !== id); next.installments = d.installments.filter((p) => p.debt_id !== id); next.debtDocuments = d.debtDocuments.filter((p) => p.debt_id !== id); }
        if (key === 'installments') next.debtPayments = d.debtPayments.map((p) => (p.installment_id === id ? { ...p, installment_id: null } : p));
        if (key === 'savingsGoals') next.savingsTx = d.savingsTx.filter((t) => t.goal_id !== id);
        return next;
      });
    },
    async saveProfile(patch) {
      if (!data.profile) return;
      const { data: row, error } = await supabase.from('profiles').update(patch).eq('id', data.profile.id).select().single();
      if (error) throw error;
      setData((d) => ({ ...d, profile: row as Profile }));
    },
  }), [data, gameReady, quickReady, walletReady, progress, loading, error, reload, setLocal, offline]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData outside provider');
  return c;
}
