import { pctOf } from '../money';
import type { GoalStatus } from './goals';
import type { MonthSummary } from './summary';

/** Humores do mascote, do melhor para o pior mês. */
export type MascotMood =
  'radiante' | 'feliz' | 'tranquilo' | 'confuso' | 'esqueceu' | 'apreensivo' | 'bravo' | 'triste';

export type MoodReason =
  | 'sem-dados'
  | 'saldo-negativo'
  | 'meta-estourada'
  | 'cartao-estourado'
  | 'renda-acabando'
  | 'meta-perto'
  | 'cartao-perto'
  | 'guardar-abaixo'
  | 'sem-lancar'
  | 'pendentes'
  | 'sobrando-muito'
  | 'sobrando'
  | 'normal';

export interface MoodInput {
  summary: MonthSummary;
  goals: GoalStatus;
  hasData: boolean;
  /** Quando o último gasto foi lançado (ms), ou null se nunca. */
  lastLoggedAt: number | null;
  now: number;
  /** Gastos do extrato esperando categoria. */
  pendingCount?: number;
  /** Limites diferentes no Negócio (margens costumam ser menores). */
  alertPct?: number;
  happyPct?: number;
}

export interface MoodResult {
  mood: MascotMood;
  reason: MoodReason;
  categoryId?: string;
  cardId?: string;
  days?: number;
  count?: number;
}

const DAY = 24 * 60 * 60 * 1000;
/** Saídas a partir deste % da renda já preocupam. */
export const INCOME_ALERT_PCT = 85;
/** Sobrando pelo menos este % da renda, o mascote fica feliz (quando não há meta de guardar). */
export const HAPPY_SAVINGS_PCT = 20;
/** Sobrando o dobro do "feliz", ele fica radiante (olhos de estrela). */
export const RADIANT_FACTOR = 2;

/**
 * Humor do mascote. Prioridade:
 * triste/bravo > apreensivo > esqueceu > confuso > radiante/feliz > tranquilo.
 */
export function mascotMood(i: MoodInput): MoodResult {
  const { summary: s, goals: g } = i;
  if (!i.hasData) return { mood: 'feliz', reason: 'sem-dados' };

  // O dinheiro do mês acabou: chora. Uma meta estourou: fica bravo.
  if (s.income > 0 && s.balance < 0) return { mood: 'triste', reason: 'saldo-negativo' };
  const catOver = g.categories.find((c) => c.level === 'estourou');
  if (catOver) return { mood: 'bravo', reason: 'meta-estourada', categoryId: catOver.categoryId };
  const cardOver = g.cards.find((c) => c.level === 'estourou');
  if (cardOver) return { mood: 'bravo', reason: 'cartao-estourado', cardId: cardOver.cardId };

  if ((s.cashOutPctOfIncome ?? 0) >= (i.alertPct ?? INCOME_ALERT_PCT))
    return { mood: 'apreensivo', reason: 'renda-acabando' };
  const catNear = g.categories.find((c) => c.level === 'alerta');
  if (catNear) return { mood: 'apreensivo', reason: 'meta-perto', categoryId: catNear.categoryId };
  const cardNear = g.cards.find((c) => c.level === 'alerta');
  if (cardNear) return { mood: 'apreensivo', reason: 'cartao-perto', cardId: cardNear.cardId };
  if (g.savings && g.savings.level !== 'ok')
    return { mood: 'apreensivo', reason: 'guardar-abaixo' };

  if (i.lastLoggedAt !== null && i.now - i.lastLoggedAt >= 2 * DAY) {
    return {
      mood: 'esqueceu',
      reason: 'sem-lancar',
      days: Math.floor((i.now - i.lastLoggedAt) / DAY),
    };
  }

  if (i.pendingCount) return { mood: 'confuso', reason: 'pendentes', count: i.pendingCount };

  const happyPct = i.happyPct ?? HAPPY_SAVINGS_PCT;
  const left = pctOf(s.balance, s.income);
  if (s.income > 0 && left !== null && left >= happyPct * RADIANT_FACTOR)
    return { mood: 'radiante', reason: 'sobrando-muito' };
  const happy = g.savings ? g.savings.level === 'ok' : left !== null && left >= happyPct;
  if (s.income > 0 && happy) return { mood: 'feliz', reason: 'sobrando' };
  return { mood: 'tranquilo', reason: 'normal' };
}
