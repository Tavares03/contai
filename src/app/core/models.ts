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

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  archived?: boolean;
}

export interface Card {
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

export interface Expense {
  id: string;
  description: string;
  amount: Cents;
  date: ISODate;
  categoryId: string;
  method: PaymentMethod;
  cardId?: string | null;
  installments: number;
  createdAt: number;
}

export interface IncomeAmountEntry {
  from: Month;
  amount: Cents;
}

export interface IncomeFixa {
  id: string;
  name: string;
  kind: 'fixa';
  startMonth: Month;
  endMonth?: Month | null;
  history: IncomeAmountEntry[];
}

export interface IncomeAvulsa {
  id: string;
  name: string;
  kind: 'avulsa';
  month: Month;
  amount: Cents;
}

export type Income = IncomeFixa | IncomeAvulsa;

export interface Goals {
  id: 'goals';
  categoryLimits: Record<string, Cents>;
  cardLimitPct: Record<string, number>;
  savingsPct: number | null;
}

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
