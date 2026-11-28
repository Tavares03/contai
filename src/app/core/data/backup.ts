import { DEFAULT_LOOK, PAYMENT_METHODS, type Card, type Category, type Expense, type Goals, type Income, type PipoLook } from '../models';
import { DEFAULT_GOALS } from './defaults';

export interface BackupFile {
  app: 'controle-financeiro';
  version: 1;
  exportedAt: string;
  data: {
    categories: Category[];
    cards: Card[];
    expenses: Expense[];
    incomes: Income[];
    goals: Goals;
    mascot?: PipoLook;
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const hasId = (v: unknown) => isObj(v) && typeof v['id'] === 'string' && v['id'].length > 0;
const METHODS = new Set(PAYMENT_METHODS.map((m) => m.id));

/**
 * Lê o que ficou guardado no aparelho pelo modo local (antes da nuvem).
 * Devolve null se não houver nada do usuário (só categorias padrão não contam).
 */
export function readLocalBackup(storage: Storage, prefix = 'contai.v1.'): BackupFile | null {
  const list = (c: string): unknown[] => {
    try {
      const raw = storage.getItem(prefix + c);
      const obj = raw ? JSON.parse(raw) : {};
      return isObj(obj) ? Object.values(obj) : [];
    } catch {
      return [];
    }
  };
  const expenses = list('expenses');
  const incomes = list('incomes');
  const cards = list('cards');
  if (!expenses.length && !incomes.length && !cards.length) return null;
  const settings = list('settings').filter(isObj);
  try {
    return validateBackup({
      app: 'controle-financeiro',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        categories: list('categories'),
        cards,
        expenses,
        incomes,
        goals: settings.find((s) => s['id'] === 'goals'),
        mascot: settings.find((s) => s['id'] === 'mascot'),
      },
    });
  } catch {
    return null;
  }
}

export function parseBackupText(text: string): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Esse arquivo não pôde ser lido. Escolha o arquivo .json exportado pelo app.');
  }
  return validateBackup(json);
}

export function validateBackup(json: unknown): BackupFile {
  if (!isObj(json) || json['app'] !== 'controle-financeiro' || json['version'] !== 1 || !isObj(json['data'])) {
    throw new Error('Esse arquivo não é um backup do Contaí.');
  }
  const d = json['data'];
  const lists = { categories: 'categorias', cards: 'cartões', expenses: 'gastos', incomes: 'rendas' } as const;
  for (const [key, label] of Object.entries(lists)) {
    const list = d[key];
    if (!Array.isArray(list)) throw new Error(`O backup está incompleto: falta a lista de ${label}.`);
    if (!list.every(hasId)) throw new Error(`O backup tem ${label} sem identificação.`);
  }
  for (const e of d['expenses'] as Record<string, unknown>[]) {
    const ok =
      Number.isInteger(e['amount']) &&
      typeof e['date'] === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(e['date']) &&
      typeof e['categoryId'] === 'string' &&
      METHODS.has(e['method'] as Expense['method']);
    if (!ok) throw new Error(`Um gasto do backup está com dados inválidos (${String(e['id'])}).`);
  }
  const g = isObj(d['goals']) ? d['goals'] : {};
  const goals: Goals = {
    id: 'goals',
    categoryLimits: isObj(g['categoryLimits']) ? (g['categoryLimits'] as Goals['categoryLimits']) : {},
    cardLimitPct: isObj(g['cardLimitPct']) ? (g['cardLimitPct'] as Goals['cardLimitPct']) : {},
    savingsPct: typeof g['savingsPct'] === 'number' ? g['savingsPct'] : DEFAULT_GOALS.savingsPct,
  };
  return {
    app: 'controle-financeiro',
    version: 1,
    exportedAt: typeof json['exportedAt'] === 'string' ? json['exportedAt'] : new Date().toISOString(),
    data: {
      categories: d['categories'] as Category[],
      cards: d['cards'] as Card[],
      expenses: d['expenses'] as Expense[],
      incomes: d['incomes'] as Income[],
      goals,
      mascot: isObj(d['mascot']) ? { ...DEFAULT_LOOK, ...(d['mascot'] as Partial<PipoLook>) } : undefined,
    },
  };
}
