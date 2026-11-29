import { PENDING_CATEGORY_ID, type Card, type Category, type PaymentMethod } from './models';
import type { IconName } from '../ui/icon';

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  debito: 'Débito',
  credito: 'Crédito',
};

export const METHOD_ICON: Record<PaymentMethod, IconName> = {
  pix: 'pix',
  dinheiro: 'banknote',
  debito: 'wallet',
  credito: 'card',
};

export const UNKNOWN_CATEGORY: Category = {
  id: '?',
  name: 'Sem categoria',
  icon: '❔',
  color: '#8f877a',
  order: 999,
};

/** Gastos do extrato que ainda não têm categoria. */
export const PENDING_CATEGORY: Category = {
  id: PENDING_CATEGORY_ID,
  name: 'Pendente',
  icon: '❔',
  color: '#b45309',
  order: 1000,
};

/** A categoria pelo id, com "Pendente" e "Sem categoria" (apagada) como reserva. */
export function categoryFrom(map: Map<string, Category>, id: string): Category {
  return map.get(id) ?? (id === PENDING_CATEGORY_ID ? PENDING_CATEGORY : UNKNOWN_CATEGORY);
}

export function byId<T extends { id: string }>(list: T[]): Map<string, T> {
  return new Map(list.map((x) => [x.id, x]));
}

export function cardLabel(card: Card | undefined): string {
  return card ? card.name : 'Cartão removido';
}

/** Fundo suave para o ícone de categoria/cartão. */
export function tint(hex: string, pct = 18): string {
  return `color-mix(in srgb, ${hex} ${pct}%, var(--surface))`;
}
