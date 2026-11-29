import { PESSOAL, type SpaceId } from './models';

/** As palavras que mudam entre o Pessoal e o Negócio. */
export interface SpaceWords {
  /** "Renda" / "Vendas" */
  income: string;
  /** "da renda" / "das vendas" */
  ofIncome: string;
  /** "Gastei" / "Custos" */
  spent: string;
  /** "gasto" / "custo" */
  expense: string;
  /** "gastos" / "custos" */
  expenses: string;
  /** "Gastos" / "Custos" */
  Expenses: string;
  /** "Lançar gasto" / "Lançar custo" */
  add: string;
  /** "Novo gasto" / "Novo custo" */
  newOne: string;
  /** "Sobra" / "Lucro" */
  balance: string;
  /** "Sobrou" / "Lucro" */
  balancePast: string;
  /** "Faltou" / "Prejuízo" */
  deficit: string;
  /** "Gasto fixo" / "Custo fixo" */
  fixed: string;
  /** "Gastos fixos" / "Custos fixos" */
  fixedPlural: string;
}

const PESSOAL_WORDS: SpaceWords = {
  income: 'Renda',
  ofIncome: 'da renda',
  spent: 'Gastei',
  expense: 'gasto',
  expenses: 'gastos',
  Expenses: 'Gastos',
  add: 'Lançar gasto',
  newOne: 'Novo gasto',
  balance: 'Sobra',
  balancePast: 'Sobrou',
  deficit: 'Faltou',
  fixed: 'Gasto fixo',
  fixedPlural: 'Gastos fixos',
};

const NEGOCIO: SpaceWords = {
  income: 'Vendas',
  ofIncome: 'das vendas',
  spent: 'Custos',
  expense: 'custo',
  expenses: 'custos',
  Expenses: 'Custos',
  add: 'Lançar custo',
  newOne: 'Novo custo',
  balance: 'Lucro',
  balancePast: 'Lucro',
  deficit: 'Prejuízo',
  fixed: 'Custo fixo',
  fixedPlural: 'Custos fixos',
};

export function wordsFor(space: SpaceId): SpaceWords {
  return space === PESSOAL ? PESSOAL_WORDS : NEGOCIO;
}
