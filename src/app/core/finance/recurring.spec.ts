import type { RecurringExpense } from '../models';
import { dueOccurrences, nextOccurrence, occurrenceExpense, recurringExpenseId } from './recurring';

const rec = (p: Partial<RecurringExpense> = {}): RecurringExpense => ({
  id: 'r1',
  description: 'Aluguel',
  amount: 150000,
  categoryId: 'cat-moradia',
  method: 'pix',
  cardId: null,
  day: 5,
  startMonth: '2026-11',
  endMonth: null,
  lastMonth: null,
  createdAt: 1,
  ...p,
});

describe('gastos fixos', () => {
  it('só lança quando o dia chega', () => {
    expect(dueOccurrences(rec(), '2026-11-04')).toEqual([]);
    expect(dueOccurrences(rec(), '2026-11-05')).toEqual([{ month: '2026-11', date: '2026-11-05' }]);
  });

  it('lança os meses atrasados de uma vez, a partir do último lançado', () => {
    expect(dueOccurrences(rec({ startMonth: '2026-09' }), '2026-11-20').map((o) => o.month)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
    expect(dueOccurrences(rec({ startMonth: '2026-09', lastMonth: '2026-10' }), '2026-11-20').map((o) => o.month)).toEqual([
      '2026-11',
    ]);
    expect(dueOccurrences(rec({ lastMonth: '2026-11' }), '2026-11-20')).toEqual([]);
  });

  it('dia 31 em fevereiro vira o último dia', () => {
    expect(dueOccurrences(rec({ day: 31, startMonth: '2027-02' }), '2027-02-28')).toEqual([{ month: '2027-02', date: '2027-02-28' }]);
  });

  it('respeita o mês final', () => {
    expect(dueOccurrences(rec({ startMonth: '2026-09', endMonth: '2026-10' }), '2026-12-20').map((o) => o.month)).toEqual([
      '2026-09',
      '2026-10',
    ]);
    expect(nextOccurrence(rec({ startMonth: '2026-09', endMonth: '2026-10', lastMonth: '2026-10' }), '2026-12-20')).toBeNull();
  });

  it('próxima data', () => {
    expect(nextOccurrence(rec(), '2026-11-01')).toBe('2026-11-05');
    expect(nextOccurrence(rec({ lastMonth: '2026-11' }), '2026-11-20')).toBe('2026-12-05');
  });

  it('o lançamento tem id fixo por mês (dois aparelhos não duplicam) e leva o espaço', () => {
    const e = occurrenceExpense(rec({ space: 'negocio', method: 'credito', cardId: 'c1' }), '2026-11', '2026-11-05', 99);
    expect(e.id).toBe(recurringExpenseId('r1', '2026-11'));
    expect(e).toMatchObject({ recurringId: 'r1', space: 'negocio', cardId: 'c1', installments: 1, date: '2026-11-05' });
    expect(occurrenceExpense(rec(), '2026-11', '2026-11-05', 99).space).toBeUndefined();
  });
});
