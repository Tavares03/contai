import { TestBed } from '@angular/core/testing';
import type { CollectionName, Store, StoreEntry } from './store';
import { FinanceStateService } from './finance-state.service';
import { DEFAULT_CATEGORIES, DEFAULT_GOALS } from './defaults';
import type { BackupFile } from './backup';

/** Store falso: avisa na hora, mas as escritas nunca "confirmam" (como o Firestore sem internet). */
class OfflineStore implements Store {
  readonly kind = 'cloud' as const;
  private watchers = new Map<
    CollectionName,
    (items: { id: string }[], fromServer: boolean) => void
  >();
  private rows = new Map<CollectionName, Map<string, { id: string }>>();
  puts: StoreEntry[] = [];
  putManyCalls = 0;

  watch<T extends { id: string }>(
    c: CollectionName,
    cb: (items: T[], fromServer: boolean) => void,
  ) {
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
      data: {
        categories: DEFAULT_CATEGORIES,
        cards: [],
        expenses: [],
        incomes: [],
        goals: DEFAULT_GOALS,
      },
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

  it('visual do mascote fica salvo e volta no backup', () => {
    const { state, store } = setup();
    const look = {
      v: 2 as const,
      items: {
        head: { id: 'coroa' },
        hand: { id: 'maleta' },
        feet: { id: 'street', color: 'blue' },
      },
      coin: 'prata' as const,
      customColor: null,
      best: 'prata' as const,
    };
    state.saveLook(look);
    expect(state.look().items.head?.id).toBe('coroa');
    expect(store.puts.at(-1)).toEqual({ c: 'settings', item: { id: 'mascot', ...look } });
    expect(state.exportBackup().data.mascot?.items.hand?.id).toBe('maleta');
  });

  it('lastLoggedAt é o lançamento mais recente', () => {
    const { state } = setup();
    expect(state.lastLoggedAt()).toBeNull();
    state.saveExpense({
      description: 'a',
      amount: 1,
      date: '2026-11-01',
      categoryId: 'c',
      method: 'pix',
      installments: 1,
      createdAt: 100,
    });
    state.saveExpense({
      description: 'b',
      amount: 1,
      date: '2026-10-01',
      categoryId: 'c',
      method: 'pix',
      installments: 1,
      createdAt: 500,
    });
    expect(state.lastLoggedAt()).toBe(500);
  });

  it('exportBackup inclui os dados atuais', () => {
    const { state, store } = setup();
    store.emit('categories', DEFAULT_CATEGORIES, true);
    const b = state.exportBackup();
    expect(b.app).toBe('controle-financeiro');
    expect(b.data.categories).toHaveLength(DEFAULT_CATEGORIES.length);
  });

  // ---------- Negócios, marcas, fixos e extrato ----------
  function emitAll(
    store: OfflineStore,
    settings: { id: string }[] = [],
    businesses: { id: string }[] = [],
  ) {
    store.emit('categories', DEFAULT_CATEGORIES, true);
    for (const c of ['cards', 'expenses', 'incomes', 'recurring', 'rules'] as const)
      store.emit(c, [], true);
    store.emit('businesses', businesses, true);
    store.emit('settings', settings, true);
  }

  const biz = (state: FinanceStateService, name: string, brands: string[] = []) =>
    state.createBusiness({ name, icon: '🍔', color: '#eb6834', template: 'comida', brands });

  it('cada negócio é um espaço separado, com categorias do modelo escolhido', () => {
    const { state, store } = setup();
    emitAll(store);
    const burger = biz(state, 'Grupo Burger');
    const pizza = state.createBusiness({
      name: 'Pizzaria',
      icon: '🍕',
      color: '#2a78d6',
      template: 'comida',
    });
    expect(state.businesses().map((b) => b.name)).toEqual(['Grupo Burger', 'Pizzaria']);

    state.saveExpense({
      description: 'Almoço',
      amount: 3000,
      date: '2026-11-10',
      categoryId: 'cat-comida',
      method: 'pix',
      installments: 1,
    });
    state.setSpace(burger);
    expect(state.categories().some((c) => c.id === `cat-${burger}-retirada`)).toBe(true);
    expect(state.categories().some((c) => c.id === `cat-${burger}-bebidas`)).toBe(true);
    state.saveExpense({
      description: 'Carne',
      amount: 50000,
      date: '2026-11-10',
      categoryId: `cat-${burger}-insumos`,
      method: 'pix',
      installments: 1,
    });
    state.setSpace(pizza);
    state.saveExpense({
      description: 'Queijo',
      amount: 20000,
      date: '2026-11-10',
      categoryId: `cat-${pizza}-insumos`,
      method: 'pix',
      installments: 1,
    });

    expect(state.expenses().map((e) => e.description)).toEqual(['Queijo']);
    state.setSpace(burger);
    expect(state.expenses().map((e) => [e.description, e.space])).toEqual([['Carne', burger]]);
    state.setSpace('pessoal');
    expect(state.expenses().map((e) => e.description)).toEqual(['Almoço']);
    expect(state.expenses()[0].space).toBeUndefined();
  });

  it('resultado de cada espaço no mês (para o seletor e a visão geral)', () => {
    const { state, store } = setup();
    emitAll(store);
    const a = biz(state, 'A');
    const b = biz(state, 'B');
    state.setSpace(a);
    state.saveIncome({ name: 'Vendas do dia', kind: 'venda', date: '2026-11-10', amount: 100000 });
    state.saveExpense({
      description: 'x',
      amount: 30000,
      date: '2026-11-10',
      categoryId: `cat-${a}-insumos`,
      method: 'pix',
      installments: 1,
    });
    state.setSpace(b);
    state.saveIncome({ name: 'Vendas do dia', kind: 'venda', date: '2026-11-11', amount: 50000 });
    expect(state.spaceResult(a, '2026-11')).toMatchObject({
      revenue: 100000,
      cashOut: 30000,
      result: 70000,
    });
    expect(state.spaceResult(b, '2026-11')).toMatchObject({
      revenue: 50000,
      cashOut: 0,
      result: 50000,
    });
  });

  it('arquivar um negócio volta para o Pessoal e não apaga nada', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = biz(state, 'Loja');
    state.setSpace(id);
    state.saveIncome({ name: 'Vendas do dia', kind: 'venda', date: '2026-11-10', amount: 100000 });
    state.archiveBusiness(id);
    expect(state.space()).toBe('pessoal');
    expect(state.hasBusiness()).toBe(false);
    expect(
      state.exportBackup().data.incomes.some((i) => i.kind === 'venda' && i.space === id),
    ).toBe(true);
    state.restoreBusiness(id);
    expect(state.businesses().map((b) => b.id)).toEqual([id]);
  });

