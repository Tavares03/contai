import { DEFAULT_BUSINESS_GOALS } from '../data/defaults';
import type { Brand, FinanceData, IncomeVenda } from '../models';
import { allocatedTo, brandBreakdown, brandShares, inBrand, scopeData, splitByShares } from './brands';
import { businessMonth } from './business';
import { exp } from './fixtures';
import { allParcels } from './summary';

const carne: Brand = { id: 'carne', name: 'Carne', color: '#eb6834' };
const frango: Brand = { id: 'frango', name: 'Frango', color: '#eda100' };
const brands = [carne, frango];

const venda = (date: string, amount: number, brandId: string | null): IncomeVenda => ({
  id: `v-${date}-${amount}-${brandId}`,
  name: 'Vendas',
  kind: 'venda',
  date,
  amount,
  ...(brandId ? { brandId } : {}),
});

function data(): FinanceData {
  return {
    categories: [],
    cards: [],
    goals: DEFAULT_BUSINESS_GOALS,
    incomes: [venda('2026-11-10', 900000, 'carne'), venda('2026-11-11', 600000, 'frango')],
    expenses: [
      exp({ amount: 300000, date: '2026-11-05', brandId: 'carne' }),
      exp({ amount: 300000, date: '2026-11-05', brandId: 'frango' }),
      exp({ amount: 300000, date: '2026-11-05' }), // aluguel: geral
    ],
  };
}

describe('marcas', () => {
  it('filtro: todas, uma marca, geral', () => {
    expect(inBrand({ brandId: 'carne' }, 'todas')).toBe(true);
    expect(inBrand({ brandId: 'carne' }, 'carne')).toBe(true);
    expect(inBrand({ brandId: 'carne' }, 'frango')).toBe(false);
    expect(inBrand({}, 'geral')).toBe(true);
    expect(inBrand({ brandId: 'carne' }, 'geral')).toBe(false);
    expect(scopeData(data(), 'geral').expenses).toHaveLength(1);
  });

  it('parte de cada marca pelo que entrou; sem entradas, divide igual', () => {
    expect(brandShares(data(), '2026-11', brands)).toEqual(new Map([['carne', 0.6], ['frango', 0.4]]));
    expect(brandShares(data(), '2026-10', brands)).toEqual(new Map([['carne', 0.5], ['frango', 0.5]]));
  });

  it('divide sem perder centavos', () => {
    const split = splitByShares(100, new Map([['a', 1 / 3], ['b', 1 / 3], ['c', 1 / 3]]));
    expect([...split.values()].reduce((a, b) => a + b, 0)).toBe(100);
    expect([...split.values()].sort()).toEqual([33, 33, 34]);
  });

  it('lucro por marca com os custos gerais divididos (exemplo do Frango)', () => {
    const b = brandBreakdown(data(), '2026-11', brands);
    expect(b.generalCashOut).toBe(300000);
    expect(b.rows.map((r) => [r.brand.id, r.revenue, r.direct, r.allocated, r.profit])).toEqual([
      ['carne', 900000, 300000, 180000, 420000],
      ['frango', 600000, 300000, 120000, 180000],
    ]);
    // A soma das marcas bate com o negócio inteiro.
    const total = businessMonth(data(), '2026-11', allParcels(data()), []);
    expect(b.rows.reduce((s, r) => s + r.profit, 0)).toBe(total.profit);
  });

  it('businessMonth de uma marca inclui a parte dela nos gerais', () => {
    const d = data();
    const scoped = scopeData(d, 'frango');
    const m = businessMonth(scoped, '2026-11', allParcels(scoped), [], (month) => allocatedTo(d, month, brands, 'frango'));
    expect(m).toMatchObject({ revenue: 600000, allocated: 120000, costs: 420000, profit: 180000 });
  });
});
