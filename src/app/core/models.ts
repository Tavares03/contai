import type { ISODate, Month } from './dates';
import type { Cents } from './money';

export type { Cents, ISODate, Month };

export type PaymentMethod = 'pix' | 'dinheiro' | 'debito' | 'credito';

export const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
];

/** Espaço dos dados: 'pessoal' ou o id de um negócio. */
export type SpaceId = string;
export const PESSOAL: SpaceId = 'pessoal';
/** Id do primeiro negócio (criado quando havia um negócio só). */
export const FIRST_BUSINESS_ID = 'negocio';

/** Itens de um negócio têm `space` com o id dele; sem o campo, são do Pessoal. */
export interface Spaced {
  space?: string;
}

export function spaceOf(item: Spaced): SpaceId {
  return item.space && item.space !== PESSOAL ? item.space : PESSOAL;
}

/** Itens de um negócio podem ser de uma marca; sem marca = "Geral" (custo dividido entre as marcas). */
export interface Branded {
  brandId?: string | null;
}

/** Categoria dos gastos que vieram do extrato sem categoria. */
export const PENDING_CATEGORY_ID = 'pendente';

/** Id de uma categoria padrão de um negócio ("cat-n-insumos" no primeiro, "cat-{id}-insumos" nos outros). */
export function businessCategoryId(businessId: string, key: string): string {
  return `cat-${businessId === FIRST_BUSINESS_ID ? 'n' : businessId}-${key}`;
}

/** Categoria do negócio para o dinheiro que o dono tira para si (pró-labore). */
export function retiradaCategoryId(businessId: string): string {
  return businessCategoryId(businessId, 'retirada');
}

/** @deprecated use retiradaCategoryId(id) — mantido para o primeiro negócio. */
export const RETIRADA_CATEGORY_ID = retiradaCategoryId(FIRST_BUSINESS_ID);

export interface Brand {
  id: string;
  name: string;
  color: string;
  archived?: boolean;
}

export type BusinessTemplate = 'comida' | 'servicos' | 'loja' | 'geral';

export interface Business {
  id: string;
  name: string;
  /** Emoji que identifica o negócio. */
  icon: string;
  color: string;
  template: BusinessTemplate;
  order: number;
  brands: Brand[];
  archived?: boolean;
  createdAt: number;
}

export interface Category extends Spaced {
  id: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  archived?: boolean;
}

export interface Card extends Spaced {
  id: string;
  name: string;
  color: string;
  hasDebit: boolean;
  hasCredit: boolean;
  creditLimit: Cents;
  closingDay: number;
  dueDay: number;
  archived?: boolean;
}

export interface Expense extends Spaced, Branded {
  id: string;
  description: string;
  amount: Cents;
  date: ISODate;
  categoryId: string;
  method: PaymentMethod;
  cardId?: string | null;
  installments: number;
  createdAt: number;
  /** Veio do extrato sem categoria (categoryId = 'pendente'). */
  pending?: boolean;
  /** Identificador do lançamento no extrato (evita importar duas vezes). */
  importId?: string | null;
  /** Texto original do extrato. */
  bankText?: string | null;
  /** Texto do extrato normalizado (chave dos nomes salvos). */
  importKey?: string | null;
  /** Gasto fixo que gerou este lançamento. */
  recurringId?: string | null;
}

export interface IncomeAmountEntry {
  from: Month;
  amount: Cents;
}

export interface IncomeFixa extends Spaced, Branded {
  id: string;
  name: string;
  kind: 'fixa';
  startMonth: Month;
  endMonth?: Month | null;
  history: IncomeAmountEntry[];
}

export interface IncomeAvulsa extends Spaced, Branded {
  id: string;
  name: string;
  kind: 'avulsa';
  month: Month;
  amount: Cents;
  importId?: string | null;
}

/** Venda (ou entrada) de um dia — usada no Negócio. */
export interface IncomeVenda extends Spaced, Branded {
  id: string;
  name: string;
  kind: 'venda';
  date: ISODate;
  amount: Cents;
  createdAt?: number;
  importId?: string | null;
}

