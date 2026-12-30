import { ArrowDownLeft, ArrowUpRight, Paperclip } from 'lucide-react';
import type { Transaction } from '../lib/types';
import { useData } from '../context/DataContext';
import { catName } from '../lib/selectors';
import { Money } from './ui';

export function TxRow({ t, onClick }: { t: Transaction; onClick?: () => void }) {
  const { data } = useData();
  const inc = t.type === 'income';
  const time = new Date(t.occurred_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
      <span className={`grid h-11 w-11 flex-none place-items-center rounded-2xl ${inc ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300'}`}>
        {inc ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium">{catName(data, t)}{t.receipt_path && <Paperclip size={13} className="text-neutral-400" />}</span>
        <span className="block truncate text-xs text-neutral-500">{time}{t.note ? ` · ${t.note}` : ''}</span>
      </span>
      <Money value={inc ? t.amount : -t.amount} sign className={`whitespace-nowrap font-semibold ${inc ? 'text-brand-600 dark:text-brand-300' : 'text-orange-600 dark:text-orange-300'}`} />
    </button>
  );
}