  it('o negócio do formato antigo (um só) continua funcionando e é migrado', () => {
    const { state, store } = setup();
    emitAll(store, [{ id: 'business', enabled: true, name: 'Hamburgueria' } as { id: string }]);
    expect(state.businesses().map((b) => [b.id, b.name])).toEqual([['negocio', 'Hamburgueria']]);
    TestBed.tick();
    expect(store.puts.some((p) => p.c === 'businesses' && p.item.id === 'negocio')).toBe(true);
    state.setSpace('negocio');
    expect(state.isBusiness()).toBe(true);
  });

  it('retirada não é custo no negócio e entra como renda no Pessoal, com o nome do negócio', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = biz(state, 'Loja');
    state.setSpace(id);
    state.saveIncome({ name: 'Vendas do dia', kind: 'venda', date: '2026-11-10', amount: 500000 });
    state.saveExpense({
      description: 'Pró-labore',
      amount: 200000,
      date: '2026-11-15',
      categoryId: `cat-${id}-retirada`,
      method: 'pix',
      installments: 1,
    });
    expect(state.data().expenses).toHaveLength(0);
    expect(state.parcels()).toHaveLength(1); // aparece na lista de custos
    state.setSpace('pessoal');
    expect(state.data().incomes).toEqual([
      expect.objectContaining({
        kind: 'avulsa',
        month: '2026-11',
        amount: 200000,
        name: 'Retiradas · Loja',
      }),
    ]);
    expect(state.incomes()).toHaveLength(0);
  });

  it('marcas: o filtro separa vendas e custos, e a marca recebe a parte dela dos custos gerais', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = biz(state, 'Grupo Burger', ['Carne', 'Frango']);
    state.setSpace(id);
    const [carne, frango] = state.brands();
    state.saveIncome({
      name: 'Vendas',
      kind: 'venda',
      date: '2026-11-10',
      amount: 900000,
      brandId: carne.id,
    });
    state.saveIncome({
      name: 'Vendas',
      kind: 'venda',
      date: '2026-11-10',
      amount: 600000,
      brandId: frango.id,
    });
    state.saveExpense({
      description: 'Carne',
      amount: 300000,
      date: '2026-11-05',
      categoryId: `cat-${id}-insumos`,
      method: 'pix',
      installments: 1,
      brandId: carne.id,
    });
    state.saveExpense({
      description: 'Frango',
      amount: 300000,
      date: '2026-11-05',
      categoryId: `cat-${id}-insumos`,
      method: 'pix',
      installments: 1,
      brandId: frango.id,
    });
    state.saveExpense({
      description: 'Aluguel',
      amount: 300000,
      date: '2026-11-05',
      categoryId: `cat-${id}-aluguel`,
      method: 'pix',
      installments: 1,
    });

    expect(state.expenses()).toHaveLength(3);
    state.setBrandFilter(frango.id);
    expect(state.expenses().map((e) => e.description)).toEqual(['Frango']);
    expect(state.sales().map((s) => s.amount)).toEqual([600000]);
    // Frango fez 40% das vendas: leva 40% do aluguel.
    expect(state.allocation()('2026-11')).toBe(120000);
    state.setBrandFilter('geral');
    expect(state.expenses().map((e) => e.description)).toEqual(['Aluguel']);
    expect(state.allocation()('2026-11')).toBe(0);

    // Lançamento novo com uma marca filtrada já vem nela.
    state.setBrandFilter(carne.id);
    expect(state.defaultBrandId()).toBe(carne.id);
    // Pendentes e cartões não dependem do filtro.
    expect(state.cardParcels()).toHaveLength(3);
  });

  it('a marca só fica guardada em lançamentos de negócio', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = state.saveExpense({
      description: 'x',
      amount: 1,
      date: '2026-11-10',
      categoryId: 'cat-comida',
      method: 'pix',
      installments: 1,
      brandId: 'qualquer',
    });
    expect(state.expenses().find((e) => e.id === id)?.brandId).toBeUndefined();
  });

  it('marcas: criar, renomear e arquivar ficam no próprio negócio', () => {
    const { state, store } = setup();
    emitAll(store);
    const id = biz(state, 'Grupo');
    const b = state.saveBrand(id, { name: 'Carne', color: '#eb6834' });
    state.saveBrand(id, { id: b, name: 'Carne Premium', color: '#eb6834' });
    state.setSpace(id);
    expect(state.brands().map((x) => x.name)).toEqual(['Carne Premium']);
    state.setBrandArchived(id, b, true);
    expect(state.brands()).toEqual([]);
    expect(state.allBusinesses()[0].brands[0].archived).toBe(true);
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
    const id = state.saveExpenseAsRecurring({
      description: 'Netflix',
      amount: 5590,
      date: '2026-11-03',
      categoryId: 'cat-lazer',
      method: 'pix',
      installments: 1,
    });
    TestBed.tick();
    const r = state.recurring()[0];
    expect(r).toMatchObject({ day: 3, startMonth: '2026-11', lastMonth: '2026-11' });
    expect(
      state
        .expenses()
        .filter((e) => e.recurringId === r.id)
        .map((e) => e.id),
    ).toEqual([id]);
  });

  it('lembrar um nome do extrato categoriza os pendentes iguais', () => {
    const { state, store } = setup();
    emitAll(store);
    const base = {
      amount: 1200,
      method: 'credito' as const,
      installments: 1,
      categoryId: 'pendente',
      description: 'Pg *Guilherme',
    };
    state.importEntries(
      [
        {
          ...base,
          id: 'a',
          date: '2026-11-01',
          createdAt: 1,
          pending: true,
          importKey: 'PG *GUILHERME',
          bankText: 'PG *GUILHERME 1',
        },
        {
          ...base,
          id: 'b',
          date: '2026-11-02',
          createdAt: 2,
          pending: true,
          importKey: 'PG *GUILHERME',
          bankText: 'PG *GUILHERME 2',
        },
        {
          ...base,
          id: 'c',
          date: '2026-11-03',
          createdAt: 3,
          pending: true,
          importKey: 'OUTRA COISA',
          bankText: 'OUTRA COISA',
        },
      ],
      [],
    );
    expect(state.pendingExpenses()).toHaveLength(3);
    const n = state.saveRule('PG *GUILHERME', 'cat-transporte', 'Estacionamento');
    expect(n).toBe(2);
    expect(state.pendingExpenses().map((e) => e.id)).toEqual(['c']);
    const a = state.expenses().find((e) => e.id === 'a')!;
    expect(a).toMatchObject({
      categoryId: 'cat-transporte',
      description: 'Estacionamento',
      bankText: 'PG *GUILHERME 1',
    });
    expect(a.pending).toBeUndefined();
    expect(state.rules()).toEqual([
      expect.objectContaining({
        key: 'PG *GUILHERME',
        categoryId: 'cat-transporte',
        name: 'Estacionamento',
      }),
    ]);
  });

  it('backup leva e traz fixos, nomes, metas e os negócios', () => {
    const { state, store } = setup();
    emitAll(store);
    biz(state, 'Loja', ['Marca A']);
    state.saveRule('PG *GUILHERME', 'cat-transporte');
    state.saveRecurring({
      description: 'Aluguel',
      amount: 1000,
      categoryId: 'cat-moradia',
      method: 'pix',
      day: 28,
      startMonth: '2026-11',
    });
    const b = state.exportBackup();
    expect(b.data.rules).toHaveLength(1);
    expect(b.data.recurring).toHaveLength(1);
    expect(b.data.businesses?.[0]).toMatchObject({
      name: 'Loja',
      brands: [expect.objectContaining({ name: 'Marca A' })],
    });
    const other = setup();
    other.state.importBackup(b);
    const items = other.store.puts.map((p) => p.c);
    expect(items).toContain('rules');
    expect(items).toContain('recurring');
    expect(other.store.puts.some((p) => p.c === 'businesses')).toBe(true);
  });
});
