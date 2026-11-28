import { pctOf } from '../money';
import type { Cents, FinanceData } from '../models';
import type { CardUsage } from './cards';
import type { MonthSummary } from './summary';

export type GoalLevel = 'ok' | 'alerta' | 'estourou';

export function levelFor(pct: number | null): GoalLevel {
  if (pct === null) return 'ok';
  if (pct >= 100) return 'estourou';
  if (pct >= 80) return 'alerta';
  return 'ok';
}

export interface GoalStatus {
  categories: { categoryId: string; limit: Cents; spent: Cents; pct: number | null; level: GoalLevel }[];
  cards: { cardId: string; maxPct: number; usedPct: number; level: GoalLevel }[];
  savings: { targetPct: number; actualPct: number | null; level: GoalLevel } | null;
}

export function goalStatus(d: FinanceData, s: MonthSummary, usages: Map<string, CardUsage>): GoalStatus {
  const categories = Object.entries(d.goals.categoryLimits)
    .filter(([, limit]) => limit > 0)
    .map(([categoryId, limit]) => {
      const spent = s.byCategory.find((c) => c.categoryId === categoryId)?.amount ?? 0;
      const pct = pctOf(spent, limit);
      return { categoryId, limit, spent, pct, level: levelFor(pct) };
    })
    .sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));

  const cards = Object.entries(d.goals.cardLimitPct)
    .filter(([cardId, maxPct]) => maxPct > 0 && usages.has(cardId))
    .map(([cardId, maxPct]) => {
      const usedPct = usages.get(cardId)?.pct ?? 0;
      return { cardId, maxPct, usedPct, level: levelFor(pctOf(usedPct, maxPct)) };
    });

  let savings: GoalStatus['savings'] = null;
  const target = d.goals.savingsPct;
  if (target && target > 0) {
    const actualPct = pctOf(s.balance, s.income);
    const level: GoalLevel =
      actualPct === null ? 'alerta' : actualPct >= target ? 'ok' : actualPct < 0 ? 'estourou' : 'alerta';
    savings = { targetPct: target, actualPct, level };
  }

  return { categories, cards, savings };
}
