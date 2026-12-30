import { Paperclip } from 'lucide-react';
import { CatIcon } from './CatIcon';
import type { Transaction } from '../lib/types';
import { useData } from '../context/DataContext';
import { catName } from '../lib/selectors';
import { Money } from './ui';

export function TxRow({ t, onClick }: { t: Transaction; onClick?: () => void }) {
  const { data } = useData();
  const inc = t.type === 'income';
  const time = new Date(t.occurred_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-1 py-2.5 text-left transition active:bg-black/[.03] dark:active:bg-white/5">
      <CatIcon name={catName(data, t)} income={inc} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium">{catName(data, t)}{t.receipt_path && <Paperclip size={13} className="text-neutral-400" />}</span>
        <span className="block truncate text-xs text-neutral-500">{time}{t.note ? ` · ${t.note}` : ''}</span>
      </span>
      <Money value={inc ? t.amount : -t.amount} sign className={`whitespace-nowrap font-game font-extrabold ${inc ? 'text-brand-600 dark:text-brand-300' : 'text-neutral-800 dark:text-neutral-100'}`} />
    </button>
  );
}