export type Income = IncomeFixa | IncomeAvulsa | IncomeVenda;

export interface Goals {
  /** 'goals' no Pessoal; 'goals-{id do negócio}' nos negócios. */
  id: string;
  categoryLimits: Record<string, Cents>;
  cardLimitPct: Record<string, number>;
  savingsPct: number | null;
}

/** Gasto que se repete todo mês e entra sozinho no dia escolhido. */
export interface RecurringExpense extends Spaced, Branded {
  id: string;
  description: string;
  amount: Cents;
  categoryId: string;
  method: PaymentMethod;
  cardId?: string | null;
  /** Dia do mês (1–31; meses curtos usam o último dia). */
  day: number;
  startMonth: Month;
  endMonth?: Month | null;
  /** Último mês já lançado. */
  lastMonth?: Month | null;
  createdAt: number;
}

/** Nome do extrato que o usuário pediu para lembrar. */
export interface CategoryRule extends Spaced, Branded {
  id: string;
  /** Texto do extrato normalizado (ex.: "PG *GUILHERME"). */
  key: string;
  categoryId: string;
  /** Nome que aparece no app no lugar do texto do extrato. */
  name?: string | null;
  createdAt: number;
}

/** Formato antigo (um negócio só), lido para migrar para a coleção `businesses`. */
export interface BusinessSettings {
  id: 'business';
  enabled: boolean;
  name: string;
}

export const DEFAULT_BUSINESS: BusinessSettings = { id: 'business', enabled: false, name: 'Meu negócio' };

export function goalsIdFor(space: SpaceId): string {
  return space === PESSOAL ? 'goals' : `goals-${space}`;
}

/** Opções de cada parte do visual do mascote (a primeira é o padrão). */
export const LOOK_IDS = {
  head: ['nenhum', 'bone', 'gorro', 'chapeu', 'coroa', 'fone', 'faixa', 'festa'],
  eyes: ['nenhum', 'oculos', 'escuros', 'monoculo'],
  neck: ['nenhum', 'corrente', 'cachecol', 'gravata', 'borboleta', 'medalha'],
  extra: ['nenhum', 'maleta', 'mochila', 'relogio', 'cafe', 'celular', 'sacola', 'confete'],
  feet: ['creme', 'vermelho', 'azul', 'preto'],
  metal: ['ouro', 'prata', 'bronze'],
} as const;

/** Visual escolhido para o mascote: acessórios, tênis e o metal da moeda. */
export type MascotLook = { -readonly [K in keyof typeof LOOK_IDS]: (typeof LOOK_IDS)[K][number] };

export const DEFAULT_LOOK: MascotLook = {
  head: 'nenhum',
  eyes: 'nenhum',
  neck: 'nenhum',
  extra: 'nenhum',
  feet: 'creme',
  metal: 'ouro',
};

/** Lê um visual salvo (ou de backup), trocando o que não existir mais pelo padrão. */
export function normalizeLook(raw: unknown): MascotLook {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <K extends keyof MascotLook>(k: K): MascotLook[K] =>
    ((LOOK_IDS[k] as readonly string[]).includes(src[k] as string) ? src[k] : DEFAULT_LOOK[k]) as MascotLook[K];
  return {
    head: pick('head'),
    eyes: pick('eyes'),
    neck: pick('neck'),
    extra: pick('extra'),
    feet: pick('feet'),
    metal: pick('metal'),
  };
}

export interface FinanceData {
  categories: Category[];
  cards: Card[];
  expenses: Expense[];
  incomes: Income[];
  goals: Goals;
}

/** Dinheiro que o dono tirou do negócio: não entra nos custos dele (vira renda no Pessoal). */
export function isRetirada(e: Pick<Expense, 'categoryId' | 'space'>): boolean {
  const space = spaceOf(e);
  return space !== PESSOAL && e.categoryId === retiradaCategoryId(space);
}
