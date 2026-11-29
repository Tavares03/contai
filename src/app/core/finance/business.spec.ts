import type { FinanceData, IncomeVenda } from '../models';
import { DEFAULT_BUSINESS_GOALS } from '../data/defaults';
import { businessInsights, businessMonth, compareBusiness, salesStats } from './business';
import { exp } from './fixtures';
import { allParcels } from './summary';

const venda = (date: string, amount: number, id = `v${date}${amount}`): IncomeVenda => ({ id, name: 'Vendas do dia', kind: 'venda', date, amount });

function data(p: Partial<FinanceData>): FinanceData {
  return { categories: [], cards: [], expenses: [], incomes: [], goals: DEFAULT_BUSINESS_GOALS, ...p };
}

describe('Negócio', () => {
  it('vendas por dia: total, média, melhor dia', () => {
    const s = salesStats([venda('2026-11-06', 400000), venda('2026-11-07', 300000), venda('2026-11-07', 50000), venda('2026-10-01', 1)], '2026-11');
    expect(s).toMatchObject({ total: 750000, days: 2, avgPerDay: 375000, best: { date: '2026-11-06', amount: 400000 } });
  });

  it('lucro = entradas − saídas; retiradas ficam de fora dos custos', () => {
    const d = data({
      incomes: [venda('2026-10-10', 500000), venda('2026-11-06', 400000), venda('2026-11-07', -0 + 300000)],
      expenses: [exp({ amount: 200000, date: '2026-10-05' }), exp({ amount: 200000, date: '2026-11-05' })],
    });
    const parcels = allParcels(d);
    const retirada = exp({ amount: 50000, date: '2026-11-20', categoryId: 'cat-n-retirada' });
    const nov = businessMonth(d, '2026-11', parcels, [retirada]);
    expect(nov).toMatchObject({ revenue: 700000, sales: 700000, costs: 200000, profit: 500000, withdrawals: 50000, cashLeft: 450000 });
    const cmp = compareBusiness(d, '2026-11', parcels, [retirada], nov);
    expect(cmp.prev.profit).toBe(300000);
    expect(cmp.profitDiff).toBe(200000);
    expect(cmp.avgCosts).toBe(200000);
  });

  it('frase do exemplo: mês passado foi melhor', () => {
    const d = data({
      incomes: [venda('2026-10-10', 500000), venda('2026-11-06', 300000)],
      expenses: [exp({ amount: 200000, date: '2026-10-05' }), exp({ amount: 200000, date: '2026-11-05' })],
    });
    const parcels = allParcels(d);
    const nov = businessMonth(d, '2026-11', parcels, []);
    const cmp = compareBusiness(d, '2026-11', parcels, [], nov);
    const fmt = (c: number) => `R$${c / 100}`;
    const phrases = businessInsights(nov, cmp, salesStats(d.incomes as IncomeVenda[], '2026-11'), { month: 'novembro', prevMonth: 'outubro', category: () => 'Insumos' }, fmt, (n) => `${Math.round(n ?? 0)}%`);
    expect(phrases).toContain('O lucro foi de R$1000, R$2000 a menos que em outubro (R$3000).');
    expect(phrases.some((p) => p.startsWith('Em média você gasta R$2000 por mês') || p.startsWith('Os custos ficaram na média'))).toBe(true);
  });
});
