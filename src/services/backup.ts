import { supabase } from '../lib/supabase';
import { TABLES, type AppData } from '../lib/types';
import { upsertRows } from './db';
import { loadHoldings, mergeHoldings } from '../lib/investments';

export const BACKUP_VERSION = 2;

export function makeBackup(d: AppData) {
  const { profile, notifications: _n, gameEvents: _g, debtDocuments: _dd, ...rest } = d;
  return {
    app: 'MY FINANCE', version: BACKUP_VERSION, exported_at: new Date().toISOString(),
    profile: profile ? { display_name: profile.display_name, currency: profile.currency, salary_day: profile.salary_day, theme: profile.theme, emergency_months: profile.emergency_months, salary_plan: profile.salary_plan ?? null, no_spend: profile.no_spend ?? null } : null,
    ...rest,
    investments: loadHoldings(profile?.id),
  };
}

type Row = Record<string, unknown> & { id: string };

/** กู้คืนข้อมูลจากไฟล์สำรอง: เพิ่มหรือทับรายการเดิมตามรหัส ไม่ลบข้อมูลที่มีอยู่ */
export async function restoreBackup(json: unknown, current: AppData, userId: string): Promise<number> {
  const b = json as Record<string, unknown>;
  if (!b || b.app !== 'MY FINANCE' || typeof b.version !== 'number') throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ MY FINANCE');
  const list = (k: keyof AppData) => (Array.isArray(b[k]) ? (b[k] as Row[]) : []);
  const uuidRe = /^[0-9a-f-]{36}$/i;
  const own = (r: Row): Row => {
    const { created_at: _c, updated_at: _u, ...x } = r;
    if (!uuidRe.test(String(x.id))) throw new Error('ข้อมูลในไฟล์สำรองไม่ถูกต้อง');
    return { ...x, id: String(x.id), user_id: userId };
  };
  let count = 0;
  // หมวดหมู่: ถ้าชื่อซ้ำกับที่มีอยู่ ให้ใช้หมวดเดิม
  const idMap = new Map<string, string>();
  for (const [key, cur] of [['incomeCategories', current.incomeCategories], ['expenseCategories', current.expenseCategories]] as const) {
    const rows = list(key).map(own).filter((r) => {
      const same = cur.find((c) => c.name === r.name);
      if (same) { idMap.set(r.id, same.id); return false; }
      return true;
    });
    await upsertRows(TABLES[key], rows); count += rows.length;
  }
  // บัญชี: บัญชีหลักในไฟล์ให้ใช้บัญชีหลักที่มีอยู่ ชื่อซ้ำให้ใช้บัญชีเดิม (ไฟล์สำรองรุ่นเก่าไม่มีบัญชี รายการจะเข้าบัญชีหลัก)
  const wMap = new Map<string, string>();
  if (current.wallets.length || list('wallets').length) {
    const rows = list('wallets').map(own).filter((r) => {
      const same = (r.is_default ? current.wallets.find((w) => w.is_default) : undefined) ?? current.wallets.find((w) => w.name === r.name);
      if (same) { wMap.set(r.id, same.id); return false; }
      return true;
    }).map((r) => ({ ...r, is_default: false }));
    if (rows.length) { await upsertRows(TABLES.wallets, rows); count += rows.length; }
  }
  const mapW = (id: unknown) => (id ? wMap.get(String(id)) ?? id : id);
  const mapCat = (r: Row): Row => ({
    ...r,
    ...('wallet_id' in r ? { wallet_id: mapW(r.wallet_id) } : {}),
    ...('from_wallet_id' in r ? { from_wallet_id: mapW(r.from_wallet_id), to_wallet_id: mapW(r.to_wallet_id) } : {}),
    ...(r.income_category_id ? { income_category_id: idMap.get(String(r.income_category_id)) ?? r.income_category_id } : {}),
    ...(r.expense_category_id ? { expense_category_id: idMap.get(String(r.expense_category_id)) ?? r.expense_category_id } : {}),
  });
  for (const key of ['debts', 'savingsGoals', 'bills', 'transactions', 'installments', 'debtPayments', 'savingsTx', 'budgets', 'quickEntries', 'walletTransfers'] as const) {
    let rows = list(key).map(own).map(mapCat);
    // ฐานข้อมูลยังไม่มีระบบบัญชี: เอา wallet_id ออก และข้ามการโอน
    if (!current.wallets.length) { if (key === 'walletTransfers') continue; rows = rows.map(({ wallet_id: _w, ...x }) => x as Row); }
    if (!rows.length) continue;
    if (key === 'budgets') // งบเดือนเดียวกันหมวดเดียวกันที่มีอยู่แล้ว ให้คงของเดิมไว้
      rows = rows.filter((r) => !current.budgets.some((x) => x.id !== r.id && x.month === r.month && (x.expense_category_id ?? null) === (r.expense_category_id ?? null)));
    await upsertRows(TABLES[key], rows); count += rows.length;
  }
  const p = b.profile as Record<string, unknown> | null;
  if (p) {
    const extra = current.wallets.length ? { ...(p.emergency_months ? { emergency_months: p.emergency_months } : {}), ...(p.salary_plan ? { salary_plan: p.salary_plan } : {}) } : {};
    await supabase.from('profiles').update({ display_name: p.display_name, salary_day: p.salary_day ?? null, ...extra }).eq('id', userId);
  }
  count += mergeHoldings(userId, b.investments);
  return count;
}
