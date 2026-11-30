/**
 * Dados leves do Pipo (sem three.js): nome, emoções, cores da moeda e
 * a tradução do humor do mês para a emoção do mascote.
 */
import { isDevMode } from '@angular/core';
import type { MoodResult, MascotMood } from '../../core/finance/mood';
import type { CoinChoice, CoinTier, MascotLook } from '../../core/models';

/** Nome do mascote. Trocar aqui muda o app inteiro. */
export const MASCOT_NAME = 'Pipo';

export type CoinSide = 'cara' | 'coroa';

export const EMOTIONS = [
  { id: 'neutro', name: 'Neutro' },
  { id: 'feliz', name: 'Feliz' },
  { id: 'muitoFeliz', name: 'Muito feliz' },
  { id: 'comemorando', name: 'Comemorando' },
  { id: 'confiante', name: 'Confiante' },
  { id: 'debochado', name: 'Debochado' },
  { id: 'surpreso', name: 'Surpreso' },
  { id: 'pensativo', name: 'Pensativo' },
  { id: 'preocupado', name: 'Preocupado' },
  { id: 'triste', name: 'Triste' },
  { id: 'emocionado', name: 'Emocionado' },
  { id: 'irritado', name: 'Irritado' },
  { id: 'sonolento', name: 'Sonolento' },
  { id: 'dormindo', name: 'Dormindo' },
  { id: 'apaixonado', name: 'Apaixonado' },
  { id: 'orgulhoso', name: 'Orgulhoso' },
  { id: 'determinado', name: 'Determinado' },
  { id: 'relaxado', name: 'Relaxado' },
  { id: 'entediado', name: 'Entediado' },
  { id: 'carente', name: 'Carente' },
] as const;
export type MascotEmotion = (typeof EMOTIONS)[number]['id'];

/** Animações curtas que dá para pedir ao Pipo. */
export const ACTIONS = [
  { id: 'wave', name: 'Acenar' },
  { id: 'jump', name: 'Pular' },
  { id: 'dance', name: 'Dançar' },
  { id: 'celebrate', name: 'Comemorar' },
  { id: 'yawn', name: 'Bocejar' },
  { id: 'nod', name: 'Mexer a cabeça' },
] as const;
export type MascotAction =
  (typeof ACTIONS)[number]['id'] | 'spin' | 'giggle' | 'hop' | 'look' | 'stretch';

/** Emoção mostrada para cada humor do mês. Nada de culpa: no aperto ele pensa junto, não briga. */
const MOOD_EMOTION: Record<MascotMood, MascotEmotion> = {
  radiante: 'muitoFeliz',
  feliz: 'feliz',
  tranquilo: 'neutro',
  confuso: 'pensativo',
  esqueceu: 'sonolento',
  apreensivo: 'preocupado',
  bravo: 'surpreso',
  triste: 'pensativo',
};

export function emotionForMood(mood: MascotMood): MascotEmotion {
  return MOOD_EMOTION[mood];
}

/** Emoção a partir do resultado completo do humor (sabe há quantos dias a pessoa sumiu). */
export function emotionFor(r: MoodResult): MascotEmotion {
  if (r.reason === 'sem-dados') return 'feliz';
  if (r.reason === 'sem-lancar') {
    const d = r.days ?? 2;
    return d >= 5 ? 'carente' : d >= 3 ? 'entediado' : 'sonolento';
  }
  return MOOD_EMOTION[r.mood];
}

/** Cor da moeda já resolvida: o id do motor 3D e, se for personalizada, a cor. */
export interface CoinMetal {
  id: Exclude<CoinChoice, 'auto'>;
  custom?: string | null;
}

export const TIER_INFO: Record<CoinTier, { name: string; coin: string }> = {
  bronze: { name: 'Bronze', coin: 'como as de 5 e 10 centavos' },
  prata: { name: 'Prata', coin: 'como a de 50 centavos' },
  ouro: { name: 'Ouro', coin: 'como a de 1 real' },
};

/** Cores especiais (liberam quando a moeda chega ao ouro). Amostras para a tela de ajustes. */
export const SPECIAL_COLORS = [
  { id: 'rose', name: 'Rosé', swatch: '#F2C9BC' },
  { id: 'menta', name: 'Menta', swatch: '#C8E6D2' },
  { id: 'lavanda', name: 'Lavanda', swatch: '#DED4F0' },
  { id: 'ceu', name: 'Céu', swatch: '#CFE2F3' },
] as const;

export const TIER_SWATCH: Record<CoinTier, string> = {
  bronze: '#C98A62',
  prata: '#C2C7CE',
  ouro: '#F9DC8B',
};

/** Ordem dos níveis, para saber o que já foi liberado. */
const RANK: Record<CoinTier, number> = { bronze: 0, prata: 1, ouro: 2 };

/** A cor escolhida pode ser usada? Níveis só depois de alcançados; especiais e personalizada só no ouro. */
export function coinAllowed(choice: CoinChoice, best: CoinTier): boolean {
  if (choice === 'auto') return true;
  if (choice === 'bronze' || choice === 'prata' || choice === 'ouro')
    return RANK[choice] <= RANK[best];
  return best === 'ouro';
}

/**
 * Modo de teste: rodando com `ng serve` (modo de desenvolvimento), todas as cores ficam liberadas
 * para conferir o visual. No app publicado (build de produção) vale a regra dos níveis.
 */
export function testUnlockAll(): boolean {
  return isDevMode();
}

/** Cor final da moeda a partir do visual salvo e do nível atual. */
export function resolveMetal(look: MascotLook, tier: CoinTier): CoinMetal {
  const best: CoinTier = testUnlockAll() ? 'ouro' : RANK[tier] > RANK[look.best] ? tier : look.best;
  if (look.coin === 'auto' || !coinAllowed(look.coin, best)) return { id: tier };
  if (look.coin === 'custom') return { id: 'custom', custom: look.customColor };
  return { id: look.coin };
}

/** Visual no formato do motor 3D (um objeto por encaixe). */
export function engineLook(
  look: MascotLook,
): Record<string, { id: string; color: string | null } | null> {
  const out: Record<string, { id: string; color: string | null } | null> = {};
  for (const [slot, p] of Object.entries(look.items))
    if (p) out[slot] = { id: p.id, color: p.color ?? null };
  return out;
}
