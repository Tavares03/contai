import {
  DEFAULT_LOOK,
  PAYMENT_METHODS,
  type Business,
  type BusinessSettings,
  type Card,
  type Category,
  type CategoryRule,
  type Expense,
  type Goals,
  type Income,
  type PipoLook,
  type RecurringExpense,
} from '../models';
import { DEFAULT_BUSINESS_GOALS, DEFAULT_GOALS } from './defaults';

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
    /** A partir dos gastos fixos e do Negócio (backups antigos não têm). */
    recurring?: RecurringExpense[];
    rules?: CategoryRule[];
    /** Formato de quando havia um negócio só (lido, não é mais gravado). */
    businessGoals?: Goals;
    business?: BusinessSettings;
    /** Vários negócios, com marcas. */
    businesses?: Business[];
    /** Metas de cada negócio ("goals-{id}"). */
    spaceGoals?: Goals[];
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
        recurring: list('recurring'),
        rules: list('rules'),
        business: settings.find((s) => s['id'] === 'business'),
        businesses: list('businesses'),
        spaceGoals: settings.filter((s) => typeof s['id'] === 'string' && s['id'].startsWith('goals-')),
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
  const readGoals = (raw: unknown, base: Goals): Goals => {
    const g = isObj(raw) ? raw : {};
    return {
      id: base.id,
      categoryLimits: isObj(g['categoryLimits']) ? (g['categoryLimits'] as Goals['categoryLimits']) : {},
      cardLimitPct: isObj(g['cardLimitPct']) ? (g['cardLimitPct'] as Goals['cardLimitPct']) : {},
      savingsPct: typeof g['savingsPct'] === 'number' ? g['savingsPct'] : base.savingsPct,
    };
  };
  const goals = readGoals(d['goals'], DEFAULT_GOALS);
  const optionalList = <T>(key: string, label: string): T[] | undefined => {
    const list = d[key];
    if (list === undefined || list === null) return undefined;
    if (!Array.isArray(list) || !list.every(hasId)) throw new Error(`O backup tem ${label} com dados inválidos.`);
    return list as T[];
  };
  const recurring = optionalList<RecurringExpense>('recurring', 'gastos fixos');
  const rules = optionalList<CategoryRule>('rules', 'nomes do extrato');
  const businesses = optionalList<Business>('businesses', 'negócios')?.map((x) => ({
    ...x,
    brands: Array.isArray(x.brands) ? x.brands : [],
  }));
  const spaceGoals = Array.isArray(d['spaceGoals'])
    ? (d['spaceGoals'] as unknown[])
        .filter((g): g is Record<string, unknown> => isObj(g) && typeof g['id'] === 'string' && g['id'].startsWith('goals-'))
        .map((g) => readGoals(g, { ...DEFAULT_GOALS, id: g['id'] as string }))
    : undefined;
  const b = d['business'];
  const business: BusinessSettings | undefined = isObj(b)
    ? { id: 'business', enabled: b['enabled'] === true, name: typeof b['name'] === 'string' ? b['name'] : 'Meu negócio' }
    : undefined;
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
      ...(recurring ? { recurring } : {}),
      ...(rules ? { rules } : {}),
      ...(isObj(d['businessGoals']) ? { businessGoals: readGoals(d['businessGoals'], DEFAULT_BUSINESS_GOALS) } : {}),
      ...(business ? { business } : {}),
      ...(businesses ? { businesses } : {}),
      ...(spaceGoals?.length ? { spaceGoals } : {}),
    },
  };
}
