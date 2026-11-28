import { pctOf } from '../money';
import type { Card, Cents, ISODate, Month } from '../models';
import { invoiceDates, invoiceDueMonth, type Parcel } from './installments';

export type InvoiceStatus = 'paga' | 'fechada' | 'aberta' | 'futura';

export interface Invoice {
  month: Month;
  closing: ISODate;
  due: ISODate;
  amount: Cents;
  status: InvoiceStatus;
  parcels: Parcel[];
}

export interface CardUsage {
  card: Card;
  used: Cents;
  available: Cents;
  pct: number | null;
  byCategory: { categoryId: string; amount: Cents; pctOfLimit: number | null }[];
  invoices: Invoice[];
  /** Primeira fatura ainda não vencida. */
  current: Invoice | null;
  /** Mês de vencimento da fatura que está recebendo compras hoje. */
  openMonth: Month;
}

export function cardUsage(card: Card, parcels: Parcel[], today: ISODate): CardUsage {
  const mine = parcels.filter((p) => p.expense.method === 'credito' && p.expense.cardId === card.id);
  const openMonth = invoiceDueMonth(today, card);

  const byMonth = new Map<Month, Parcel[]>();
  for (const p of mine) byMonth.set(p.cashMonth, [...(byMonth.get(p.cashMonth) ?? []), p]);

  const invoices: Invoice[] = [...byMonth.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, ps]) => {
      const { closing, due } = invoiceDates(month, card);
      let status: InvoiceStatus;
      if (due < today) status = 'paga';
      else if (closing <= today) status = 'fechada';
      else status = month === openMonth ? 'aberta' : 'futura';
      return { month, closing, due, amount: ps.reduce((s, p) => s + p.amount, 0), status, parcels: ps };
    });

  const pending = invoices.filter((i) => i.status !== 'paga');
  const used = pending.reduce((s, i) => s + i.amount, 0);

  const cat = new Map<string, Cents>();
  for (const p of pending.flatMap((i) => i.parcels)) {
    cat.set(p.expense.categoryId, (cat.get(p.expense.categoryId) ?? 0) + p.amount);
  }

  return {
    card,
    used,
    available: card.creditLimit - used,
    pct: pctOf(used, card.creditLimit),
    byCategory: [...cat.entries()]
      .map(([categoryId, amount]) => ({ categoryId, amount, pctOfLimit: pctOf(amount, card.creditLimit) }))
      .sort((a, b) => b.amount - a.amount),
    invoices,
    current: pending[0] ?? null,
    openMonth,
  };
}
