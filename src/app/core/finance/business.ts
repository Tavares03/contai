/**
 * Contas do Negócio: vendas por dia, lucro e retiradas.
 * Usa o mesmo resumo do mês do Pessoal (renda = vendas + receitas; saídas = custos).
 */
import { addMonths, monthOf } from '../dates';
import { pctOf } from '../money';
import type { Cents, Expense, FinanceData, IncomeVenda, ISODate, Month } from '../models';
import { pctChange } from './compare';
import type { Parcel } from './installments';
import { monthSummary, type MonthSummary } from './summary';

export interface SalesStats {
  total: Cents;
  /** Dias diferentes com venda lançada. */
  days: number;
  avgPerDay: Cents;
  best: { date: ISODate; amount: Cents } | null;
  /** Média por dia da semana (0 = domingo), só dos dias com venda. */
  byWeekday: { weekday: number; avg: Cents; days: number }[];
}

const weekdayOf = (date: ISODate) => new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)).getDay();

export function salesStats(sales: IncomeVenda[], month: Month): SalesStats {
  const byDay = new Map<ISODate, Cents>();
  for (const s of sales) if (monthOf(s.date) === month) byDay.set(s.date, (byDay.get(s.date) ?? 0) + s.amount);
  const total = [...byDay.values()].reduce((a, b) => a + b, 0);
  let best: SalesStats['best'] = null;
  for (const [date, amount] of byDay) if (!best || amount > best.amount) best = { date, amount };
  const wd = new Map<number, { sum: Cents; days: number }>();
  for (const [date, amount] of byDay) {
    const w = weekdayOf(date);
    const cur = wd.get(w) ?? { sum: 0, days: 0 };
    wd.set(w, { sum: cur.sum + amount, days: cur.days + 1 });
  }
  return {
    total,
    days: byDay.size,
    avgPerDay: byDay.size ? Math.round(total / byDay.size) : 0,
    best,
    byWeekday: [...wd]
      .map(([weekday, v]) => ({ weekday, avg: Math.round(v.sum / v.days), days: v.days }))
      .sort((a, b) => b.avg - a.avg),
  };
}

export interface BusinessMonth {
  month: Month;
  summary: MonthSummary;
  /** Vendas do dia a dia. */
  sales: Cents;
  /** Receitas por mês (contratos, avulsas). */
  receipts: Cents;
  /** Tudo o que entrou. */
  revenue: Cents;
  /** Saídas do mês (custos à vista + faturas que vencem), já com a parte dos custos gerais. */
  costs: Cents;
  /** Parte dos custos gerais (sem marca) que cabe a esta marca. 0 fora do filtro de marca. */
  allocated: Cents;
  /** Entrou − saiu (antes das retiradas). */
  profit: Cents;
  /** Lucro sobre o que entrou (%). */
  margin: number | null;
  withdrawals: Cents;
  /** O que ficou no caixa depois das retiradas. */
  cashLeft: Cents;
}

/** Quanto dos custos gerais cabe à marca filtrada em cada mês (0 sem filtro). */
export type AllocationFn = (month: Month) => Cents;
const NO_ALLOCATION: AllocationFn = () => 0;

export function businessMonth(
  d: FinanceData,
  month: Month,
  parcels: Parcel[],
  withdrawals: Expense[],
  allocation: AllocationFn = NO_ALLOCATION,
): BusinessMonth {
  const summary = monthSummary(d, month, parcels);
  const allocated = allocation(month);
  const costs = summary.cashOut.total + allocated;
  const profit = summary.income - costs;
  const sales = d.incomes
    .filter((i): i is IncomeVenda => i.kind === 'venda' && monthOf(i.date) === month)
    .reduce((s, i) => s + i.amount, 0);
  const w = withdrawals.filter((e) => monthOf(e.date) === month).reduce((s, e) => s + e.amount, 0);
  return {
    month,
    summary,
    sales,
    receipts: summary.income - sales,
    revenue: summary.income,
    costs,
    allocated,
    profit,
    margin: pctOf(profit, summary.income),
    withdrawals: w,
    cashLeft: profit - w,
  };
}

export interface BusinessComparison {
  prev: BusinessMonth;
  /** Média dos até 3 meses anteriores que tiveram movimento. */
  avgRevenue: Cents;
  avgCosts: Cents;
  avgProfit: Cents;
  revenueVsPrev: number | null;
  costsVsPrev: number | null;
  /** Diferença de lucro em reais (lucro pode ser negativo, então % engana). */
  profitDiff: Cents;
}

