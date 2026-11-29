import type { Cents, Income, Month } from '../models';

export function incomeAmountForMonth(income: Income, month: Month): Cents {
  if (income.kind === 'avulsa') return income.month === month ? income.amount : 0;
  if (income.kind === 'venda') return income.date.slice(0, 7) === month ? income.amount : 0;
  if (month < income.startMonth) return 0;
  if (income.endMonth && month > income.endMonth) return 0;
  let current: { from: Month; amount: Cents } | null = null;
  for (const entry of income.history) {
    if (entry.from <= month && (!current || entry.from > current.from)) current = entry;
  }
  return current?.amount ?? 0;
}

export function incomeForMonth(
  incomes: Income[],
  month: Month,
): { total: Cents; items: { income: Income; amount: Cents }[] } {
  const items = incomes
    .map((income) => ({ income, amount: incomeAmountForMonth(income, month) }))
    .filter((i) => i.amount > 0);
  return { total: items.reduce((s, i) => s + i.amount, 0), items };
}
