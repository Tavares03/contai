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

/** Espaço dos dados: o pessoal (padrão) ou o do negócio. */
export type SpaceId = 'pessoal' | 'negocio';

/** Itens do Negócio têm `space: 'negocio'`; sem o campo, são do Pessoal. */
export interface Spaced {
  space?: 'negocio';
}

export function spaceOf(item: Spaced): SpaceId {
  return item.space === 'negocio' ? 'negocio' : 'pessoal';
}

/** Categoria dos gastos que vieram do extrato sem categoria. */
export const PENDING_CATEGORY_ID = 'pendente';
/** Categoria do Negócio para o dinheiro que o dono tira para si (pró-labore). */
export const RETIRADA_CATEGORY_ID = 'cat-n-retirada';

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

export interface Expense extends Spaced {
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

export interface IncomeFixa extends Spaced {
  id: string;
  name: string;
  kind: 'fixa';
  startMonth: Month;
  endMonth?: Month | null;
  history: IncomeAmountEntry[];
}

export interface IncomeAvulsa extends Spaced {
  id: string;
  name: string;
  kind: 'avulsa';
  month: Month;
  amount: Cents;
  importId?: string | null;
}

/** Venda (ou entrada) de um dia — usada no Negócio. */
export interface IncomeVenda extends Spaced {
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
  id: 'goals' | 'goals-negocio';
  categoryLimits: Record<string, Cents>;
  cardLimitPct: Record<string, number>;
  savingsPct: number | null;
}

/** Gasto que se repete todo mês e entra sozinho no dia escolhido. */
export interface RecurringExpense extends Spaced {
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
export interface CategoryRule extends Spaced {
  id: string;
  /** Texto do extrato normalizado (ex.: "PG *GUILHERME"). */
  key: string;
  categoryId: string;
  /** Nome que aparece no app no lugar do texto do extrato. */
  name?: string | null;
  createdAt: number;
}

export interface BusinessSettings {
  id: 'business';
  enabled: boolean;
  name: string;
}

export const DEFAULT_BUSINESS: BusinessSettings = { id: 'business', enabled: false, name: 'Meu negócio' };

/** Acessórios escolhidos para o Pipo (mascote). */
export interface PipoLook {
  head: 'nenhum' | 'gorro' | 'chapeu' | 'bone' | 'coroa';
  eyes: 'nenhum' | 'oculos' | 'escuros';
  neck: 'nenhum' | 'gravata' | 'cachecol' | 'medalha';
  extra: 'nenhum' | 'maleta' | 'mochila' | 'confete';
}

export const DEFAULT_LOOK: PipoLook = { head: 'nenhum', eyes: 'nenhum', neck: 'nenhum', extra: 'nenhum' };

export interface FinanceData {
  categories: Category[];
  cards: Card[];
  expenses: Expense[];
  incomes: Income[];
  goals: Goals;
}

/** Dados do Negócio que não entram nos custos: as retiradas do dono. */
export function isRetirada(e: Pick<Expense, 'categoryId'>): boolean {
  return e.categoryId === RETIRADA_CATEGORY_ID;
}
