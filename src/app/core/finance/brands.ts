/**
 * Marcas de um negócio: filtro e divisão dos custos gerais (sem marca)
 * entre as marcas, pela parte de cada uma no que entrou no mês.
 */
import { pctOf } from '../money';
import type { Brand, Branded, Cents, FinanceData, Month } from '../models';
import { incomeAmountForMonth } from './incomes';
import { allParcels, monthSummary, type MonthSummary } from './summary';

/** 'todas', 'geral' (sem marca) ou o id de uma marca. */
export type BrandFilter = string;
export const ALL_BRANDS: BrandFilter = 'todas';
export const GENERAL: BrandFilter = 'geral';

export function inBrand(item: Branded, filter: BrandFilter): boolean {
  if (filter === ALL_BRANDS) return true;
  if (filter === GENERAL) return !item.brandId;
  return item.brandId === filter;
}

/** Os dados do negócio só com os lançamentos do filtro. */
export function scopeData(d: FinanceData, filter: BrandFilter): FinanceData {
  if (filter === ALL_BRANDS) return d;
  return { ...d, expenses: d.expenses.filter((e) => inBrand(e, filter)), incomes: d.incomes.filter((i) => inBrand(i, filter)) };
}

/** O que entrou em cada marca no mês. */
export function brandRevenue(d: FinanceData, month: Month, brands: Brand[]): Map<string, Cents> {
  const out = new Map<string, Cents>(brands.map((b) => [b.id, 0]));
  for (const i of d.incomes) {
    if (!i.brandId || !out.has(i.brandId)) continue;
    out.set(i.brandId, (out.get(i.brandId) ?? 0) + incomeAmountForMonth(i, month));
  }
  return out;
}

/** Parte de cada marca (0–1) pelo que entrou no mês. Sem entradas, todas dividem igual. */
export function brandShares(d: FinanceData, month: Month, brands: Brand[]): Map<string, number> {
  const rev = brandRevenue(d, month, brands);
  const total = [...rev.values()].reduce((a, b) => a + b, 0);
  const n = brands.length;
  return new Map(brands.map((b) => [b.id, total > 0 ? (rev.get(b.id) ?? 0) / total : n ? 1 / n : 0]));
}

/**
 * Divide `amount` pelas partes sem perder centavos (o resto vai para as maiores frações),
 * para que a soma das partes seja exatamente o total.
 */
export function splitByShares(amount: Cents, shares: Map<string, number>): Map<string, Cents> {
  const entries = [...shares];
  const raw = entries.map(([id, s]) => ({ id, exact: amount * s, base: Math.floor(amount * s) }));
  let rest = amount - raw.reduce((t, r) => t + r.base, 0);
  const byFraction = [...raw].sort((a, b) => b.exact - b.base - (a.exact - a.base));
  const extra = new Map<string, number>();
  for (const r of byFraction) {
    if (rest <= 0) break;
    if (r.exact - r.base > 0) {
      extra.set(r.id, 1);
      rest -= 1;
    }
  }
  return new Map(raw.map((r) => [r.id, r.base + (extra.get(r.id) ?? 0)]));
}

export interface GeneralCosts {
  /** Saídas do mês sem marca (custos gerais). */
  cashOut: Cents;
  /** Consumo do mês sem marca (por categoria no relatório). */
  summary: MonthSummary;
}

export function generalCosts(d: FinanceData, month: Month): GeneralCosts {
  const g = scopeData(d, GENERAL);
  const summary = monthSummary(g, month, allParcels(g));
  return { cashOut: summary.cashOut.total, summary };
}

/** Quanto dos custos gerais do mês cabe à marca. */
export function allocatedTo(d: FinanceData, month: Month, brands: Brand[], brandId: string): Cents {
  if (!brands.some((b) => b.id === brandId)) return 0;
  const general = generalCosts(d, month).cashOut;
  if (!general) return 0;
  return splitByShares(general, brandShares(d, month, brands)).get(brandId) ?? 0;
}

export interface BrandRow {
  brand: Brand;
  /** O que entrou na marca. */
  revenue: Cents;
  /** Saídas da própria marca. */
  direct: Cents;
  /** Parte dos custos gerais. */
  allocated: Cents;
  profit: Cents;
  margin: number | null;
  /** Parte da marca no que entrou (%). */
  sharePct: number;
}

export interface BrandBreakdown {
  rows: BrandRow[];
  /** Entradas sem marca (contam no total do negócio, mas em nenhuma marca). */
  generalRevenue: Cents;
  generalCashOut: Cents;
}

/** Resultado de cada marca no mês, com os custos gerais divididos. */
export function brandBreakdown(d: FinanceData, month: Month, brands: Brand[]): BrandBreakdown {
  const general = generalCosts(d, month);
  const shares = brandShares(d, month, brands);
  const split = splitByShares(general.cashOut, shares);
  const rows = brands.map((brand) => {
    const scoped = scopeData(d, brand.id);
    const s = monthSummary(scoped, month, allParcels(scoped));
    const allocated = split.get(brand.id) ?? 0;
    const profit = s.income - s.cashOut.total - allocated;
    return {
      brand,
      revenue: s.income,
      direct: s.cashOut.total,
      allocated,
      profit,
      margin: pctOf(profit, s.income),
      sharePct: (shares.get(brand.id) ?? 0) * 100,
    };
  });
  return { rows, generalRevenue: general.summary.income, generalCashOut: general.cashOut };
}
