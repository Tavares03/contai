import { TestBed } from '@angular/core/testing';
import type { CollectionName, Store, StoreEntry } from './store';
import { FinanceStateService } from './finance-state.service';
import { DEFAULT_CATEGORIES, DEFAULT_GOALS } from './defaults';
import type { BackupFile } from './backup';

/** Store falso: avisa na hora, mas as escritas nunca "confirmam" (como o Firestore sem internet). */
class OfflineStore implements Store {
  readonly kind = 'cloud' as const;
  private watchers = new Map<CollectionName, (items: { id: string }[], fromServer: boolean) => void>();
  private rows = new Map<CollectionName, Map<string, { id: string }>>();
  puts: StoreEntry[] = [];
  putManyCalls = 0;

  watch<T extends { id: string }>(c: CollectionName, cb: (items: T[], fromServer: boolean) => void) {
    this.watchers.set(c, cb as (items: { id: string }[], fromServer: boolean) => void);
    return () => this.watchers.delete(c);
  }
  emit(c: CollectionName, items: { id: string }[], fromServer: boolean) {
    this.rows.set(c, new Map(items.map((i) => [i.id, i])));
    this.watchers.get(c)?.(items, fromServer);
  }
  private apply(c: CollectionName, item: { id: string }) {
    const m = this.rows.get(c) ?? new Map();
    m.set(item.id, item);
    this.rows.set(c, m);
    this.watchers.get(c)?.([...m.values()], false);
  }
  put<T extends { id: string }>(c: CollectionName, item: T): Promise<void> {
    this.puts.push({ c, item });
    this.apply(c, item);
    return new Promise(() => {});
  }
  remove(c: CollectionName, id: string): Promise<void> {
    this.rows.get(c)?.delete(id);
    this.watchers.get(c)?.([...(this.rows.get(c)?.values() ?? [])], false);
    return new Promise(() => {});
  }
  putMany(entries: StoreEntry[]): Promise<void> {
    this.putManyCalls += 1;
    this.puts.push(...entries);
    for (const e of entries) this.apply(e.c, e.item);
    return new Promise(() => {});
  }
}

function setup() {
  const state = TestBed.inject(FinanceStateService);
  const store = new OfflineStore();
  state.connect(store);
  return { state, store };
}

describe('FinanceStateService', () => {
  beforeEach(() => localStorage.clear());

  it('saveExpense não espera o store: o gasto aparece na hora', () => {
    const { state } = setup();
    const id = state.saveExpense({
      description: 'Almoço',
      amount: 3500,
      date: '2026-11-28',
      categoryId: 'cat-comida',
      method: 'pix',
      cardId: null,
      installments: 1,
    });
    expect(typeof id).toBe('string');
    expect(state.expenses().map((e) => e.id)).toContain(id);
  });

  it('saveExpense normaliza: só crédito tem parcelas, Pix não tem cartão', () => {
    const { state } = setup();
    const id = state.saveExpense({
      description: 'x',
      amount: 100,
      date: '2026-11-28',
      categoryId: 'cat-comida',
      method: 'pix',
      cardId: 'c1',
      installments: 5,
    });
    const e = state.expenses().find((x) => x.id === id)!;
    expect(e.installments).toBe(1);
    expect(e.cardId).toBeNull();
  });

  it('não semeia categorias com snapshot do cache', () => {
    const { store } = setup();
    store.emit('categories', [], false);
    expect(store.puts.filter((p) => p.c === 'categories')).toHaveLength(0);
    store.emit('categories', [], true);
    expect(store.puts.filter((p) => p.c === 'categories')).toHaveLength(DEFAULT_CATEGORIES.length);
  });

  it('não semeia de novo se já existem categorias', () => {
    const { store } = setup();
    store.emit('categories', [DEFAULT_CATEGORIES[0]], true);
    expect(store.puts.filter((p) => p.c === 'categories')).toHaveLength(0);
  });

  it('categoria usada é arquivada, não apagada', () => {
    const { state, store } = setup();
    store.emit('categories', DEFAULT_CATEGORIES, true);
    state.saveExpense({
      description: 'x',
      amount: 100,
      date: '2026-11-28',
      categoryId: 'cat-lazer',
      method: 'pix',
      installments: 1,
    });
    state.removeCategory('cat-lazer');
    expect(state.categories().find((c) => c.id === 'cat-lazer')?.archived).toBe(true);
  });

  it('mudar renda fixa a partir de um mês mantém os meses anteriores', () => {
    const { state } = setup();
    const id = state.saveIncome({
      name: 'Salário',
      kind: 'fixa',
      startMonth: '2026-01',
      endMonth: null,
      history: [{ from: '2026-01', amount: 150000 }],
    });
    state.setIncomeAmountFrom(id, '2026-12', 180000);
    const inc = state.incomes().find((i) => i.id === id)!;
    expect(inc.kind === 'fixa' && inc.history).toEqual([
      { from: '2026-01', amount: 150000 },
      { from: '2026-12', amount: 180000 },
    ]);
  });

  it('importBackup grava tudo de uma vez', () => {
    const { state, store } = setup();
    const file: BackupFile = {
      app: 'controle-financeiro',
      version: 1,
      exportedAt: '2026-11-28T00:00:00.000Z',
      data: { categories: DEFAULT_CATEGORIES, cards: [], expenses: [], incomes: [], goals: DEFAULT_GOALS },
    };
    const n = state.importBackup(file);
    expect(store.putManyCalls).toBe(1);
    expect(n).toBe(DEFAULT_CATEGORIES.length + 1);
  });

  it('erro de permissão do Firestore aparece com explicação', () => {
    const state = TestBed.inject(FinanceStateService);
    const failing: Store = {
      kind: 'cloud',
      watch: (_c, _cb, onError) => {
        onError?.({ code: 'permission-denied' });
        return () => {};
      },
      put: () => Promise.resolve(),
      remove: () => Promise.resolve(),
      putMany: () => Promise.resolve(),
    };
    state.connect(failing);
    expect(state.loadError()).toMatch(/regras do Firestore/);
    expect(state.ready()).toBe(false);
  });

  it('acessórios do Pipo ficam salvos e voltam no backup', () => {
    const { state, store } = setup();
    state.saveLook({ head: 'coroa', eyes: 'escuros', neck: 'nenhum', extra: 'maleta' });
    expect(state.look().head).toBe('coroa');
    expect(store.puts.at(-1)).toEqual({
      c: 'settings',
      item: { id: 'mascot', head: 'coroa', eyes: 'escuros', neck: 'nenhum', extra: 'maleta' },
    });
    expect(state.exportBackup().data.mascot?.extra).toBe('maleta');
  });

  it('lastLoggedAt é o lançamento mais recente', () => {
    const { state } = setup();
    expect(state.lastLoggedAt()).toBeNull();
    state.saveExpense({ description: 'a', amount: 1, date: '2026-11-01', categoryId: 'c', method: 'pix', installments: 1, createdAt: 100 });
    state.saveExpense({ description: 'b', amount: 1, date: '2026-10-01', categoryId: 'c', method: 'pix', installments: 1, createdAt: 500 });
    expect(state.lastLoggedAt()).toBe(500);
  });

  it('exportBackup inclui os dados atuais', () => {
    const { state, store } = setup();
    store.emit('categories', DEFAULT_CATEGORIES, true);
    const b = state.exportBackup();
    expect(b.app).toBe('controle-financeiro');
    expect(b.data.categories).toHaveLength(DEFAULT_CATEGORIES.length);
  });
});
