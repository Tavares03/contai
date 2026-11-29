import { cardUsage } from './cards';
import { data, exp, nubank, salario } from './fixtures';
import { goalStatus } from './goals';
import { mascotMood, type MoodInput } from './mood';
import { allParcels, monthSummary } from './summary';
import type { FinanceData } from '../models';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 10, 28, 12, 0).getTime();

function input(d: FinanceData, lastLoggedAt: number | null = NOW - DAY / 2): MoodInput {
  const s = monthSummary(d, '2026-11');
  const usages = new Map([[nubank.id, cardUsage(nubank, allParcels(d), '2026-11-28')]]);
  return {
    summary: s,
    goals: goalStatus(d, s, usages),
    hasData: d.expenses.length > 0 || d.incomes.length > 0,
    lastLoggedAt,
    now: NOW,
  };
}

/** Renda 3.000; gastos à vista de `spent` em novembro. */
function month(spent: number, extra: Partial<FinanceData> = {}): FinanceData {
  return data({ incomes: [salario], expenses: [exp({ amount: spent, date: '2026-11-10' })], ...extra });
}

describe('mascotMood', () => {
  it('sem nenhum dado, dá as boas-vindas feliz', () => {
    const r = mascotMood(input(data({ incomes: [], expenses: [] }), null));
    expect(r.mood).toBe('feliz');
    expect(r.reason).toBe('sem-dados');
  });

  it('sobrando bem da renda fica feliz', () => {
    expect(mascotMood(input(month(200000))).mood).toBe('feliz');
  });

  it('sobrando o dobro disso fica radiante', () => {
    const r = mascotMood(input(month(100000)));
    expect(r.mood).toBe('radiante');
    expect(r.reason).toBe('sobrando-muito');
  });

  it('gastos do extrato sem categoria deixam confuso', () => {
    const r = mascotMood({ ...input(month(100000)), pendingCount: 3 });
    expect(r.mood).toBe('confuso');
    expect(r.count).toBe(3);
  });

  it('sobrando pouco fica tranquilo', () => {
    expect(mascotMood(input(month(250000))).mood).toBe('tranquilo');
  });

  it('saídas acima de 85% da renda deixam apreensivo', () => {
    const r = mascotMood(input(month(270000)));
    expect(r.mood).toBe('apreensivo');
    expect(r.reason).toBe('renda-acabando');
  });

  it('saídas maiores que a renda deixam triste', () => {
    const r = mascotMood(input(month(320000)));
    expect(r.mood).toBe('triste');
    expect(r.reason).toBe('saldo-negativo');
  });

  it('meta de categoria estourada deixa bravo e diz qual', () => {
    const d = month(100000);
    d.goals = { ...d.goals, categoryLimits: { 'cat-comida': 50000 } };
    const r = mascotMood(input(d));
    expect(r.mood).toBe('bravo');
    expect(r.reason).toBe('meta-estourada');
    expect(r.categoryId).toBe('cat-comida');
  });

  it('meta perto do teto deixa apreensivo', () => {
    const d = month(100000);
    d.goals = { ...d.goals, categoryLimits: { 'cat-comida': 120000 } };
    const r = mascotMood(input(d));
    expect(r.mood).toBe('apreensivo');
    expect(r.reason).toBe('meta-perto');
  });

  it('2 dias sem lançar nada dá sono', () => {
    const r = mascotMood(input(month(100000), NOW - 3 * DAY));
    expect(r.mood).toBe('esqueceu');
    expect(r.days).toBe(3);
  });

  it('triste e apreensivo vêm antes do sono', () => {
    expect(mascotMood(input(month(320000), NOW - 5 * DAY)).mood).toBe('triste');
    expect(mascotMood(input(month(270000), NOW - 5 * DAY)).mood).toBe('apreensivo');
  });

  it('meta de guardar não batida tira o feliz', () => {
    const d = month(100000);
    d.goals = { ...d.goals, savingsPct: 80 };
    expect(mascotMood(input(d)).mood).toBe('apreensivo');
  });
});
