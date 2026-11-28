import { cardUsage } from './cards';
import { novembro, nubank } from './fixtures';
import { goalStatus, levelFor } from './goals';
import { allParcels, monthSummary } from './summary';

describe('levelFor', () => {
  it('ok, alerta em 80% e estourou em 100%', () => {
    expect(levelFor(79)).toBe('ok');
    expect(levelFor(80)).toBe('alerta');
    expect(levelFor(100)).toBe('estourou');
    expect(levelFor(null)).toBe('ok');
  });
});

describe('goalStatus', () => {
  const base = novembro();
  const usages = new Map([[nubank.id, cardUsage(nubank, allParcels(base), '2026-11-20')]]);

  it('teto de categoria estourado', () => {
    const d = { ...base, goals: { ...base.goals, categoryLimits: { 'cat-lazer': 50000 } } };
    const g = goalStatus(d, monthSummary(d, '2026-11'), usages);
    expect(g.categories).toEqual([{ categoryId: 'cat-lazer', limit: 50000, spent: 60000, pct: 120, level: 'estourou' }]);
  });

  it('teto de uso do cartão', () => {
    const d = { ...base, goals: { ...base.goals, cardLimitPct: { c1: 50 } } };
    const g = goalStatus(d, monthSummary(d, '2026-11'), usages);
    expect(g.cards[0]).toEqual({ cardId: 'c1', maxPct: 50, usedPct: 60, level: 'estourou' });
  });

  it('meta de guardar parte da renda', () => {
    const ok = { ...base, goals: { ...base.goals, savingsPct: 20 } };
    expect(goalStatus(ok, monthSummary(ok, '2026-11'), usages).savings).toEqual({
      targetPct: 20,
      actualPct: 70,
      level: 'ok',
    });
    const alta = { ...base, goals: { ...base.goals, savingsPct: 80 } };
    expect(goalStatus(alta, monthSummary(alta, '2026-11'), usages).savings?.level).toBe('alerta');
  });

  it('sem metas, nada', () => {
    const g = goalStatus(base, monthSummary(base, '2026-11'), usages);
    expect(g.categories).toEqual([]);
    expect(g.cards).toEqual([]);
    expect(g.savings).toBeNull();
  });
});
