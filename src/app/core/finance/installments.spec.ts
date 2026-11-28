import type { Card, Expense } from '../models';
import { expenseParcels, invoiceDates, invoiceDueMonth, splitAmount } from './installments';

const card = (closingDay: number, dueDay: number): Card => ({
  id: 'c1',
  name: 'Nubank',
  color: '#8a2be2',
  hasDebit: true,
  hasCredit: true,
  creditLimit: 100000,
  closingDay,
  dueDay,
});

const expense = (p: Partial<Expense>): Expense => ({
  id: 'e1',
  description: 'Teste',
  amount: 30000,
  date: '2026-11-10',
  categoryId: 'cat-lazer',
  method: 'pix',
  cardId: null,
  installments: 1,
  createdAt: 0,
  ...p,
});

describe('splitAmount', () => {
  it('centavos que sobram vão na primeira parcela', () => {
    expect(splitAmount(1000, 3)).toEqual([334, 333, 333]);
    expect(splitAmount(999, 1)).toEqual([999]);
    expect(splitAmount(30000, 3)).toEqual([10000, 10000, 10000]);
  });

  it('n inválido vira 1', () => {
    expect(splitAmount(500, 0)).toEqual([500]);
  });
});

describe('invoiceDueMonth', () => {
  it('antes do fechamento fica na fatura que fecha neste mês', () => {
    expect(invoiceDueMonth('2026-11-04', card(5, 12))).toBe('2026-11');
  });

  it('no dia do fechamento vai para a próxima', () => {
    expect(invoiceDueMonth('2026-11-05', card(5, 12))).toBe('2026-12');
  });

  it('vencimento antes do fechamento no calendário vence no mês seguinte', () => {
    expect(invoiceDueMonth('2026-11-10', card(28, 5))).toBe('2026-12');
    expect(invoiceDueMonth('2026-11-28', card(28, 5))).toBe('2027-01');
  });

  it('fechamento 31 em fevereiro usa o último dia', () => {
    expect(invoiceDueMonth('2026-02-28', card(31, 10))).toBe('2026-04');
    expect(invoiceDueMonth('2026-02-27', card(31, 10))).toBe('2026-03');
  });
});

describe('invoiceDates', () => {
  it('calcula fechamento e vencimento da fatura', () => {
    expect(invoiceDates('2026-12', card(28, 5))).toEqual({ closing: '2026-11-28', due: '2026-12-05' });
    expect(invoiceDates('2026-12', card(5, 12))).toEqual({ closing: '2026-12-05', due: '2026-12-12' });
  });
});

describe('expenseParcels', () => {
  it('crédito parcelado distribui consumo e caixa', () => {
    const e = expense({ method: 'credito', cardId: 'c1', installments: 3, amount: 30000 });
    const ps = expenseParcels(e, card(5, 12));
    expect(ps.map((p) => p.consumptionMonth)).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(ps.map((p) => p.cashMonth)).toEqual(['2026-12', '2027-01', '2027-02']);
    expect(ps.map((p) => p.amount)).toEqual([10000, 10000, 10000]);
    expect(ps.map((p) => p.index)).toEqual([0, 1, 2]);
    expect(ps.every((p) => p.count === 3)).toBe(true);
  });

  it('pix é uma parcela no próprio mês', () => {
    const ps = expenseParcels(expense({ method: 'pix' }));
    expect(ps).toHaveLength(1);
    expect(ps[0].consumptionMonth).toBe('2026-11');
    expect(ps[0].cashMonth).toBe('2026-11');
    expect(ps[0].amount).toBe(30000);
  });

  it('débito com parcelas gravadas por engano conta como à vista', () => {
    const ps = expenseParcels(expense({ method: 'debito', installments: 4 }));
    expect(ps).toHaveLength(1);
  });

  it('crédito sem cartão encontrado vence no mês seguinte', () => {
    const e = expense({ method: 'credito', cardId: 'sumiu', installments: 2, amount: 2000 });
    const ps = expenseParcels(e, undefined);
    expect(ps.map((p) => p.cashMonth)).toEqual(['2026-12', '2027-01']);
  });
});
