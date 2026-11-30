import { DEFAULT_CATEGORIES, DEFAULT_GOALS } from './defaults';
import { parseBackupText, readLocalBackup, validateBackup } from './backup';

const valid = {
  app: 'controle-financeiro',
  version: 1,
  exportedAt: '2026-11-28T12:00:00.000Z',
  data: {
    categories: DEFAULT_CATEGORIES,
    cards: [],
    expenses: [
      {
        id: 'e1',
        description: 'Almoço',
        amount: 3500,
        date: '2026-11-28',
        categoryId: 'cat-comida',
        method: 'pix',
        cardId: null,
        installments: 1,
        createdAt: 1,
      },
    ],
    incomes: [],
    goals: DEFAULT_GOALS,
  },
};

describe('validateBackup', () => {
  it('recusa objeto vazio', () => {
    expect(() => validateBackup({})).toThrow(/backup/i);
  });

  it('recusa backup de outro app', () => {
    expect(() => validateBackup({ ...valid, app: 'outro' })).toThrow(/backup/i);
  });

  it('recusa gasto com valor inválido', () => {
    const bad = structuredClone(valid);
    (bad.data.expenses[0] as { amount: unknown }).amount = 'muito';
    expect(() => validateBackup(bad)).toThrow(/gasto/i);
  });

  it('aceita backup válido', () => {
    const b = validateBackup(structuredClone(valid));
    expect(b.data.expenses).toHaveLength(1);
    expect(b.data.goals.id).toBe('goals');
  });
});

describe('readLocalBackup', () => {
  const mem = (rows: Record<string, unknown>) => {
    const m = new Map(Object.entries(rows).map(([k, v]) => [k, JSON.stringify(v)]));
    return { getItem: (k: string) => m.get(k) ?? null } as Storage;
  };

  it('sem dados no aparelho devolve null', () => {
    expect(readLocalBackup(mem({}))).toBeNull();
  });

  it('só com as categorias padrão também devolve null', () => {
    expect(
      readLocalBackup(mem({ 'contai.v1.categories': { 'cat-comida': DEFAULT_CATEGORIES[0] } })),
    ).toBeNull();
  });

  it('monta um backup com o que está no aparelho', () => {
    const b = readLocalBackup(
      mem({
        'contai.v1.expenses': { e1: valid.data.expenses[0] },
        'contai.v1.categories': { 'cat-comida': DEFAULT_CATEGORIES[0] },
        'contai.v1.settings': {
          mascot: { id: 'mascot', head: 'coroa', eyes: 'nenhum', neck: 'nenhum', extra: 'nenhum' },
        },
      }),
    )!;
    expect(b.data.expenses).toHaveLength(1);
    expect(b.data.categories).toHaveLength(1);
    // visual antigo (desenho em SVG) vira o visual do Pipo 3D
    expect(b.data.mascot?.items.head?.id).toBe('coroa');
    expect(b.data.mascot?.coin).toBe('auto');
  });

  it('dado corrompido no aparelho é ignorado', () => {
    const s = {
      getItem: (k: string) => (k === 'contai.v1.expenses' ? '{quebrado' : null),
    } as Storage;
    expect(readLocalBackup(s)).toBeNull();
  });
});

describe('parseBackupText', () => {
  it('texto que não é JSON dá erro claro', () => {
    expect(() => parseBackupText('isso não é json')).toThrow(/arquivo/i);
  });
});
