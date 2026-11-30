import type { CoinTier } from '../models';
import type { MascotMood } from './mood';

/**
 * Nível da moeda do Pipo (gamificação):
 * - bronze (5 e 10 centavos): começo do app, ou mês ruim (saldo negativo ou meta estourada);
 * - prata (50 centavos): já usa há um tempo e o mês está estável;
 * - ouro (1 real): usa há bastante tempo e o mês está ótimo (sobrando ou batendo a meta de guardar).
 * O nível acompanha o mês: se a economia piora, a moeda volta um degrau.
 */
export const SILVER = { days: 14, activeDays: 7 } as const;
export const GOLD = { days: 45, activeDays: 25 } as const;

export type Economy = 'ruim' | 'estavel' | 'otima';

export interface TierInput {
  /** Primeiro lançamento (ms), ou null se ainda não há nenhum. */
  firstAt: number | null;
  /** Dias diferentes em que a pessoa lançou alguma coisa. */
  activeDays: number;
  mood: MascotMood;
  hasData: boolean;
  now: number;
}

export interface TierResult {
  tier: CoinTier;
  economy: Economy;
  /** Dias desde o primeiro lançamento. */
  daysUsing: number;
  activeDays: number;
  /** O que falta para o próximo nível (vazio no ouro). */
  missing: string[];
  next: CoinTier | null;
}

const DAY = 24 * 60 * 60 * 1000;
export const TIER_RANK: Record<CoinTier, number> = { bronze: 0, prata: 1, ouro: 2 };

export function economyOf(mood: MascotMood, hasData: boolean): Economy {
  if (!hasData) return 'estavel';
  if (mood === 'triste' || mood === 'bravo') return 'ruim';
  if (mood === 'radiante' || mood === 'feliz') return 'otima';
  return 'estavel';
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function coinTier(i: TierInput): TierResult {
  const daysUsing = i.firstAt === null ? 0 : Math.max(0, Math.floor((i.now - i.firstAt) / DAY));
  const economy = economyOf(i.mood, i.hasData);
  const has = (r: { days: number; activeDays: number }) =>
    daysUsing >= r.days && i.activeDays >= r.activeDays;

  let tier: CoinTier = 'bronze';
  if (i.hasData && has(GOLD) && economy === 'otima') tier = 'ouro';
  else if (i.hasData && has(SILVER) && economy !== 'ruim') tier = 'prata';

  const next: CoinTier | null = tier === 'bronze' ? 'prata' : tier === 'prata' ? 'ouro' : null;
  const missing: string[] = [];
  if (next) {
    const goal = next === 'prata' ? SILVER : GOLD;
    if (i.activeDays < goal.activeDays) {
      const left = goal.activeDays - i.activeDays;
      missing.push(`Lançar em mais ${plural(left, 'dia diferente', 'dias diferentes')}`);
    }
    if (daysUsing < goal.days) {
      const left = goal.days - daysUsing;
      missing.push(`Mais ${plural(left, 'dia', 'dias')} de Contaí`);
    }
    if (next === 'prata' && economy === 'ruim')
      missing.push('Deixar o mês sem saldo negativo e sem meta estourada');
    if (next === 'ouro' && economy !== 'otima')
      missing.push('Deixar sobrar pelo menos 20% da renda no mês (ou bater a meta de guardar)');
  }
  return { tier, economy, daysUsing, activeDays: i.activeDays, missing, next };
}

/** Dias diferentes (no fuso local) entre os instantes informados. */
export function countActiveDays(times: readonly number[]): number {
  const days = new Set<string>();
  for (const t of times) {
    if (!t) continue;
    const d = new Date(t);
    days.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  }
  return days.size;
}
