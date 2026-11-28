import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { allParcels } from '../finance/summary';
import { DEFAULT_LOOK, type Card, type Category, type Expense, type FinanceData, type Goals, type Income, type IncomeAvulsa, type IncomeFixa, type Month, type PipoLook } from '../models';
import { ToastService } from '../toast.service';
import { AuthService } from './auth.service';
import type { BackupFile } from './backup';
import { DEFAULT_CATEGORIES, DEFAULT_GOALS } from './defaults';
import { LocalStore } from './local-store';
import { COLLECTIONS, newId, type CollectionName, type Store, type StoreEntry } from './store';

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'cardId'> & {
  id?: string;
  cardId?: string | null;
  createdAt?: number;
};
export type CardInput = Omit<Card, 'id'> & { id?: string };
export type CategoryInput = Omit<Category, 'id' | 'order'> & { id?: string; order?: number };
export type IncomeInput = (Omit<IncomeFixa, 'id'> | Omit<IncomeAvulsa, 'id'>) & { id?: string };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

@Injectable({ providedIn: 'root' })
export class FinanceStateService {
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly categories = signal<Category[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly expenses = signal<Expense[]>([]);
  readonly incomes = signal<Income[]>([]);
  readonly goals = signal<Goals>(DEFAULT_GOALS);
  readonly look = signal<PipoLook>(DEFAULT_LOOK);
  /** Quando o último gasto foi lançado (ms), ou null. */
  readonly lastLoggedAt = computed(() => this.expenses().reduce((m, e) => Math.max(m, e.createdAt || 0), 0) || null);

  private loaded = signal<ReadonlySet<CollectionName>>(new Set());
  readonly ready = computed(() => this.loaded().size === COLLECTIONS.length);
  readonly storeKind = signal<'local' | 'cloud' | null>(null);

  readonly activeCategories = computed(() => this.categories().filter((c) => !c.archived));
  readonly activeCards = computed(() => this.cards().filter((c) => !c.archived));
  readonly data = computed<FinanceData>(() => ({
    categories: this.categories(),
    cards: this.cards(),
    expenses: this.expenses(),
    incomes: this.incomes(),
    goals: this.goals(),
  }));
  readonly parcels = computed(() => allParcels(this.data()));

  private store: Store | null = null;
  private unsubs: (() => void)[] = [];
  private seeded = false;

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
    this.storeKind.set(null);
    this.loaded.set(new Set());
    this.categories.set([]);
    this.cards.set([]);
    this.expenses.set([]);
    this.incomes.set([]);
    this.goals.set(DEFAULT_GOALS);
    this.look.set(DEFAULT_LOOK);
  }

  private markLoaded(c: CollectionName) {
    if (this.loaded().has(c)) return;
    this.loaded.update((s) => new Set([...s, c]));
  }

