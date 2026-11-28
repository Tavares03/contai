import { addMonths, dateInMonth, dayOf, daysInMonth, monthOf } from '../dates';
import type { Card, Cents, Expense, ISODate, Month } from '../models';

/** Uma parcela de um gasto (gastos à vista têm exatamente uma). */
export interface Parcel {
  expense: Expense;
  index: number;
  count: number;
  amount: Cents;
  /** Mês em que conta no relatório "no que gastei". */
  consumptionMonth: Month;
  /** Mês em que o dinheiro sai (à vista: o próprio mês; crédito: mês de vencimento da fatura). */
  cashMonth: Month;
}

type CardDays = Pick<Card, 'closingDay' | 'dueDay'>;

export function splitAmount(total: Cents, n: number): Cents[] {
  const count = Math.max(1, Math.floor(n) || 1);
  const base = Math.floor(total / count);
  const rest = total - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + rest : base));
}

/** Mês de vencimento da fatura em que cai uma compra feita em `date`. */
export function invoiceDueMonth(date: ISODate, card: CardDays): Month {
  const month = monthOf(date);
  const closing = Math.min(card.closingDay, daysInMonth(month));
  const closingMonth = dayOf(date) < closing ? month : addMonths(month, 1);
  return card.dueDay > card.closingDay ? closingMonth : addMonths(closingMonth, 1);
}

export function invoiceDates(dueMonth: Month, card: CardDays): { closing: ISODate; due: ISODate } {
  const closingMonth = card.dueDay > card.closingDay ? dueMonth : addMonths(dueMonth, -1);
  return {
    closing: dateInMonth(closingMonth, card.closingDay),
    due: dateInMonth(dueMonth, card.dueDay),
  };
}

export function expenseParcels(e: Expense, card?: Card): Parcel[] {
  const month = monthOf(e.date);
  if (e.method !== 'credito') {
    return [{ expense: e, index: 0, count: 1, amount: e.amount, consumptionMonth: month, cashMonth: month }];
  }
  const firstCash = card ? invoiceDueMonth(e.date, card) : addMonths(month, 1);
  const amounts = splitAmount(e.amount, e.installments);
  return amounts.map((amount, index) => ({
    expense: e,
    index,
    count: amounts.length,
    amount,
    consumptionMonth: addMonths(month, index),
    cashMonth: addMonths(firstCash, index),
  }));
}
