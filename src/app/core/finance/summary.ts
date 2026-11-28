import { pctOf } from '../money';
import type { Cents, FinanceData, Income, Month, PaymentMethod } from '../models';
import { incomeForMonth } from './incomes';
import { expenseParcels, type Parcel } from './installments';

export interface CategoryTotal {
  categoryId: string;
  amount: Cents;
  pctOfSpent: number | null;
  pctOfIncome: number | null;
}

export interface MonthSummary {
  month: Month;
  income: Cents;
  incomeItems: { income: Income; amount: Cents }[];
  /** Consumo do mês ("no que gastei"). */
  spent: Cents;
  byCategory: CategoryTotal[];
  byMethod: { method: PaymentMethod; amount: Cents; pct: number | null }[];
  byCard: { cardId: string; amount: Cents; pct: number | null }[];
  /** O que sai do bolso no mês: à vista + faturas que vencem no mês. */
  cashOut: { upfront: Cents; invoices: Cents; total: Cents };
  balance: Cents;
  cashOutPctOfIncome: number | null;
  /** Parcelas que contam no consumo deste mês. */
  parcels: Parcel[];
}

export function allParcels(d: FinanceData): Parcel[] {
  const cards = new Map(d.cards.map((c) => [c.id, c]));
  return d.expenses.flatMap((e) => expenseParcels(e, e.cardId ? cards.get(e.cardId) : undefined));
}

function group<K extends string>(items: Parcel[], key: (p: Parcel) => K | null | undefined): Map<K, Cents> {
  const m = new Map<K, Cents>();
  for (const p of items) {
    const k = key(p);
    if (k) m.set(k, (m.get(k) ?? 0) + p.amount);
  }
  return m;
}

const byAmountDesc = <T extends { amount: Cents }>(a: T, b: T) => b.amount - a.amount;

export function monthSummary(d: FinanceData, month: Month, parcels: Parcel[] = allParcels(d)): MonthSummary {
  const { total: income, items: incomeItems } = incomeForMonth(d.incomes, month);
  const consumed = parcels.filter((p) => p.consumptionMonth === month);
  const spent = consumed.reduce((s, p) => s + p.amount, 0);

  const byCategory = [...group(consumed, (p) => p.expense.categoryId)]
    .map(([categoryId, amount]) => ({
      categoryId,
      amount,
      pctOfSpent: pctOf(amount, spent),
      pctOfIncome: pctOf(amount, income),
    }))
    .sort(byAmountDesc);

  const byMethod = [...group(consumed, (p) => p.expense.method)]
    .map(([method, amount]) => ({ method, amount, pct: pctOf(amount, spent) }))
    .sort(byAmountDesc);

  const byCard = [...group(consumed, (p) => p.expense.cardId)]
    .map(([cardId, amount]) => ({ cardId, amount, pct: pctOf(amount, spent) }))
    .sort(byAmountDesc);

  let upfront = 0;
  let invoices = 0;
  for (const p of parcels) {
    if (p.cashMonth !== month) continue;
    if (p.expense.method === 'credito') invoices += p.amount;
    else upfront += p.amount;
  }
  const cashTotal = upfront + invoices;

  return {
    month,
    income,
    incomeItems,
    spent,
    byCategory,
    byMethod,
    byCard,
    cashOut: { upfront, invoices, total: cashTotal },
    balance: income - cashTotal,
    cashOutPctOfIncome: pctOf(cashTotal, income),
    parcels: consumed,
  };
}
