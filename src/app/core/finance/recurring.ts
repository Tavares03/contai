import { addMonths, dateInMonth, monthOf } from '../dates';
import type { Expense, ISODate, Month, RecurringExpense } from '../models';

/** No máximo isso de meses atrasados de uma vez (evita lançar anos por engano). */
const MAX_BACKFILL = 36;

export function recurringExpenseId(recurringId: string, month: Month): string {
  return `fx${recurringId}${month.replace('-', '')}`;
}

/** Ocorrências que já deviam ter entrado (até hoje) e ainda não foram lançadas. */
export function dueOccurrences(r: RecurringExpense, today: ISODate): { month: Month; date: ISODate }[] {
  const nowMonth = monthOf(today);
  let m = r.lastMonth ? addMonths(r.lastMonth, 1) : r.startMonth;
  const out: { month: Month; date: ISODate }[] = [];
  while (m <= nowMonth && (!r.endMonth || m <= r.endMonth) && out.length < MAX_BACKFILL) {
    const date = dateInMonth(m, r.day);
    if (date > today) break;
    out.push({ month: m, date });
    m = addMonths(m, 1);
  }
  return out;
}

/** Próxima data em que o gasto fixo entra, ou null se já acabou. */
export function nextOccurrence(r: RecurringExpense, today: ISODate): ISODate | null {
  const pending = r.lastMonth ? addMonths(r.lastMonth, 1) : r.startMonth;
  const m = pending < monthOf(today) ? monthOf(today) : pending;
  if (r.endMonth && m > r.endMonth) return null;
  return dateInMonth(m, r.day);
}

export function isActiveRecurring(r: RecurringExpense, today: ISODate): boolean {
  return nextOccurrence(r, today) !== null;
}

export function occurrenceExpense(r: RecurringExpense, month: Month, date: ISODate, now: number): Expense {
  return {
    id: recurringExpenseId(r.id, month),
    description: r.description,
    amount: r.amount,
    date,
    categoryId: r.categoryId,
    method: r.method,
    cardId: r.method === 'debito' || r.method === 'credito' ? (r.cardId ?? null) : null,
    installments: 1,
    createdAt: now,
    recurringId: r.id,
    ...(r.space ? { space: r.space } : {}),
    ...(r.space && r.brandId ? { brandId: r.brandId } : {}),
  };
}