export function compareBusiness(
  d: FinanceData,
  month: Month,
  parcels: Parcel[],
  withdrawals: Expense[],
  current?: BusinessMonth,
  allocation: AllocationFn = NO_ALLOCATION,
): BusinessComparison {
  current ??= businessMonth(d, month, parcels, withdrawals, allocation);
  const prev = businessMonth(d, addMonths(month, -1), parcels, withdrawals, allocation);
  const window = [1, 2, 3]
    .map((n) => businessMonth(d, addMonths(month, -n), parcels, withdrawals, allocation))
    .filter((m) => m.revenue > 0 || m.costs > 0);
  const avg = (fn: (m: BusinessMonth) => number) =>
    window.length ? Math.round(window.reduce((s, m) => s + fn(m), 0) / window.length) : 0;
  return {
    prev,
    avgRevenue: avg((m) => m.revenue),
    avgCosts: avg((m) => m.costs),
    avgProfit: avg((m) => m.profit),
    revenueVsPrev: pctChange(current.revenue, prev.revenue),
    costsVsPrev: pctChange(current.costs, prev.costs),
    profitDiff: current.profit - prev.profit,
  };
}

export function businessHistory(
  d: FinanceData,
  month: Month,
  parcels: Parcel[],
  withdrawals: Expense[],
  n = 6,
  allocation: AllocationFn = NO_ALLOCATION,
): BusinessMonth[] {
  return Array.from({ length: n }, (_, i) =>
    businessMonth(d, addMonths(month, i - (n - 1)), parcels, withdrawals, allocation),
  );
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const weekdayName = (w: number) => WEEKDAYS[w] ?? '';

/** Frases curtas que resumem o mês do Negócio. */
export function businessInsights(
  cur: BusinessMonth,
  cmp: BusinessComparison,
  stats: SalesStats,
  names: { month: string; prevMonth: string; category: (id: string) => string },
  fmt: (c: Cents) => string,
  pct: (n: number | null) => string,
): string[] {
  const out: string[] = [];
  if (cur.revenue === 0 && cur.costs === 0) return out;

  if (cur.revenue > 0) {
    if (cmp.revenueVsPrev !== null && Math.abs(cmp.revenueVsPrev) >= 1) {
      const more = cmp.revenueVsPrev > 0;
      out.push(
        `Entraram ${fmt(cur.revenue)} em ${names.month}, ${pct(Math.abs(cmp.revenueVsPrev))} ${more ? 'a mais' : 'a menos'} que em ${names.prevMonth}.`,
      );
    } else {
      out.push(`Entraram ${fmt(cur.revenue)} em ${names.month}.`);
    }
  }

  const prevHad = cmp.prev.revenue > 0 || cmp.prev.costs > 0;
  if (cur.profit >= 0) {
    let s = `O lucro foi de ${fmt(cur.profit)}`;
    if (prevHad && cmp.profitDiff !== 0) {
      s += `, ${fmt(Math.abs(cmp.profitDiff))} ${cmp.profitDiff > 0 ? 'a mais' : 'a menos'} que em ${names.prevMonth} (${fmt(cmp.prev.profit)})`;
    }
    out.push(`${s}.`);
  } else {
    out.push(`As saídas passaram as entradas em ${fmt(-cur.profit)}: o mês fechou no prejuízo.`);
  }

  if (cmp.avgCosts > 0) {
    const diff = cur.costs - cmp.avgCosts;
    const near = Math.abs(diff) < cmp.avgCosts * 0.05;
    out.push(
      near
        ? `Os custos ficaram na média dos últimos meses (${fmt(cmp.avgCosts)}).`
        : `Em média você gasta ${fmt(cmp.avgCosts)} por mês; neste mês foram ${fmt(cur.costs)} (${fmt(Math.abs(diff))} ${diff > 0 ? 'a mais' : 'a menos'}).`,
    );
  }

  const top = cur.summary.byCategory[0];
  if (top && cur.revenue > 0) {
    out.push(`${names.category(top.categoryId)} foi o maior custo: ${pct(top.pctOfIncome)} do que entrou.`);
  }

  if (stats.days >= 3 && stats.best) {
    const best = stats.byWeekday[0];
    const day = best && best.days >= 2 ? ` ${weekdayName(best.weekday).replace(/^./, (c) => c.toUpperCase())} costuma ser o dia mais forte.` : '';
    out.push(`Média de ${fmt(stats.avgPerDay)} por dia com venda (${stats.days} dias).${day}`);
  }

  if (cur.withdrawals > 0) {
    out.push(`Você retirou ${fmt(cur.withdrawals)} para você; ficou ${fmt(cur.cashLeft)} no caixa.`);
  }
  return out;
}
