import { DEFAULT_CATEGORIES, DEFAULT_GOALS } from './defaults';
import { parseBackupText, validateBackup } from './backup';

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

describe('parseBackupText', () => {
  it('texto que não é JSON dá erro claro', () => {
    expect(() => parseBackupText('isso não é json')).toThrow(/arquivo/i);
  });
});
