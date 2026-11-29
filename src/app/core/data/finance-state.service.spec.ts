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

  // ---------- Negócio, fixos e extrato ----------
  function emitAll(store: OfflineStore, settings: { id: string }[] = []) {
    store.emit('categories', DEFAULT_CATEGORIES, true);
    for (const c of ['cards', 'expenses', 'incomes', 'recurring', 'rules'] as const) store.emit(c, [], true);
    store.emit('settings', settings, true);
  }

  it('Negócio separa os dados: cada espaço vê só os seus', () => {
    const { state, store } = setup();
    emitAll(store);
    state.enableBusiness('Hamburgueria');
    expect(state.business()).toMatchObject({ enabled: true, name: 'Hamburgueria' });
    expect(state.categories().every((c) => !c.space)).toBe(true);

    state.saveExpense({ description: 'Almoço', amount: 3000, date: '2026-11-10', categoryId: 'cat-comida', method: 'pix', installments: 1 });
    state.setSpace('negocio');
    expect(state.categories().some((c) => c.id === 'cat-n-retirada')).toBe(true);
    expect(state.expenses()).toHaveLength(0);
    state.saveExpense({ description: 'Carne', amount: 50000, date: '2026-11-10', categoryId: 'cat-n-insumos', method: 'pix', installments: 1 });
    expect(state.expenses().map((e) => [e.description, e.space])).toEqual([['Carne', 'negocio']]);

    state.setSpace('pessoal');
    expect(state.expenses().map((e) => e.description)).toEqual(['Almoço']);
    expect(state.expenses()[0].space).toBeUndefined();
  });

  it('desligar o Negócio volta para o Pessoal sem apagar nada', () => {
    const { state, store } = setup();
    emitAll(store);
    state.enableBusiness('Loja');
    state.setSpace('negocio');
    state.saveIncome({ name: 'Vendas do dia', kind: 'venda', date: '2026-11-10', amount: 100000 });
    state.disableBusiness();
    expect(state.space()).toBe('pessoal');
    expect(state.exportBackup().data.incomes.some((i) => i.kind === 'venda' && i.space === 'negocio')).toBe(true);
  });

  it('retirada do Negócio não é custo lá e entra como renda no Pessoal', () => {
    const { state, store } = setup();
    emitAll(store);
    state.enableBusiness('Loja');
    state.setSpace('negocio');
    state.saveIncome({ name: 'Vendas do dia', kind: 'venda', date: '2026-11-10', amount: 500000 });
    state.saveExpense({ description: 'Pró-labore', amount: 200000, date: '2026-11-15', categoryId: 'cat-n-retirada', method: 'pix', installments: 1 });
    expect(state.data().expenses).toHaveLength(0);
    expect(state.parcels()).toHaveLength(1); // aparece na lista de custos
    state.setSpace('pessoal');
    expect(state.data().incomes).toEqual([
      expect.objectContaining({ kind: 'avulsa', month: '2026-11', amount: 200000, name: 'Retiradas · Loja' }),
    ]);
    expect(state.incomes()).toHaveLength(0);
  });

  it('gasto fixo é lançado quando a lista chega do servidor e não volta depois de apagado', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = state.saveRecurring({
      description: 'Internet',
      amount: 9990,
      categoryId: 'cat-contas',
      method: 'pix',
      day: 1,
      startMonth: '2026-10',
    });
    TestBed.tick();
    const occ = state.expenses().filter((e) => e.recurringId === id);
    expect(occ.length).toBeGreaterThanOrEqual(2);
    expect(state.recurring()[0].lastMonth).toBeTruthy();
    state.deleteExpense(occ[0].id);
    TestBed.tick();
    expect(state.expenses().filter((e) => e.recurringId === id)).toHaveLength(occ.length - 1);
  });

  it('"Repetir todo mês" cria o fixo e conta o lançamento de hoje como o do mês', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = state.saveExpenseAsRecurring({ description: 'Netflix', amount: 5590, date: '2026-11-03', categoryId: 'cat-lazer', method: 'pix', installments: 1 });
    TestBed.tick();
    const r = state.recurring()[0];
    expect(r).toMatchObject({ day: 3, startMonth: '2026-11', lastMonth: '2026-11' });
    expect(state.expenses().filter((e) => e.recurringId === r.id).map((e) => e.id)).toEqual([id]);
  });

  it('lembrar um nome do extrato categoriza os pendentes iguais', () => {
    const { state, store } = setup();
    emitAll(store);
    const base = { amount: 1200, method: 'credito' as const, installments: 1, categoryId: 'pendente', description: 'Pg *Guilherme' };
    state.importEntries(
      [
        { ...base, id: 'a', date: '2026-11-01', createdAt: 1, pending: true, importKey: 'PG *GUILHERME', bankText: 'PG *GUILHERME 1' },
        { ...base, id: 'b', date: '2026-11-02', createdAt: 2, pending: true, importKey: 'PG *GUILHERME', bankText: 'PG *GUILHERME 2' },
        { ...base, id: 'c', date: '2026-11-03', createdAt: 3, pending: true, importKey: 'OUTRA COISA', bankText: 'OUTRA COISA' },
      ],
      [],
    );
    expect(state.pendingExpenses()).toHaveLength(3);
    const n = state.saveRule('PG *GUILHERME', 'cat-transporte', 'Estacionamento');
    expect(n).toBe(2);
    expect(state.pendingExpenses().map((e) => e.id)).toEqual(['c']);
    const a = state.expenses().find((e) => e.id === 'a')!;
    expect(a).toMatchObject({ categoryId: 'cat-transporte', description: 'Estacionamento', bankText: 'PG *GUILHERME 1' });
    expect(a.pending).toBeUndefined();
    expect(state.rules()).toEqual([expect.objectContaining({ key: 'PG *GUILHERME', categoryId: 'cat-transporte', name: 'Estacionamento' })]);
  });

  it('backup leva e traz fixos, nomes, metas e o Negócio', () => {
    const { state, store } = setup();
    emitAll(store);
    state.enableBusiness('Loja');
    state.saveRule('PG *GUILHERME', 'cat-transporte');
    state.saveRecurring({ description: 'Aluguel', amount: 1000, categoryId: 'cat-moradia', method: 'pix', day: 28, startMonth: '2026-11' });
    const b = state.exportBackup();
    expect(b.data.rules).toHaveLength(1);
    expect(b.data.recurring).toHaveLength(1);
    expect(b.data.business?.enabled).toBe(true);
    const other = setup();
    other.state.importBackup(b);
    const items = other.store.puts.map((p) => p.c);
    expect(items).toContain('rules');
    expect(items).toContain('recurring');
    expect(other.store.puts.some((p) => p.c === 'settings' && p.item.id === 'business')).toBe(true);
  });
});
