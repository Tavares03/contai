import { addMonths, monthName } from '../dates';
import { formatBRL, formatPct, pctOf } from '../money';
import type { Category, Cents, FinanceData, Month } from '../models';
import type { Parcel } from './installments';
import { allParcels, monthSummary, type MonthSummary } from './summary';

export function pctChange(current: Cents, previous: Cents): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

export interface CategoryComparison {
  categoryId: string;
  amount: Cents;
  prev: Cents;
  avg3: Cents;
  vsPrev: number | null;
  vsAvg3: number | null;
}

export interface MonthComparison {
  prevMonth: Month;
  prevSpent: Cents;
  avg3Spent: Cents;
  totalVsPrev: number | null;
  totalVsAvg3: number | null;
  categories: CategoryComparison[];
}

function consumptionByCategory(parcels: Parcel[], month: Month): Map<string, Cents> {
  const m = new Map<string, Cents>();
  for (const p of parcels) {
    if (p.consumptionMonth !== month) continue;
    m.set(p.expense.categoryId, (m.get(p.expense.categoryId) ?? 0) + p.amount);
  }
  return m;
}

const sum = (m: Map<string, Cents>) => [...m.values()].reduce((s, v) => s + v, 0);

export function compareMonth(d: FinanceData, month: Month, parcels: Parcel[] = allParcels(d)): MonthComparison {
  const prevMonth = addMonths(month, -1);
  const current = consumptionByCategory(parcels, month);
  const prev = consumptionByCategory(parcels, prevMonth);

  // Média dos até 3 meses anteriores que tiveram algum gasto.
  const window = [1, 2, 3]
    .map((n) => consumptionByCategory(parcels, addMonths(month, -n)))
    .filter((m) => sum(m) > 0);
  const avgOf = (id: string) =>
    window.length ? Math.round(window.reduce((s, m) => s + (m.get(id) ?? 0), 0) / window.length) : 0;
  const avg3Spent = window.length ? Math.round(window.reduce((s, m) => s + sum(m), 0) / window.length) : 0;

  const ids = new Set([...current.keys(), ...prev.keys()]);
  const categories = [...ids]
    .map((categoryId) => {
      const amount = current.get(categoryId) ?? 0;
      const p = prev.get(categoryId) ?? 0;
      const avg3 = avgOf(categoryId);
      return { categoryId, amount, prev: p, avg3, vsPrev: pctChange(amount, p), vsAvg3: pctChange(amount, avg3) };
    })
    .sort((a, b) => b.amount - a.amount || b.prev - a.prev);

  const spent = sum(current);
  const prevSpent = sum(prev);
  return {
    prevMonth,
    prevSpent,
    avg3Spent,
    totalVsPrev: pctChange(spent, prevSpent),
    totalVsAvg3: pctChange(spent, avg3Spent),
    categories,
  };
}

export interface HistoryPoint {
  month: Month;
  spent: Cents;
  income: Cents;
  cashOut: Cents;
}

export function history(d: FinanceData, month: Month, n = 6, parcels: Parcel[] = allParcels(d)): HistoryPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const m = addMonths(month, i - (n - 1));
    const s = monthSummary(d, m, parcels);
    return { month: m, spent: s.spent, income: s.income, cashOut: s.cashOut.total };
  });
}

/** Frases curtas que resumem o mês. */
export function insights(s: MonthSummary, c: MonthComparison, categories: Category[]): string[] {
  if (s.spent === 0) return [];
  const name = (id: string) =>
    categories.find((x) => x.id === id)?.name ?? (id === 'pendente' ? 'Pendente de categoria' : 'Sem categoria');
  const prevName = monthName(c.prevMonth);
  const out: string[] = [];

  const top = s.byCategory[0];
  if (top) {
    out.push(
      top.pctOfIncome !== null
        ? `${name(top.categoryId)} foi onde você mais gastou: ${formatPct(top.pctOfIncome)} da sua renda.`
        : `${name(top.categoryId)} foi onde você mais gastou: ${formatBRL(top.amount)}.`,
    );
  }

  if (c.totalVsPrev !== null && Math.abs(c.totalVsPrev) >= 1) {
    const more = c.totalVsPrev > 0;
    out.push(
      `No total, você gastou ${formatPct(Math.abs(c.totalVsPrev))} ${more ? 'a mais' : 'a menos'} que em ${prevName}.`,
    );
  }

  const compared = c.categories.filter((x) => x.vsPrev !== null && Math.abs(x.vsPrev) >= 10);
  const up = [...compared].sort((a, b) => b.amount - b.prev - (a.amount - a.prev))[0];
  if (up && up.amount > up.prev) {
    out.push(`${name(up.categoryId)} subiu ${formatPct(up.vsPrev)} em relação a ${prevName}.`);
  }
  const down = [...compared].sort((a, b) => a.amount - a.prev - (b.amount - b.prev))[0];
  if (down && down.amount < down.prev) {
    out.push(`${name(down.categoryId)} caiu ${formatPct(Math.abs(down.vsPrev!))} em relação a ${prevName}.`);
  }

  if (s.income > 0 && s.balance < 0) {
    out.push(`As saídas do mês passaram a renda em ${formatBRL(-s.balance)}.`);
  } else if (s.income > 0) {
    out.push(`Sobraram ${formatPct(pctOf(s.balance, s.income))} da renda depois das saídas do mês.`);
  }
  return out;
}
