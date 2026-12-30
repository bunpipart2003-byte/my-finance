import type { AppData, Transaction } from './types';

export function catName(d: AppData, t: Transaction): string {
  if (t.type === 'income') return d.incomeCategories.find((c) => c.id === t.income_category_id)?.name ?? 'รายรับอื่น ๆ';
  return d.expenseCategories.find((c) => c.id === t.expense_category_id)?.name ?? 'ค่าใช้จ่ายอื่น ๆ';
}
