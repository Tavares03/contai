import type { Category, Goals } from '../models';

/** Ordem e cores validadas para daltonismo (claro e escuro) — ver docs. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-comida', name: 'Comida', icon: '🍽️', color: '#eb6834', order: 0 },
  { id: 'cat-mercado', name: 'Mercado', icon: '🛒', color: '#2a78d6', order: 1 },
  { id: 'cat-transporte', name: 'Transporte', icon: '🚌', color: '#1baf7a', order: 2 },
  { id: 'cat-moradia', name: 'Moradia', icon: '🏠', color: '#eda100', order: 3 },
  { id: 'cat-contas', name: 'Contas', icon: '💡', color: '#e87ba4', order: 4 },
  { id: 'cat-saude', name: 'Saúde', icon: '💊', color: '#008300', order: 5 },
  { id: 'cat-roupas', name: 'Roupas', icon: '👕', color: '#6250d6', order: 6 },
  { id: 'cat-lazer', name: 'Lazer', icon: '🎉', color: '#e34948', order: 7 },
  { id: 'cat-educacao', name: 'Educação', icon: '📚', color: '#0f766e', order: 8 },
  { id: 'cat-outros', name: 'Outros', icon: '📦', color: '#8f877a', order: 9 },
];

/** Categorias que o Negócio ganha quando é ligado. A Retirada tem id fixo (não entra nos custos). */
export const DEFAULT_BUSINESS_CATEGORIES: Category[] = [
  { id: 'cat-n-insumos', name: 'Insumos e mercadoria', icon: '📦', color: '#eb6834', order: 0, space: 'negocio' },
  { id: 'cat-n-aluguel', name: 'Aluguel', icon: '🏠', color: '#eda100', order: 1, space: 'negocio' },
  { id: 'cat-n-contas', name: 'Luz, água e internet', icon: '💡', color: '#e87ba4', order: 2, space: 'negocio' },
  { id: 'cat-n-equipe', name: 'Equipe', icon: '👥', color: '#2a78d6', order: 3, space: 'negocio' },
  { id: 'cat-n-ferramentas', name: 'Ferramentas e assinaturas', icon: '💻', color: '#6250d6', order: 4, space: 'negocio' },
  { id: 'cat-n-impostos', name: 'Impostos e taxas', icon: '🧾', color: '#e34948', order: 5, space: 'negocio' },
  { id: 'cat-n-marketing', name: 'Marketing', icon: '📣', color: '#1baf7a', order: 6, space: 'negocio' },
  { id: 'cat-n-entrega', name: 'Entrega e transporte', icon: '🛵', color: '#0f766e', order: 7, space: 'negocio' },
  { id: 'cat-n-manutencao', name: 'Manutenção', icon: '🔧', color: '#008300', order: 8, space: 'negocio' },
  { id: 'cat-n-outros', name: 'Outros', icon: '📦', color: '#8f877a', order: 9, space: 'negocio' },
  { id: 'cat-n-retirada', name: 'Retirada (pró-labore)', icon: '💼', color: '#2b2114', order: 10, space: 'negocio' },
];

export const DEFAULT_GOALS: Goals = { id: 'goals', categoryLimits: {}, cardLimitPct: {}, savingsPct: null };
export const DEFAULT_BUSINESS_GOALS: Goals = { ...DEFAULT_GOALS, id: 'goals-negocio' };

/** Cores oferecidas para categorias e cartões. */
export const SWATCHES = [
  '#eb6834',
  '#2a78d6',
  '#1baf7a',
  '#eda100',
  '#e87ba4',
  '#008300',
  '#6250d6',
  '#e34948',
  '#0f766e',
  '#8f877a',
  '#2b2114',
];

/** Mesmas cores, ajustadas para o fundo escuro. */
export const DARK_SWATCH: Record<string, string> = {
  '#eb6834': '#d95926',
  '#2a78d6': '#3987e5',
  '#1baf7a': '#199e70',
  '#eda100': '#c98500',
  '#e87ba4': '#d55181',
  '#008300': '#0ca30c',
  '#6250d6': '#9085e9',
  '#e34948': '#e66767',
  '#0f766e': '#2a9d8f',
  '#8f877a': '#9a917f',
  '#2b2114': '#b8a985',
};

export const EMOJI_CHOICES = [
  '🍽️', '🛒', '🚌', '🚗', '⛽', '🏠', '💡', '📱', '💊', '🏥', '👕', '👟', '🎉', '🎬', '🎮', '✈️',
  '📚', '🎓', '🐶', '👶', '💇', '🏋️', '🎁', '☕', '🍺', '🍔', '💳', '🧾', '🔧', '📦',
  '💼', '💻', '👥', '📣', '🛵', '🥩', '🥤', '🧀', '🅿️', '🏦',
];
