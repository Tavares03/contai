import { compareMonth, history, insights, pctChange } from './compare';
import { cats, data, exp, novembro } from './fixtures';
import { monthSummary } from './summary';

describe('pctChange', () => {
  it('variação percentual', () => {
    expect(pctChange(90000, 60000)).toBe(50);
    expect(pctChange(30000, 60000)).toBe(-50);
  });

  it('sem base de comparação é nulo', () => {
    expect(pctChange(100, 0)).toBeNull();
  });
});

describe('compareMonth', () => {
  it('compara cada categoria com o mês anterior', () => {
    const c = compareMonth(novembro(), '2026-11');
    expect(c.prevMonth).toBe('2026-10');
    expect(c.totalVsPrev).toBe(150);
    const comida = c.categories.find((x) => x.categoryId === 'cat-comida')!;
    expect(comida.prev).toBe(60000);
    expect(comida.vsPrev).toBe(50);
    expect(c.categories.find((x) => x.categoryId === 'cat-lazer')!.vsPrev).toBeNull();
  });

  it('média dos 3 meses anteriores ignora meses sem gasto nenhum', () => {
    const d = data({
      expenses: [
        exp({ amount: 40000, date: '2026-08-01' }),
        exp({ amount: 80000, date: '2026-10-01' }),
        exp({ amount: 90000, date: '2026-11-01' }),
      ],
    });
    const c = compareMonth(d, '2026-11');
    expect(c.categories[0].avg3).toBe(60000);
    expect(c.totalVsAvg3).toBe(50);
  });

  it('primeiro mês de uso não tem comparação', () => {
    const d = data({ expenses: [exp({ amount: 1000, date: '2026-11-01' })] });
    const c = compareMonth(d, '2026-11');
    expect(c.totalVsPrev).toBeNull();
    expect(c.totalVsAvg3).toBeNull();
  });
});

describe('history', () => {
  it('lista os últimos n meses terminando no mês pedido', () => {
    const h = history(novembro(), '2026-11', 6);
    expect(h.map((x) => x.month)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(h[5].spent).toBe(150000);
    expect(h[4].spent).toBe(60000);
    expect(h[5].income).toBe(300000);
  });
});

describe('insights', () => {
  it('fala da maior categoria em % da renda e da variação', () => {
    const d = novembro();
    const text = insights(monthSummary(d, '2026-11'), compareMonth(d, '2026-11'), cats).join(' ');
    expect(text).toContain('Comida');
    expect(text).toContain('30%');
    expect(text).toContain('outubro');
  });

  it('mês vazio não gera frases', () => {
    const d = data();
    expect(insights(monthSummary(d, '2026-11'), compareMonth(d, '2026-11'), cats)).toEqual([]);
  });
});
