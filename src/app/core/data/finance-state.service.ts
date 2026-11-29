import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { monthOf, todayISO } from '../dates';
import { dueOccurrences, occurrenceExpense, recurringExpenseId } from '../finance/recurring';
import { allParcels } from '../finance/summary';
import { ruleMatches } from '../import/categorize';
import {
  DEFAULT_BUSINESS,
  DEFAULT_LOOK,
  isRetirada,
  PENDING_CATEGORY_ID,
  spaceOf,
  type BusinessSettings,
  type Card,
  type Category,
  type CategoryRule,
  type Expense,
  type FinanceData,
  type Goals,
  type Income,
  type IncomeAvulsa,
  type IncomeFixa,
  type IncomeVenda,
  type Month,
  type PipoLook,
  type RecurringExpense,
  type SpaceId,
  type Spaced,
} from '../models';
import { ToastService } from '../toast.service';
import { wordsFor } from '../words';
import { AuthService } from './auth.service';
import type { BackupFile } from './backup';
import { DEFAULT_BUSINESS_CATEGORIES, DEFAULT_BUSINESS_GOALS, DEFAULT_CATEGORIES, DEFAULT_GOALS } from './defaults';
import { LocalStore } from './local-store';
import { COLLECTIONS, hashId, newId, type CollectionName, type Store, type StoreEntry } from './store';

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'cardId'> & {
  id?: string;
  cardId?: string | null;
  createdAt?: number;
};
export type CardInput = Omit<Card, 'id'> & { id?: string };
export type CategoryInput = Omit<Category, 'id' | 'order'> & { id?: string; order?: number };
export type IncomeInput = (Omit<IncomeFixa, 'id'> | Omit<IncomeAvulsa, 'id'> | Omit<IncomeVenda, 'id'>) & { id?: string };
export type RecurringInput = Omit<RecurringExpense, 'id' | 'createdAt' | 'lastMonth'> & {
  id?: string;
  lastMonth?: Month | null;
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const SPACE_KEY = 'contai.space';

function readSavedSpace(): SpaceId {
  try {
    return localStorage.getItem(SPACE_KEY) === 'negocio' ? 'negocio' : 'pessoal';
  } catch {
    return 'pessoal';
  }
}

/** Marca o item com o espaço (o Pessoal fica sem o campo, como os dados antigos). */
function withSpace<T extends Spaced>(item: T, space: SpaceId): T {
  const out = { ...item };
  if (space === 'negocio') out.space = 'negocio';
  else delete out.space;
  return out;
}

@Injectable({ providedIn: 'root' })
export class FinanceStateService {
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  // ---------- Tudo o que está guardado (os dois espaços) ----------
  private readonly allCategories = signal<Category[]>([]);
  private readonly allCards = signal<Card[]>([]);
  private readonly allExpenses = signal<Expense[]>([]);
  private readonly allIncomes = signal<Income[]>([]);
  private readonly allRecurring = signal<RecurringExpense[]>([]);
  private readonly allRules = signal<CategoryRule[]>([]);
  private readonly allGoals = signal<Record<SpaceId, Goals>>({ pessoal: DEFAULT_GOALS, negocio: DEFAULT_BUSINESS_GOALS });
  readonly look = signal<PipoLook>(DEFAULT_LOOK);
  readonly business = signal<BusinessSettings>(DEFAULT_BUSINESS);

  // ---------- Espaço ativo ----------
  private readonly chosenSpace = signal<SpaceId>(readSavedSpace());
  readonly space = computed<SpaceId>(() => (this.business().enabled ? this.chosenSpace() : 'pessoal'));
  readonly isBusiness = computed(() => this.space() === 'negocio');
  readonly words = computed(() => wordsFor(this.space()));
  private readonly inSpace = <T extends Spaced>(list: T[]): T[] => {
    const s = this.space();
    return list.filter((x) => spaceOf(x) === s);
  };

  readonly categories = computed(() => this.inSpace(this.allCategories()));
  readonly cards = computed(() => this.inSpace(this.allCards()));
  readonly expenses = computed(() => this.inSpace(this.allExpenses()));
  readonly incomes = computed(() => this.inSpace(this.allIncomes()));
  readonly recurring = computed(() => this.inSpace(this.allRecurring()));
  readonly rules = computed(() => this.inSpace(this.allRules()));
  readonly goals = computed(() => this.allGoals()[this.space()]);

  /** Visual do Pipo na tela: no Negócio ele usa gravata e maleta se esses espaços estiverem vazios. */
  readonly displayLook = computed<PipoLook>(() => {
    const look = this.look();
    if (!this.isBusiness()) return look;
    return {
      ...look,
      neck: look.neck === 'nenhum' ? 'gravata' : look.neck,
      extra: look.extra === 'nenhum' ? 'maleta' : look.extra,
    };
  });

  /** Vendas do dia (só existem no Negócio). */
  readonly sales = computed(() =>
    this.incomes()
      .filter((i): i is IncomeVenda => i.kind === 'venda')
      .sort((a, b) => (a.date === b.date ? (b.createdAt ?? 0) - (a.createdAt ?? 0) : a.date < b.date ? 1 : -1)),
  );

  /** Retiradas do Negócio (pró-labore), em qualquer espaço ativo. */
  readonly withdrawals = computed(() =>
    this.business().enabled ? this.allExpenses().filter((e) => spaceOf(e) === 'negocio' && isRetirada(e)) : [],
  );

  /** No Pessoal, as retiradas do Negócio entram como renda do mês em que saíram. */
  readonly withdrawalIncomes = computed<IncomeAvulsa[]>(() => {
    const byMonth = new Map<Month, number>();
    for (const e of this.withdrawals()) byMonth.set(monthOf(e.date), (byMonth.get(monthOf(e.date)) ?? 0) + e.amount);
    const name = `Retiradas · ${this.business().name}`;
    return [...byMonth].map(([month, amount]) => ({ id: `retiradas-${month}`, name, kind: 'avulsa', month, amount }));
  });

  /** Quando o último lançamento foi feito (ms), ou null. */
  readonly lastLoggedAt = computed(
    () =>
      Math.max(
        this.expenses().reduce((m, e) => Math.max(m, e.createdAt || 0), 0),
        this.sales().reduce((m, s) => Math.max(m, s.createdAt || 0), 0),
      ) || null,
  );

  readonly pendingExpenses = computed(() => this.expenses().filter((e) => e.pending));

  private loaded = signal<ReadonlySet<CollectionName>>(new Set());
  readonly ready = computed(() => this.loaded().size === COLLECTIONS.length);
  readonly storeKind = signal<'local' | 'cloud' | null>(null);

  readonly activeCategories = computed(() => this.categories().filter((c) => !c.archived));
  readonly activeCards = computed(() => this.cards().filter((c) => !c.archived));

  /** Dados do espaço ativo, prontos para os cálculos do mês. */
  readonly data = computed<FinanceData>(() => {
    const business = this.isBusiness();
    return {
      categories: this.categories(),
      cards: this.cards(),
      // No Negócio, a retirada não é custo: ela aparece separada.
      expenses: business ? this.expenses().filter((e) => !isRetirada(e)) : this.expenses(),
      incomes: business ? this.incomes() : [...this.incomes(), ...this.withdrawalIncomes()],
      goals: this.goals(),
    };
  });
  /** Parcelas usadas nos cálculos (sem as retiradas do Negócio). */
  readonly calcParcels = computed(() => allParcels(this.data()));
  /** Parcelas de todos os lançamentos do espaço (listas e faturas). */
  readonly parcels = computed(() =>
    this.isBusiness() ? allParcels({ ...this.data(), expenses: this.expenses() }) : this.calcParcels(),
  );

  private store: Store | null = null;
  private unsubs: (() => void)[] = [];
  private seeded = false;
  private recurringConfirmed = signal(false);

  constructor() {
    if (this.auth.mode === 'local') {
      this.connect(new LocalStore());
    } else {
      effect(() => {
        const user = this.auth.user();
        untracked(() => {
          if (user) {
            this.auth
              .cloudStore(user.uid)
              .then((s) => {
                if (this.auth.user()?.uid === user.uid) this.connect(s);
              })
              .catch((err) => this.fail(err));
          } else if (user === null) {
            this.disconnect();
          }
        });
      });
    }

    // Gastos fixos: lança o que venceu assim que os dados confirmados chegam.
    effect(() => {
      if (!this.ready() || !this.recurringConfirmed()) return;
      const list = this.allRecurring();
      untracked(() => this.runRecurring(list));
    });
  }

  /** Liga o estado a um Store (público para testes). */
  connect(store: Store) {
    this.disconnect();
    this.store = store;
    this.storeKind.set(store.kind);
    for (const c of COLLECTIONS) {
      this.unsubs.push(
        store.watch(
          c,
          (items, fromServer) => this.onItems(c, items, fromServer),
          (err) => this.readFailed(err),
        ),
      );
    }
  }

  readonly loadError = signal<string | null>(null);

  private readFailed(err: unknown) {
    const code = (err as { code?: string })?.code;
    const msg =
      code === 'permission-denied'
        ? 'Sem permissão para ler seus dados. Confira as regras do Firestore (passo 4 do README).'
        : 'Não foi possível carregar seus dados. Verifique a conexão e abra o app de novo.';
    if (this.loadError() !== msg) {
      this.loadError.set(msg);
      this.toast.show(msg, 'erro', 8000);
    }
  }

  private disconnect() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.store = null;
    this.seeded = false;
    this.recurringConfirmed.set(false);
    this.storeKind.set(null);
    this.loaded.set(new Set());
    this.allCategories.set([]);
    this.allCards.set([]);
    this.allExpenses.set([]);
    this.allIncomes.set([]);
    this.allRecurring.set([]);
    this.allRules.set([]);
    this.allGoals.set({ pessoal: DEFAULT_GOALS, negocio: DEFAULT_BUSINESS_GOALS });
    this.look.set(DEFAULT_LOOK);
    this.business.set(DEFAULT_BUSINESS);
  }

  private markLoaded(c: CollectionName) {
    if (this.loaded().has(c)) return;
    this.loaded.update((s) => new Set([...s, c]));
  }

  private onItems(c: CollectionName, items: { id: string }[], fromServer: boolean) {
    switch (c) {
      case 'categories': {
        const cats = (items as Category[]).slice().sort((a, b) => a.order - b.order);
        this.allCategories.set(cats);
        if (cats.length > 0) this.seeded = true;
        else if (fromServer && !this.seeded) {
          // Só semeia quando o servidor confirma que está vazio (celular novo não duplica).
          this.seeded = true;
          this.write(this.requireStore().putMany(DEFAULT_CATEGORIES.map((item) => ({ c: 'categories', item }))));
        }
        // Celular novo: o cache vem vazio antes do servidor; espera.
        if (cats.length > 0 || fromServer) this.markLoaded(c);
        return;
      }
      case 'cards':
        this.allCards.set((items as Card[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
        break;
      case 'expenses':
        this.allExpenses.set(
          (items as Expense[])
            .slice()
            .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)),
        );
        break;
      case 'incomes':
        this.allIncomes.set((items as Income[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
        break;
      case 'recurring':
        this.allRecurring.set(
          (items as RecurringExpense[]).slice().sort((a, b) => a.day - b.day || a.description.localeCompare(b.description, 'pt-BR')),
        );
        if (fromServer) this.recurringConfirmed.set(true);
        break;
      case 'rules':
        this.allRules.set((items as CategoryRule[]).slice().sort((a, b) => a.key.localeCompare(b.key, 'pt-BR')));
        break;
      case 'settings': {
        const find = <T>(id: string) => (items as unknown as (T & { id: string })[]).find((i) => i.id === id);
        const g = find<Goals>('goals');
        const gn = find<Goals>('goals-negocio');
        this.allGoals.set({
          pessoal: g ? { ...DEFAULT_GOALS, ...g } : DEFAULT_GOALS,
          negocio: gn ? { ...DEFAULT_BUSINESS_GOALS, ...gn } : DEFAULT_BUSINESS_GOALS,
        });
        const look = find<PipoLook>('mascot');
        this.look.set(look ? { ...DEFAULT_LOOK, head: look.head, eyes: look.eyes, neck: look.neck, extra: look.extra } : DEFAULT_LOOK);
        const b = find<BusinessSettings>('business');
        this.business.set(b ? { ...DEFAULT_BUSINESS, ...b, id: 'business' } : DEFAULT_BUSINESS);
        break;
      }
    }
    this.markLoaded(c);
  }

  private requireStore(): Store {
    if (!this.store) throw new Error('Os dados ainda estão carregando.');
    return this.store;
  }

  /** Nunca espera o Store: offline a promessa só resolve quando a internet volta. */
  private write(p: Promise<void>) {
    p.catch((err) => this.fail(err));
  }

  private fail(err: unknown) {
    console.error(err);
    this.toast.show('Não foi possível salvar. Verifique sua conexão e tente de novo.', 'erro', 5000);
  }

  // ---------- Espaços ----------
  setSpace(space: SpaceId) {
    this.chosenSpace.set(space);
    try {
      localStorage.setItem(SPACE_KEY, space);
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
  }

  /** Liga o Negócio (e cria as categorias dele na primeira vez). */
  enableBusiness(name: string) {
    const settings: BusinessSettings = { id: 'business', enabled: true, name: name.trim() || DEFAULT_BUSINESS.name };
    const entries: StoreEntry[] = [{ c: 'settings', item: settings }];
    if (!this.allCategories().some((c) => spaceOf(c) === 'negocio')) {
      entries.push(...DEFAULT_BUSINESS_CATEGORIES.map((item) => ({ c: 'categories' as const, item })));
    }
    this.write(this.requireStore().putMany(entries));
  }

  renameBusiness(name: string) {
    this.write(this.requireStore().put('settings', { ...this.business(), name: name.trim() || DEFAULT_BUSINESS.name }));
  }

  /** Desliga o Negócio: os dados dele continuam guardados e voltam se ligar de novo. */
  disableBusiness() {
    this.write(this.requireStore().put('settings', { ...this.business(), enabled: false }));
    this.setSpace('pessoal');
  }

  private spaceFor(existing: Spaced | undefined): SpaceId {
    return existing ? spaceOf(existing) : this.space();
  }

  // ---------- Gastos ----------
  private buildExpense(input: ExpenseInput, existing?: Expense): Expense {
    const id = input.id ?? newId();
    const usesCard = input.method === 'debito' || input.method === 'credito';
    const pending = input.categoryId === PENDING_CATEGORY_ID;
    const e: Expense = {
      id,
      description: input.description.trim(),
      amount: Math.round(input.amount),
      date: input.date,
      categoryId: input.categoryId,
      method: input.method,
      cardId: usesCard ? (input.cardId ?? null) : null,
      installments: input.method === 'credito' ? clamp(Math.round(input.installments || 1), 1, 24) : 1,
      createdAt: existing?.createdAt ?? input.createdAt ?? Date.now(),
    };
    if (pending) e.pending = true;
    const importId = input.importId ?? existing?.importId;
    if (importId) e.importId = importId;
    const bankText = input.bankText ?? existing?.bankText;
    if (bankText) e.bankText = bankText;
    const importKey = input.importKey ?? existing?.importKey;
    if (importKey) e.importKey = importKey;
    const recurringId = input.recurringId ?? existing?.recurringId;
    if (recurringId) e.recurringId = recurringId;
    return withSpace(e, input.space ?? this.spaceFor(existing));
  }

  saveExpense(input: ExpenseInput): string {
    const existing = input.id ? this.allExpenses().find((e) => e.id === input.id) : undefined;
    const e = this.buildExpense(input, existing);
    this.write(this.requireStore().put('expenses', e));
    return e.id;
  }

  deleteExpense(id: string) {
    this.write(this.requireStore().remove('expenses', id));
  }

  // ---------- Cartões ----------
  saveCard(input: CardInput): string {
    const id = input.id ?? newId();
    const existing = this.allCards().find((c) => c.id === id);
    const card: Card = withSpace(
      {
        ...input,
        id,
        name: input.name.trim(),
        creditLimit: input.hasCredit ? Math.max(0, Math.round(input.creditLimit)) : 0,
        closingDay: clamp(Math.round(input.closingDay) || 1, 1, 31),
        dueDay: clamp(Math.round(input.dueDay) || 1, 1, 31),
        archived: input.archived ?? false,
      },
      this.spaceFor(existing),
    );
    this.write(this.requireStore().put('cards', card));
    return id;
  }

  /** Arquiva se houver gastos ligados ao cartão; senão apaga. */
  removeCard(id: string): 'arquivado' | 'apagado' {
    const card = this.allCards().find((c) => c.id === id);
    if (!card) return 'apagado';
    if (this.allExpenses().some((e) => e.cardId === id) || this.allRecurring().some((r) => r.cardId === id)) {
      this.write(this.requireStore().put('cards', { ...card, archived: true }));
      return 'arquivado';
    }
    this.write(this.requireStore().remove('cards', id));
    return 'apagado';
  }

  restoreCard(id: string) {
    const card = this.allCards().find((c) => c.id === id);
    if (card) this.write(this.requireStore().put('cards', { ...card, archived: false }));
  }

  // ---------- Categorias ----------
  saveCategory(input: CategoryInput): string {
    const id = input.id ?? newId();
    const existing = this.allCategories().find((c) => c.id === id);
    const order = input.order ?? existing?.order ?? Math.max(-1, ...this.categories().map((c) => c.order)) + 1;
    const cat: Category = withSpace(
      { ...input, id, order, name: input.name.trim(), archived: input.archived ?? false },
      this.spaceFor(existing),
    );
    this.write(this.requireStore().put('categories', cat));
    return id;
  }

  removeCategory(id: string): 'arquivado' | 'apagado' {
    const cat = this.allCategories().find((c) => c.id === id);
    if (!cat) return 'apagado';
    const used =
      this.allExpenses().some((e) => e.categoryId === id) ||
      this.allRecurring().some((r) => r.categoryId === id) ||
      this.allRules().some((r) => r.categoryId === id);
    if (used) {
      this.write(this.requireStore().put('categories', { ...cat, archived: true }));
      return 'arquivado';
    }
    this.write(this.requireStore().remove('categories', id));
    return 'apagado';
  }

  restoreCategory(id: string) {
    const cat = this.allCategories().find((c) => c.id === id);
    if (cat) this.write(this.requireStore().put('categories', { ...cat, archived: false }));
  }

  moveCategory(id: string, dir: -1 | 1) {
    const list = this.activeCategories();
    const i = list.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const a: Category = { ...list[i], order: list[j].order };
    const b: Category = { ...list[j], order: list[i].order };
    this.write(
      this.requireStore().putMany([
        { c: 'categories', item: a },
        { c: 'categories', item: b },
      ]),
    );
  }

  // ---------- Rendas e vendas ----------
  saveIncome(input: IncomeInput): string {
    const id = input.id ?? newId();
    const existing = this.allIncomes().find((i) => i.id === id);
    const base = { ...input, id, name: input.name.trim() } as Income;
    if (base.kind === 'venda') {
      base.amount = Math.round(base.amount);
      base.createdAt = (existing as IncomeVenda | undefined)?.createdAt ?? base.createdAt ?? Date.now();
    }
    const income = withSpace(base, input.space ?? this.spaceFor(existing));
    this.write(this.requireStore().put('incomes', income));
    return id;
  }

  deleteIncome(id: string) {
    this.write(this.requireStore().remove('incomes', id));
  }

  /** Novo valor de uma renda fixa a partir de `from` (meses anteriores mantêm o valor antigo). */
  setIncomeAmountFrom(id: string, from: Month, amount: number, name?: string) {
    const inc = this.allIncomes().find((i) => i.id === id);
    if (!inc || inc.kind !== 'fixa') return;
    const history = [...inc.history.filter((h) => h.from !== from), { from, amount: Math.round(amount) }].sort((a, b) =>
      a.from < b.from ? -1 : 1,
    );
    const startMonth = from < inc.startMonth ? from : inc.startMonth;
    const next: IncomeFixa = { ...inc, history, startMonth, name: name?.trim() || inc.name };
    this.write(this.requireStore().put('incomes', next));
  }

  endIncome(id: string, month: Month | null) {
    const inc = this.allIncomes().find((i) => i.id === id);
    if (!inc || inc.kind !== 'fixa') return;
    this.write(this.requireStore().put('incomes', { ...inc, endMonth: month }));
  }

  // ---------- Gastos fixos ----------
  saveRecurring(input: RecurringInput): string {
    const id = input.id ?? newId();
    const existing = this.allRecurring().find((r) => r.id === id);
    const usesCard = input.method === 'debito' || input.method === 'credito';
    const r = withSpace<RecurringExpense>(
      {
        id,
        description: input.description.trim(),
        amount: Math.round(input.amount),
        categoryId: input.categoryId,
        method: input.method,
        cardId: usesCard ? (input.cardId ?? null) : null,
        day: clamp(Math.round(input.day) || 1, 1, 31),
        startMonth: input.startMonth,
        endMonth: input.endMonth ?? null,
        lastMonth: input.lastMonth !== undefined ? input.lastMonth : (existing?.lastMonth ?? null),
        createdAt: existing?.createdAt ?? Date.now(),
      },
      input.space ?? this.spaceFor(existing),
    );
    // O efeito do construtor lança o que já venceu assim que a lista muda.
    this.write(this.requireStore().put('recurring', r));
    return id;
  }

  /**
   * Cria um gasto agora e o transforma em fixo a partir deste mês.
   * O lançamento de hoje vira a ocorrência do mês (não duplica depois).
   */
  saveExpenseAsRecurring(input: ExpenseInput): string {
    const recId = newId();
    const month = monthOf(input.date);
    const day = parseInt(input.date.slice(8, 10), 10);
    const expense = this.buildExpense({ ...input, id: recurringExpenseId(recId, month), installments: 1, recurringId: recId });
    const r = withSpace<RecurringExpense>(
      {
        id: recId,
        description: expense.description,
        amount: expense.amount,
        categoryId: expense.categoryId,
        method: expense.method,
        cardId: expense.cardId ?? null,
        day,
        startMonth: month,
        endMonth: null,
        lastMonth: month,
        createdAt: Date.now(),
      },
      this.space(),
    );
    this.write(
      this.requireStore().putMany([
        { c: 'recurring', item: r },
        { c: 'expenses', item: expense },
      ]),
    );
    return expense.id;
  }

  endRecurring(id: string, month: Month | null) {
    const r = this.allRecurring().find((x) => x.id === id);
    if (r) this.write(this.requireStore().put('recurring', { ...r, endMonth: month }));
  }

  /** Apaga o fixo; os lançamentos que ele já fez continuam. */
  deleteRecurring(id: string) {
    this.write(this.requireStore().remove('recurring', id));
  }

  private runRecurring(list: RecurringExpense[]) {
    if (!this.store) return;
    const today = todayISO();
    const now = Date.now();
    const known = new Set(this.allExpenses().map((e) => e.id));
    const entries: StoreEntry[] = [];
    for (const r of list) {
      const due = dueOccurrences(r, today);
      if (!due.length) continue;
      for (const { month, date } of due) {
        const e = occurrenceExpense(r, month, date, now);
        if (!known.has(e.id)) entries.push({ c: 'expenses', item: e });
      }
      const updated: RecurringExpense = { ...r, lastMonth: due[due.length - 1].month };
      entries.push({ c: 'recurring', item: updated });
    }
    if (entries.length) this.write(this.store.putMany(entries));
  }

  // ---------- Nomes do extrato ----------
  /** Lembra que esse texto do extrato é dessa categoria; aplica nos pendentes iguais. Devolve quantos mudou. */
  saveRule(key: string, categoryId: string, name?: string | null, existingId?: string): number {
    const space = this.space();
    const clean = key.trim();
    if (!clean) return 0;
    const id = existingId ?? hashId(`${space}|${clean}`, 'r');
    const existing = this.allRules().find((r) => r.id === id);
    const rule = withSpace<CategoryRule>(
      { id, key: clean, categoryId, name: name?.trim() || null, createdAt: existing?.createdAt ?? Date.now() },
      space,
    );
    const updates = this.pendingExpenses()
      .filter((e) => e.importKey && ruleMatches(clean, e.importKey))
      .map((e) => this.resolvedExpense(e, categoryId, rule.name));
    this.write(
      this.requireStore().putMany([
        { c: 'rules', item: rule },
        ...updates.map((item) => ({ c: 'expenses' as const, item })),
      ]),
    );
    return updates.length;
  }

  deleteRule(id: string) {
    this.write(this.requireStore().remove('rules', id));
  }

  private resolvedExpense(e: Expense, categoryId: string, name?: string | null): Expense {
    const next: Expense = { ...e, categoryId, description: name?.trim() || e.description };
    delete next.pending;
    return next;
  }

  /** Dá categoria a um gasto pendente (sem lembrar o nome). */
  resolvePending(id: string, categoryId: string, name?: string | null) {
    const e = this.allExpenses().find((x) => x.id === id);
    if (e) this.write(this.requireStore().put('expenses', this.resolvedExpense(e, categoryId, name)));
  }

  // ---------- Importação ----------
  /** Grava de uma vez o que veio do extrato. */
  importEntries(expenses: Expense[], incomes: Income[], linked: Expense[] = []) {
    const space = this.space();
    const entries: StoreEntry[] = [
      ...expenses.map((item) => ({ c: 'expenses' as const, item: withSpace(item, space) })),
      ...incomes.map((item) => ({ c: 'incomes' as const, item: withSpace(item, space) })),
      ...linked.map((item) => ({ c: 'expenses' as const, item })),
    ];
    if (entries.length) this.write(this.requireStore().putMany(entries));
  }

  // ---------- Metas ----------
  saveGoals(goals: Goals) {
    const id = this.isBusiness() ? 'goals-negocio' : 'goals';
    this.write(this.requireStore().put('settings', { ...goals, id }));
  }

  // ---------- Pipo ----------
  saveLook(look: PipoLook) {
    const clean: PipoLook = { head: look.head, eyes: look.eyes, neck: look.neck, extra: look.extra };
    this.write(this.requireStore().put('settings', { id: 'mascot', ...clean }));
  }

  // ---------- Backup ----------
  exportBackup(): BackupFile {
    const goals = this.allGoals();
    return {
      app: 'controle-financeiro',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        categories: this.allCategories(),
        cards: this.allCards(),
        expenses: this.allExpenses(),
        incomes: this.allIncomes(),
        goals: goals.pessoal,
        mascot: this.look(),
        recurring: this.allRecurring(),
        rules: this.allRules(),
        businessGoals: goals.negocio,
        business: this.business(),
      },
    };
  }

  /** Adiciona/atualiza tudo do backup (itens com o mesmo id são substituídos). */
  importBackup(file: BackupFile): number {
    const d = file.data;
    const entries: StoreEntry[] = [
      ...d.categories.map((item) => ({ c: 'categories' as const, item })),
      ...d.cards.map((item) => ({ c: 'cards' as const, item })),
      ...d.expenses.map((item) => ({ c: 'expenses' as const, item })),
      ...d.incomes.map((item) => ({ c: 'incomes' as const, item })),
      ...(d.recurring ?? []).map((item) => ({ c: 'recurring' as const, item })),
      ...(d.rules ?? []).map((item) => ({ c: 'rules' as const, item })),
      { c: 'settings', item: { ...d.goals, id: 'goals' } },
      ...(d.businessGoals ? [{ c: 'settings' as const, item: { ...d.businessGoals, id: 'goals-negocio' } }] : []),
      ...(d.business ? [{ c: 'settings' as const, item: { ...d.business, id: 'business' } }] : []),
      ...(d.mascot ? [{ c: 'settings' as const, item: { ...d.mascot, id: 'mascot' } }] : []),
    ];
    this.write(this.requireStore().putMany(entries));
    return entries.length;
  }
}
