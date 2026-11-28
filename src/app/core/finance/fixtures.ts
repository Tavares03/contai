import type { Card, Category, Expense, FinanceData, Income } from '../models';

/** Dados de exemplo usados nos testes da lógica financeira. */
export const cats: Category[] = [
  { id: 'cat-comida', name: 'Comida', icon: '🍽️', color: '#c2410c', order: 0 },
  { id: 'cat-lazer', name: 'Lazer', icon: '🎉', color: '#7c3aed', order: 1 },
];

export const nubank: Card = {
  id: 'c1',
  name: 'Nubank',
  color: '#7c3aed',
  hasDebit: true,
  hasCredit: true,
  creditLimit: 100000,
  closingDay: 5,
  dueDay: 12,
};

let seq = 0;
export function exp(p: Partial<Expense>): Expense {
  seq += 1;
  return {
    id: `e${seq}`,
    description: 'Gasto',
    amount: 1000,
    date: '2026-11-10',
    categoryId: 'cat-comida',
    method: 'pix',
    cardId: null,
    installments: 1,
    createdAt: seq,
    ...p,
  };
}

export const salario: Income = {
  id: 'i1',
  name: 'Salário',
  kind: 'fixa',
  startMonth: '2026-01',
  endMonth: null,
  history: [{ from: '2026-01', amount: 300000 }],
};

export function data(p: Partial<FinanceData> = {}): FinanceData {
  return {
    categories: cats,
    cards: [nubank],
    expenses: [],
    incomes: [salario],
    goals: { id: 'goals', categoryLimits: {}, cardLimitPct: {}, savingsPct: null },
    ...p,
  };
}

/** Novembro: Comida Pix 900, Lazer crédito 600 (1x). Outubro: Comida Pix 600. Renda 3.000. */
export function novembro(): FinanceData {
  return data({
    expenses: [
      exp({ amount: 90000, date: '2026-11-03', categoryId: 'cat-comida', method: 'pix' }),
      exp({ amount: 60000, date: '2026-11-10', categoryId: 'cat-lazer', method: 'credito', cardId: 'c1' }),
      exp({ amount: 60000, date: '2026-10-15', categoryId: 'cat-comida', method: 'pix' }),
    ],
  });
}