  private onItems(c: CollectionName, items: { id: string }[], fromServer: boolean) {
    switch (c) {
      case 'categories': {
        const cats = (items as Category[]).slice().sort((a, b) => a.order - b.order);
        this.categories.set(cats);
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
        this.cards.set((items as Card[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
        break;
      case 'expenses':
        this.expenses.set(
          (items as Expense[])
            .slice()
            .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)),
        );
        break;
      case 'incomes':
        this.incomes.set((items as Income[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
        break;
      case 'settings': {
        const g = (items as Goals[]).find((i) => i.id === 'goals');
        this.goals.set(g ? { ...DEFAULT_GOALS, ...g } : DEFAULT_GOALS);
        const look = (items as unknown as (PipoLook & { id: string })[]).find((i) => i.id === 'mascot');
        this.look.set(look ? { ...DEFAULT_LOOK, head: look.head, eyes: look.eyes, neck: look.neck, extra: look.extra } : DEFAULT_LOOK);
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

  // ---------- Gastos ----------
  saveExpense(input: ExpenseInput): string {
    const id = input.id ?? newId();
    const existing = this.expenses().find((e) => e.id === id);
    const usesCard = input.method === 'debito' || input.method === 'credito';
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
    this.write(this.requireStore().put('expenses', e));
    return id;
  }

  deleteExpense(id: string) {
    this.write(this.requireStore().remove('expenses', id));
  }

  // ---------- Cartões ----------
  saveCard(input: CardInput): string {
    const id = input.id ?? newId();
    const card: Card = {
      ...input,
      id,
      name: input.name.trim(),
      creditLimit: input.hasCredit ? Math.max(0, Math.round(input.creditLimit)) : 0,
      closingDay: clamp(Math.round(input.closingDay) || 1, 1, 31),
      dueDay: clamp(Math.round(input.dueDay) || 1, 1, 31),
      archived: input.archived ?? false,
    };
    this.write(this.requireStore().put('cards', card));
    return id;
  }

  /** Arquiva se houver gastos ligados ao cartão; senão apaga. */
  removeCard(id: string): 'arquivado' | 'apagado' {
    const card = this.cards().find((c) => c.id === id);
    if (!card) return 'apagado';
    if (this.expenses().some((e) => e.cardId === id)) {
      this.write(this.requireStore().put('cards', { ...card, archived: true }));
      return 'arquivado';
    }
    this.write(this.requireStore().remove('cards', id));
    return 'apagado';
  }

  restoreCard(id: string) {
    const card = this.cards().find((c) => c.id === id);
    if (card) this.write(this.requireStore().put('cards', { ...card, archived: false }));
  }

  // ---------- Categorias ----------
  saveCategory(input: CategoryInput): string {
    const id = input.id ?? newId();
    const existing = this.categories().find((c) => c.id === id);
    const order = input.order ?? existing?.order ?? Math.max(-1, ...this.categories().map((c) => c.order)) + 1;
    const cat: Category = { ...input, id, order, name: input.name.trim(), archived: input.archived ?? false };
    this.write(this.requireStore().put('categories', cat));
    return id;
  }

  removeCategory(id: string): 'arquivado' | 'apagado' {
    const cat = this.categories().find((c) => c.id === id);
    if (!cat) return 'apagado';
    if (this.expenses().some((e) => e.categoryId === id)) {
      this.write(this.requireStore().put('categories', { ...cat, archived: true }));
      return 'arquivado';
    }
    this.write(this.requireStore().remove('categories', id));
    return 'apagado';
  }

  restoreCategory(id: string) {
    const cat = this.categories().find((c) => c.id === id);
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

  // ---------- Rendas ----------
  saveIncome(input: IncomeInput): string {
    const id = input.id ?? newId();
    const income = { ...input, id, name: input.name.trim() } as Income;
    this.write(this.requireStore().put('incomes', income));
    return id;
  }

  deleteIncome(id: string) {
    this.write(this.requireStore().remove('incomes', id));
  }

  /** Novo valor de uma renda fixa a partir de `from` (meses anteriores mantêm o valor antigo). */
  setIncomeAmountFrom(id: string, from: Month, amount: number, name?: string) {
    const inc = this.incomes().find((i) => i.id === id);
    if (!inc || inc.kind !== 'fixa') return;
    const history = [...inc.history.filter((h) => h.from !== from), { from, amount: Math.round(amount) }].sort((a, b) =>
      a.from < b.from ? -1 : 1,
    );
    const startMonth = from < inc.startMonth ? from : inc.startMonth;
    const next: IncomeFixa = { ...inc, history, startMonth, name: name?.trim() || inc.name };
    this.write(this.requireStore().put('incomes', next));
  }

  endIncome(id: string, month: Month | null) {
    const inc = this.incomes().find((i) => i.id === id);
    if (!inc || inc.kind !== 'fixa') return;
    this.write(this.requireStore().put('incomes', { ...inc, endMonth: month }));
  }

  // ---------- Metas ----------
  saveGoals(goals: Goals) {
    this.write(this.requireStore().put('settings', { ...goals, id: 'goals' }));
  }

  // ---------- Pipo ----------
  saveLook(look: PipoLook) {
    const clean: PipoLook = { head: look.head, eyes: look.eyes, neck: look.neck, extra: look.extra };
    this.write(this.requireStore().put('settings', { id: 'mascot', ...clean }));
  }

  // ---------- Backup ----------
  exportBackup(): BackupFile {
    return {
      app: 'controle-financeiro',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        categories: this.categories(),
        cards: this.cards(),
        expenses: this.expenses(),
        incomes: this.incomes(),
        goals: this.goals(),
        mascot: this.look(),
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
      { c: 'settings', item: { ...d.goals, id: 'goals' } },
      ...(d.mascot ? [{ c: 'settings' as const, item: { ...d.mascot, id: 'mascot' } }] : []),
    ];
    this.write(this.requireStore().putMany(entries));
    return entries.length;
  }
}
