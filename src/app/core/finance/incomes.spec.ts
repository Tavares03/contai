import type { Income, IncomeFixa } from '../models';
import { incomeAmountForMonth, incomeForMonth } from './incomes';

const salario: IncomeFixa = {
  id: 'i1',
  name: 'Salário',
  kind: 'fixa',
  startMonth: '2026-01',
  endMonth: null,
  history: [
    { from: '2026-01', amount: 150000 },
    { from: '2026-06', amount: 180000 },
  ],
};

describe('incomeAmountForMonth', () => {
  it('fixa vale a partir do início com o valor vigente', () => {
    expect(incomeAmountForMonth(salario, '2025-12')).toBe(0);
    expect(incomeAmountForMonth(salario, '2026-03')).toBe(150000);
    expect(incomeAmountForMonth(salario, '2026-06')).toBe(180000);
    expect(incomeAmountForMonth(salario, '2027-01')).toBe(180000);
  });

  it('fixa encerrada para de contar depois do fim', () => {
    const encerrada = { ...salario, endMonth: '2026-08' };
    expect(incomeAmountForMonth(encerrada, '2026-08')).toBe(180000);
    expect(incomeAmountForMonth(encerrada, '2026-09')).toBe(0);
  });

  it('histórico fora de ordem também funciona', () => {
    const bagunçada = { ...salario, history: [...salario.history].reverse() };
    expect(incomeAmountForMonth(bagunçada, '2026-07')).toBe(180000);
    expect(incomeAmountForMonth(bagunçada, '2026-02')).toBe(150000);
  });

  it('avulsa só no mês dela', () => {
    const freela: Income = { id: 'i2', name: 'Freela', kind: 'avulsa', month: '2026-11', amount: 50000 };
    expect(incomeAmountForMonth(freela, '2026-11')).toBe(50000);
    expect(incomeAmountForMonth(freela, '2026-12')).toBe(0);
  });
});

describe('incomeForMonth', () => {
  it('soma fixas e avulsas e lista só as que têm valor', () => {
    const freela: Income = { id: 'i2', name: 'Freela', kind: 'avulsa', month: '2026-11', amount: 50000 };
    const r = incomeForMonth([salario, freela], '2026-11');
    expect(r.total).toBe(230000);
    expect(r.items.map((i) => i.income.id)).toEqual(['i1', 'i2']);
    expect(incomeForMonth([salario, freela], '2026-12').items).toHaveLength(1);
  });
});
