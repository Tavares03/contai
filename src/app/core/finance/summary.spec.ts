import { data, exp, novembro } from './fixtures';
import { monthSummary } from './summary';

describe('monthSummary', () => {
  it('soma o consumo do mês por categoria com % do total e da renda', () => {
    const s = monthSummary(novembro(), '2026-11');
    expect(s.income).toBe(300000);
    expect(s.spent).toBe(150000);
    const comida = s.byCategory.find((c) => c.categoryId === 'cat-comida')!;
    expect(comida.amount).toBe(90000);
    expect(comida.pctOfIncome).toBe(30);
    expect(comida.pctOfSpent).toBe(60);
    expect(s.byCategory[0].categoryId).toBe('cat-comida');
  });

  it('crédito sai do bolso só no mês da fatura', () => {
    const nov = monthSummary(novembro(), '2026-11');
    expect(nov.cashOut.upfront).toBe(90000);
    expect(nov.cashOut.invoices).toBe(0);
    expect(nov.cashOut.total).toBe(90000);
    expect(nov.balance).toBe(210000);
    expect(nov.cashOutPctOfIncome).toBe(30);

    const dez = monthSummary(novembro(), '2026-12');
    expect(dez.cashOut.invoices).toBe(60000);
    expect(dez.spent).toBe(0);
  });

  it('agrupa por forma de pagamento e por cartão', () => {
    const s = monthSummary(novembro(), '2026-11');
    expect(s.byMethod.find((m) => m.method === 'pix')!.pct).toBe(60);
    expect(s.byMethod.find((m) => m.method === 'credito')!.amount).toBe(60000);
    expect(s.byCard).toEqual([{ cardId: 'c1', amount: 60000, pct: 40 }]);
  });

  it('parcelado conta cada parcela no seu mês', () => {
    const d = data({
      expenses: [exp({ amount: 300000, method: 'credito', cardId: 'c1', installments: 12, date: '2026-11-10' })],
    });
    expect(monthSummary(d, '2026-11').spent).toBe(25000);
    expect(monthSummary(d, '2027-10').spent).toBe(25000);
    expect(monthSummary(d, '2027-11').spent).toBe(0);
  });

  it('renda zero dá percentuais nulos, nunca NaN', () => {
    const s = monthSummary(novembro(), '2025-11');
    expect(s.income).toBe(0);
    const d = { ...novembro(), incomes: [] };
    const z = monthSummary(d, '2026-11');
    expect(z.cashOutPctOfIncome).toBeNull();
    expect(z.byCategory[0].pctOfIncome).toBeNull();
  });
});
