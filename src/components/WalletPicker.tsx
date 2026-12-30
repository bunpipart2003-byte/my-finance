import { Banknote, Building2, Smartphone, Wallet as WalletIcon } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Field } from './ui';
import type { AppData, WalletKind } from '../lib/types';
import { clsx } from '../lib/format';

export const KIND_LABEL: Record<WalletKind, string> = { cash: 'เงินสด', bank: 'บัญชีธนาคาร', ewallet: 'e-Wallet', other: 'อื่น ๆ' };
export const KindIcon = ({ kind, size = 18 }: { kind: WalletKind; size?: number }) =>
  kind === 'bank' ? <Building2 size={size} /> : kind === 'ewallet' ? <Smartphone size={size} /> : kind === 'cash' ? <Banknote size={size} /> : <WalletIcon size={size} />;

export const defaultWalletId = (d: AppData) => d.wallets.find((w) => w.is_default)?.id ?? d.wallets[0]?.id ?? '';
/** ใส่ wallet_id ในข้อมูลที่บันทึกเฉพาะเมื่อฐานข้อมูลมีระบบบัญชีแล้ว */
export const walletField = (ready: boolean, id: string) => (ready && id ? { wallet_id: id } : {});

/** เลือกบัญชีที่เงินเข้า/ออก แสดงเมื่อมีมากกว่า 1 บัญชี */
export function WalletPicker({ value, onChange, label = 'บัญชี' }: { value: string; onChange: (id: string) => void; label?: string }) {
  const { data, walletReady } = useData();
  const list = data.wallets.filter((w) => !w.archived || w.id === value);
  if (!walletReady || list.length < 2) return null;
  return (
    <Field label={label}>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {list.map((w) => (
          <button type="button" key={w.id} onClick={() => onChange(w.id)}
            className={clsx('press flex flex-none items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium ring-1 transition',
              value === w.id ? 'bg-brand-600 text-white ring-brand-600' : 'bg-black/[.03] ring-black/10 dark:bg-white/5 dark:ring-white/10')}>
            <KindIcon kind={w.kind} size={16} />{w.name}
          </button>
        ))}
      </div>
    </Field>
  );
}
