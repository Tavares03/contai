import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { monthOf, todayISO } from '../dates';
import { ALL_BRANDS, allocatedTo, GENERAL, inBrand, type BrandFilter } from '../finance/brands';
import { businessMonth } from '../finance/business';
import { dueOccurrences, occurrenceExpense, recurringExpenseId } from '../finance/recurring';
import { allParcels, monthSummary } from '../finance/summary';
import { ruleMatches } from '../import/categorize';
import {
  DEFAULT_BUSINESS,
  DEFAULT_LOOK,
  FIRST_BUSINESS_ID,
  goalsIdFor,
  normalizeLook,
  isRetirada,
  PENDING_CATEGORY_ID,
  PESSOAL,
  spaceOf,
  type Brand,
  type Branded,
  type Business,
  type BusinessSettings,
  type BusinessTemplate,
  type Card,
  type Category,
  type CategoryRule,
  type Cents,
  type Expense,
  type FinanceData,
  type Goals,
  type Income,
  type IncomeAvulsa,
  type IncomeFixa,
  type IncomeVenda,
  type Month,
  type MascotLook,
  type RecurringExpense,
  type SpaceId,
  type Spaced,
} from '../models';
import { ToastService } from '../toast.service';
import { wordsFor } from '../words';
import { AuthService } from './auth.service';
import type { BackupFile } from './backup';
import {
  BRAND_COLORS,
  businessCategories,
  defaultGoalsFor,
  DEFAULT_CATEGORIES,
  DEFAULT_GOALS,
} from './defaults';
import { LocalStore } from './local-store';
import {
  COLLECTIONS,
  hashId,
  newId,
  type CollectionName,
  type Store,
  type StoreEntry,
} from './store';

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'cardId'> & {
  id?: string;
  cardId?: string | null;
  createdAt?: number;
};
export type CardInput = Omit<Card, 'id'> & { id?: string };
export type CategoryInput = Omit<Category, 'id' | 'order'> & { id?: string; order?: number };
export type IncomeInput = (
  Omit<IncomeFixa, 'id'> | Omit<IncomeAvulsa, 'id'> | Omit<IncomeVenda, 'id'>
) & { id?: string };
export type RecurringInput = Omit<RecurringExpense, 'id' | 'createdAt' | 'lastMonth'> & {
  id?: string;
  lastMonth?: Month | null;
};
export interface BusinessInput {
  name: string;
  icon: string;
  color: string;
  template: BusinessTemplate;
  /** Nomes das marcas para já criar (opcional). */
  brands?: string[];
}

/** Resultado do mês de um espaço, para o seletor e a visão geral. */
export interface SpaceResult {
  space: SpaceId;
  revenue: Cents;
  cashOut: Cents;
  /** Sobra (Pessoal) ou lucro (negócio). */
  result: Cents;
  margin: number | null;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const SPACE_KEY = 'contai.space';
const BRAND_KEY = 'contai.brand';

function readSavedSpace(): SpaceId {
  try {
    return localStorage.getItem(SPACE_KEY) || PESSOAL;
  } catch {
    return PESSOAL;
  }
}

function readSavedBrands(): Record<string, BrandFilter> {
  try {
    const raw = localStorage.getItem(BRAND_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

/** Marca o item com o espaço (o Pessoal fica sem o campo, como os dados antigos). */
function withSpace<T extends Spaced>(item: T, space: SpaceId): T {
  const out = { ...item };
  if (space !== PESSOAL) out.space = space;
  else delete out.space;
  return out;
}

/** Marca só existe em negócio; sem marca o campo some (= Geral). */
function withBrand<T extends Branded & Spaced>(item: T, brandId: string | null | undefined): T {
  const out = { ...item };
  if (brandId && spaceOf(out) !== PESSOAL) out.brandId = brandId;
  else delete out.brandId;
  return out;
}

/** Roupa de trabalho do Pipo nos espaços de negócio. */
const WORK_LOOK: MascotLook['items'] = {
  outer: { id: 'blazer', color: 'navy' },
  eyes: { id: 'sol-retangular' },
  hand: { id: 'maleta' },
};

@Injectable({ providedIn: 'root' })
export class FinanceStateService {
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  // ---------- Tudo o que está guardado (todos os espaços) ----------
  private readonly allCategories = signal<Category[]>([]);
  private readonly allCards = signal<Card[]>([]);
  private readonly allExpenses = signal<Expense[]>([]);
  private readonly allIncomes = signal<Income[]>([]);
  private readonly allRecurring = signal<RecurringExpense[]>([]);
  private readonly allRules = signal<CategoryRule[]>([]);
  private readonly allGoals = signal<ReadonlyMap<string, Goals>>(new Map());
  private readonly storedBusinesses = signal<Business[]>([]);
  /** Formato antigo, de quando havia um negócio só. */
  private readonly legacyBusiness = signal<BusinessSettings>(DEFAULT_BUSINESS);
  readonly look = signal<MascotLook>(DEFAULT_LOOK);

  // ---------- Negócios ----------
  /** Todos os negócios, inclusive arquivados (o antigo entra aqui até ser migrado). */
  readonly allBusinesses = computed<Business[]>(() => {
    const list = this.storedBusinesses();
    const legacy = this.legacyBusiness();
    const withLegacy =
      legacy.enabled && !list.some((b) => b.id === FIRST_BUSINESS_ID)
        ? [...list, this.legacyAsBusiness(legacy)]
        : list;
    return withLegacy.slice().sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  });
  readonly businesses = computed(() => this.allBusinesses().filter((b) => !b.archived));
  readonly hasBusiness = computed(() => this.businesses().length > 0);

  // ---------- Espaço ativo ----------
  private readonly chosenSpace = signal<SpaceId>(readSavedSpace());
  readonly space = computed<SpaceId>(() => {
    const s = this.chosenSpace();
    return s !== PESSOAL && this.businesses().some((b) => b.id === s) ? s : PESSOAL;
  });
  readonly isBusiness = computed(() => this.space() !== PESSOAL);
  readonly currentBusiness = computed(
    () => this.businesses().find((b) => b.id === this.space()) ?? null,
  );
  readonly words = computed(() => wordsFor(this.space()));

  // ---------- Marcas ----------
  readonly brands = computed<Brand[]>(() =>
    (this.currentBusiness()?.brands ?? []).filter((b) => !b.archived),
  );
  private readonly savedBrands = signal<Record<string, BrandFilter>>(readSavedBrands());
  /** Filtro de marca do negócio ativo: 'todas', 'geral' ou o id de uma marca. */
  readonly brandFilter = computed<BrandFilter>(() => {
    const biz = this.currentBusiness();
    if (!biz || !this.brands().length) return ALL_BRANDS;
    const v = this.savedBrands()[biz.id] ?? ALL_BRANDS;
    return v === ALL_BRANDS || v === GENERAL || this.brands().some((b) => b.id === v)
      ? v
      : ALL_BRANDS;
  });
  readonly activeBrand = computed(
    () => this.brands().find((b) => b.id === this.brandFilter()) ?? null,
  );

  private readonly inSpace = <T extends Spaced>(list: T[]): T[] => {
    const s = this.space();
    return list.filter((x) => spaceOf(x) === s);
  };

  readonly categories = computed(() => this.inSpace(this.allCategories()));
  readonly cards = computed(() => this.inSpace(this.allCards()));
  /** Todos os lançamentos do espaço (sem o filtro de marca). */
  readonly spaceExpenses = computed(() => this.inSpace(this.allExpenses()));
  readonly spaceIncomes = computed(() => this.inSpace(this.allIncomes()));
  /** Lançamentos do espaço, com o filtro de marca aplicado. */
  readonly expenses = computed(() => {
    const f = this.brandFilter();
    return f === ALL_BRANDS
      ? this.spaceExpenses()
      : this.spaceExpenses().filter((e) => inBrand(e, f));
  });
  readonly incomes = computed(() => {
    const f = this.brandFilter();
    return f === ALL_BRANDS
      ? this.spaceIncomes()
      : this.spaceIncomes().filter((i) => inBrand(i, f));
  });
  readonly recurring = computed(() => this.inSpace(this.allRecurring()));
  readonly rules = computed(() => this.inSpace(this.allRules()));
  readonly goals = computed(
    () => this.allGoals().get(goalsIdFor(this.space())) ?? defaultGoalsFor(this.space()),
  );

  /**
   * Visual do mascote na tela. No Pessoal é o que a pessoa montou; em qualquer negócio o Pipo
   * usa sempre a roupa de trabalho (blazer com gravata, óculos escuros e maleta). A cor da moeda
   * continua a da pessoa.
   */
  readonly displayLook = computed<MascotLook>(() => {
    const look = this.look();
    return this.isBusiness() ? { ...look, items: { ...WORK_LOOK } } : look;
  });

  /** Vendas do dia (com o filtro de marca). */
  readonly sales = computed(() =>
    this.incomes()
      .filter((i): i is IncomeVenda => i.kind === 'venda')
      .sort((a, b) =>
        a.date === b.date ? (b.createdAt ?? 0) - (a.createdAt ?? 0) : a.date < b.date ? 1 : -1,
      ),
  );

  /** Retiradas (pró-labore) de todos os negócios ativos. */
  private readonly allWithdrawals = computed(() => {
    const active = new Set(this.businesses().map((b) => b.id));
    return this.allExpenses().filter((e) => active.has(spaceOf(e)) && isRetirada(e));
  });

  /** Retiradas do negócio ativo (só na visão "todas as marcas"). */
  readonly withdrawals = computed(() =>
    this.isBusiness() && this.brandFilter() === ALL_BRANDS
      ? this.allWithdrawals().filter((e) => spaceOf(e) === this.space())
      : [],
  );

  /** No Pessoal, as retiradas de cada negócio entram como renda do mês em que saíram. */
  readonly withdrawalIncomes = computed<IncomeAvulsa[]>(() => {
    const names = new Map(this.businesses().map((b) => [b.id, b.name]));
    const byKey = new Map<string, { biz: string; month: Month; amount: Cents }>();
    for (const e of this.allWithdrawals()) {
      const biz = spaceOf(e);
      const month = monthOf(e.date);
      const key = `${biz}|${month}`;
      const cur = byKey.get(key) ?? { biz, month, amount: 0 };
      cur.amount += e.amount;
      byKey.set(key, cur);
    }
    return [...byKey.values()].map(({ biz, month, amount }) => ({
      id: `retiradas-${biz}-${month}`,
      name: `Retiradas · ${names.get(biz) ?? 'Negócio'}`,
      kind: 'avulsa',
      month,
      amount,
    }));
  });

  /** Quando o último lançamento foi feito (ms), ou null. */
  readonly lastLoggedAt = computed(
    () =>
      Math.max(
        this.spaceExpenses().reduce((m, e) => Math.max(m, e.createdAt || 0), 0),
        this.spaceIncomes().reduce(
          (m, s) => Math.max(m, s.kind === 'venda' ? s.createdAt || 0 : 0),
          0,
        ),
      ) || null,
  );

  /** Pendentes do espaço inteiro (não dependem do filtro de marca). */
  readonly pendingExpenses = computed(() => this.spaceExpenses().filter((e) => e.pending));

  private loaded = signal<ReadonlySet<CollectionName>>(new Set());
  readonly ready = computed(() => this.loaded().size === COLLECTIONS.length);
  readonly storeKind = signal<'local' | 'cloud' | null>(null);

  readonly activeCategories = computed(() => this.categories().filter((c) => !c.archived));
  readonly activeCards = computed(() => this.cards().filter((c) => !c.archived));

  /** Dados de um espaço para as contas do mês (negócio: sem retiradas; Pessoal: com elas como renda). */
  private dataOf(space: SpaceId, expenses: Expense[], incomes: Income[]): FinanceData {
    const business = space !== PESSOAL;
    return {
      categories: this.allCategories().filter((c) => spaceOf(c) === space),
      cards: this.allCards().filter((c) => spaceOf(c) === space),
      expenses: business ? expenses.filter((e) => !isRetirada(e)) : expenses,
      incomes: business ? incomes : [...incomes, ...this.withdrawalIncomes()],
      goals: this.allGoals().get(goalsIdFor(space)) ?? defaultGoalsFor(space),
    };
  }

  /** Dados do espaço ativo (com o filtro de marca), prontos para as contas do mês. */
  readonly data = computed<FinanceData>(() =>
    this.dataOf(this.space(), this.expenses(), this.incomes()),
  );
  /** Dados do negócio ativo inteiro (todas as marcas), para dividir os custos gerais. */
  readonly businessData = computed<FinanceData>(() =>
    this.dataOf(this.space(), this.spaceExpenses(), this.spaceIncomes()),
  );
  /** Parcelas usadas nos cálculos (sem as retiradas). */
  readonly calcParcels = computed(() => allParcels(this.data()));
  /** Parcelas dos lançamentos do espaço com o filtro de marca (listas). */
  readonly parcels = computed(() =>
    this.isBusiness()
      ? allParcels({ ...this.data(), expenses: this.expenses() })
      : this.calcParcels(),
  );
  /** Parcelas de tudo do espaço, para as faturas e o limite dos cartões (a fatura não é por marca). */
  readonly cardParcels = computed(() =>
    this.brandFilter() === ALL_BRANDS
      ? this.parcels()
      : allParcels({ ...this.businessData(), expenses: this.spaceExpenses() }),
  );

  /** Parte dos custos gerais que cabe à marca filtrada no mês (0 sem marca filtrada). */
  readonly allocation = computed(() => {
    const brand = this.activeBrand();
    if (!brand) return (_m: Month) => 0;
    const full = this.businessData();
    const brands = this.brands();
    return (m: Month) => allocatedTo(full, m, brands, brand.id);
  });

  private store: Store | null = null;
  private unsubs: (() => void)[] = [];
  private seeded = false;
  private recurringConfirmed = signal(false);
  private migratingLegacy = false;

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

    // Negócio do formato antigo (um só): vira um item da coleção de negócios.
    effect(() => {
      if (!this.ready()) return;
      const legacy = this.legacyBusiness();
      const stored = this.storedBusinesses();
      if (!legacy.enabled || stored.some((b) => b.id === FIRST_BUSINESS_ID) || this.migratingLegacy)
        return;
      this.migratingLegacy = true;
      untracked(() =>
        this.write(this.requireStore().put('businesses', this.legacyAsBusiness(legacy))),
      );
    });
  }

  private legacyAsBusiness(legacy: BusinessSettings): Business {
    return {
      id: FIRST_BUSINESS_ID,
      name: legacy.name,
      icon: '💼',
      color: '#eda100',
      template: 'geral',
      order: 0,
      brands: [],
      createdAt: 0,
    };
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
    this.migratingLegacy = false;
    this.recurringConfirmed.set(false);
    this.storeKind.set(null);
    this.loaded.set(new Set());
    this.allCategories.set([]);
    this.allCards.set([]);
    this.allExpenses.set([]);
    this.allIncomes.set([]);
    this.allRecurring.set([]);
    this.allRules.set([]);
    this.allGoals.set(new Map());
    this.storedBusinesses.set([]);
    this.legacyBusiness.set(DEFAULT_BUSINESS);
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
        this.allCategories.set(cats);
        if (cats.some((x) => spaceOf(x) === PESSOAL)) this.seeded = true;
        else if (fromServer && !this.seeded) {
          // Só semeia quando o servidor confirma que está vazio (celular novo não duplica).
          this.seeded = true;
          this.write(
            this.requireStore().putMany(
              DEFAULT_CATEGORIES.map((item) => ({ c: 'categories', item })),
            ),
          );
        }
        // Celular novo: o cache vem vazio antes do servidor; espera.
        if (cats.length > 0 || fromServer) this.markLoaded(c);
        return;
      }
      case 'cards':
        this.allCards.set(
          (items as Card[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
        );
        break;
      case 'expenses':
        this.allExpenses.set(
          (items as Expense[])
            .slice()
            .sort((a, b) =>
              a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1,
            ),
        );
        break;
      case 'incomes':
        this.allIncomes.set(
          (items as Income[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
        );
        break;
      case 'recurring':
        this.allRecurring.set(
          (items as RecurringExpense[])
            .slice()
            .sort((a, b) => a.day - b.day || a.description.localeCompare(b.description, 'pt-BR')),
        );
        if (fromServer) this.recurringConfirmed.set(true);
        break;
      case 'rules':
        this.allRules.set(
          (items as CategoryRule[]).slice().sort((a, b) => a.key.localeCompare(b.key, 'pt-BR')),
        );
        break;
      case 'businesses':
        this.storedBusinesses.set(
          (items as Business[]).map((b) => ({
            ...b,
            brands: Array.isArray(b.brands) ? b.brands : [],
          })),
        );
        break;
      case 'settings': {
        const list = items as unknown as ({ id: string } & Record<string, unknown>)[];
        const goals = new Map<string, Goals>();
        for (const it of list) {
          if (it.id === 'goals' || it.id.startsWith('goals-')) {
            goals.set(it.id, { ...DEFAULT_GOALS, ...(it as unknown as Goals), id: it.id });
          }
        }
        this.allGoals.set(goals);
        this.look.set(normalizeLook(list.find((i) => i.id === 'mascot')));
        const b = list.find((i) => i.id === 'business') as unknown as BusinessSettings | undefined;
        this.legacyBusiness.set(
          b ? { ...DEFAULT_BUSINESS, ...b, id: 'business' } : DEFAULT_BUSINESS,
        );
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
    this.toast.show(
      'Não foi possível salvar. Verifique sua conexão e tente de novo.',
      'erro',
      5000,
    );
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

  /** Resultado de um espaço no mês (para o seletor e a visão geral). Lê todos os dados, sem filtro de marca. */
  spaceResult(space: SpaceId, month: Month): SpaceResult {
    const expenses = this.allExpenses().filter((e) => spaceOf(e) === space);
    const incomes = this.allIncomes().filter((i) => spaceOf(i) === space);
    const d = this.dataOf(space, expenses, incomes);
    if (space === PESSOAL) {
      const s = monthSummary(d, month, allParcels(d));
      return {
        space,
        revenue: s.income,
        cashOut: s.cashOut.total,
        result: s.balance,
        margin: null,
      };
    }
    const b = businessMonth(d, month, allParcels(d), []);
    return { space, revenue: b.revenue, cashOut: b.costs, result: b.profit, margin: b.margin };
  }

  /** Cria um negócio com as categorias do modelo escolhido. Devolve o id. */
  createBusiness(input: BusinessInput): string {
    const id = newId();
    const order = Math.max(-1, ...this.allBusinesses().map((b) => b.order)) + 1;
    const brands: Brand[] = (input.brands ?? [])
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name, i) => ({ id: newId(), name, color: BRAND_COLORS[i % BRAND_COLORS.length] }));
    const business: Business = {
      id,
      name: input.name.trim() || 'Meu negócio',
      icon: input.icon || '💼',
      color: input.color,
      template: input.template,
      order,
      brands,
      createdAt: Date.now(),
    };
    this.write(
      this.requireStore().putMany([
        { c: 'businesses', item: business },
        ...businessCategories(id, input.template).map((item) => ({
          c: 'categories' as const,
          item,
        })),
      ]),
    );
    return id;
  }

  updateBusiness(
    id: string,
    patch: Partial<Pick<Business, 'name' | 'icon' | 'color' | 'archived' | 'order' | 'brands'>>,
  ) {
    const b = this.allBusinesses().find((x) => x.id === id);
    if (!b) return;
    const next: Business = { ...b, ...patch, name: (patch.name ?? b.name).trim() || b.name };
    this.write(this.requireStore().put('businesses', next));
  }

  /** Arquiva o negócio: some do seletor, mas nada é apagado. */
  archiveBusiness(id: string) {
    this.updateBusiness(id, { archived: true });
    if (this.chosenSpace() === id) this.setSpace(PESSOAL);
  }

  restoreBusiness(id: string) {
    this.updateBusiness(id, { archived: false });
  }

  moveBusiness(id: string, dir: -1 | 1) {
    const list = this.businesses().slice();
    const i = list.findIndex((b) => b.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    // Renumera todos para a ordem ficar estável mesmo com números repetidos.
    this.write(
      this.requireStore().putMany(
        list.map((b, order) => ({ c: 'businesses' as const, item: { ...b, order } })),
      ),
    );
  }

  // ---------- Marcas ----------
  saveBrand(businessId: string, input: { id?: string; name: string; color: string }): string {
    const biz = this.allBusinesses().find((b) => b.id === businessId);
    if (!biz) return '';
    const id = input.id ?? newId();
    const exists = biz.brands.some((b) => b.id === id);
    const brand: Brand = {
      ...(biz.brands.find((b) => b.id === id) ?? {}),
      id,
      name: input.name.trim(),
      color: input.color,
    };
    const brands = exists
      ? biz.brands.map((b) => (b.id === id ? brand : b))
      : [...biz.brands, brand];
    this.updateBusiness(businessId, { brands });
    return id;
  }

  /** Arquiva a marca: os lançamentos dela continuam e voltam se restaurar. */
  setBrandArchived(businessId: string, brandId: string, archived: boolean) {
    const biz = this.allBusinesses().find((b) => b.id === businessId);
    if (!biz) return;
    this.updateBusiness(businessId, {
      brands: biz.brands.map((b) => (b.id === brandId ? { ...b, archived } : b)),
    });
  }

  setBrandFilter(filter: BrandFilter) {
    const biz = this.currentBusiness();
    if (!biz) return;
    const next = { ...this.savedBrands(), [biz.id]: filter };
    this.savedBrands.set(next);
    try {
      localStorage.setItem(BRAND_KEY, JSON.stringify(next));
    } catch {
      /* vale só nesta sessão */
    }
  }

  /** Marca que um lançamento novo recebe: a do filtro, se houver uma marca filtrada. */
  defaultBrandId(): string | null {
    return this.activeBrand()?.id ?? null;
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
      installments:
        input.method === 'credito' ? clamp(Math.round(input.installments || 1), 1, 24) : 1,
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
    const spaced = withSpace(e, input.space ?? this.spaceFor(existing));
    return withBrand(spaced, input.brandId !== undefined ? input.brandId : existing?.brandId);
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
    if (
      this.allExpenses().some((e) => e.cardId === id) ||
      this.allRecurring().some((r) => r.cardId === id)
    ) {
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
    const order =
      input.order ?? existing?.order ?? Math.max(-1, ...this.categories().map((c) => c.order)) + 1;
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
      base.createdAt =
        (existing as IncomeVenda | undefined)?.createdAt ?? base.createdAt ?? Date.now();
    }
    const spaced = withSpace(base, input.space ?? this.spaceFor(existing));
    const income = withBrand(
      spaced,
      input.brandId !== undefined ? input.brandId : existing?.brandId,
    );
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
    const history = [
      ...inc.history.filter((h) => h.from !== from),
      { from, amount: Math.round(amount) },
    ].sort((a, b) => (a.from < b.from ? -1 : 1));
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
    const spaced = withSpace<RecurringExpense>(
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
    const r = withBrand(spaced, input.brandId !== undefined ? input.brandId : existing?.brandId);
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
    const expense = this.buildExpense({
      ...input,
      id: recurringExpenseId(recId, month),
      installments: 1,
      recurringId: recId,
    });
    const spaced = withSpace<RecurringExpense>(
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
    const r = withBrand(spaced, expense.brandId);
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
  /**
   * Lembra que esse texto do extrato é dessa categoria (e, num negócio, dessa marca);
   * aplica nos pendentes iguais. Devolve quantos mudou.
   */
  saveRule(
    key: string,
    categoryId: string,
    name?: string | null,
    existingId?: string,
    brandId?: string | null,
  ): number {
    const space = this.space();
    const clean = key.trim();
    if (!clean) return 0;
    const id = existingId ?? hashId(`${space}|${clean}`, 'r');
    const existing = this.allRules().find((r) => r.id === id);
    const spaced = withSpace<CategoryRule>(
      {
        id,
        key: clean,
        categoryId,
        name: name?.trim() || null,
        createdAt: existing?.createdAt ?? Date.now(),
      },
      space,
    );
    const rule = withBrand(spaced, brandId !== undefined ? brandId : existing?.brandId);
    const updates = this.pendingExpenses()
      .filter((e) => e.importKey && ruleMatches(clean, e.importKey))
      .map((e) => {
        const resolved = this.resolvedExpense(e, categoryId, rule.name);
        return rule.brandId ? withBrand(resolved, rule.brandId) : resolved;
      });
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
    if (e)
      this.write(this.requireStore().put('expenses', this.resolvedExpense(e, categoryId, name)));
  }

  // ---------- Importação ----------
  /** Grava de uma vez o que veio do extrato (a marca vem em cada item). */
  importEntries(expenses: Expense[], incomes: Income[], linked: Expense[] = []) {
    const space = this.space();
    const entries: StoreEntry[] = [
      ...expenses.map((item) => ({
        c: 'expenses' as const,
        item: withBrand(withSpace(item, space), item.brandId),
      })),
      ...incomes.map((item) => ({
        c: 'incomes' as const,
        item: withBrand(withSpace(item, space), item.brandId),
      })),
      ...linked.map((item) => ({ c: 'expenses' as const, item })),
    ];
    if (entries.length) this.write(this.requireStore().putMany(entries));
  }

  // ---------- Metas ----------
  saveGoals(goals: Goals) {
    this.write(this.requireStore().put('settings', { ...goals, id: goalsIdFor(this.space()) }));
  }

  // ---------- Mascote ----------
  saveLook(look: MascotLook) {
    this.write(this.requireStore().put('settings', { id: 'mascot', ...normalizeLook(look) }));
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
        goals: goals.get('goals') ?? DEFAULT_GOALS,
        mascot: this.look(),
        recurring: this.allRecurring(),
        rules: this.allRules(),
        businesses: this.storedBusinesses(),
        spaceGoals: [...goals.values()].filter((g) => g.id !== 'goals'),
        business: this.legacyBusiness(),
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
      ...(d.businesses ?? []).map((item) => ({ c: 'businesses' as const, item })),
      { c: 'settings', item: { ...d.goals, id: 'goals' } },
      ...(d.spaceGoals ?? []).map((item) => ({ c: 'settings' as const, item })),
      ...(d.businessGoals
        ? [{ c: 'settings' as const, item: { ...d.businessGoals, id: 'goals-negocio' } }]
        : []),
      ...(d.business ? [{ c: 'settings' as const, item: { ...d.business, id: 'business' } }] : []),
      ...(d.mascot ? [{ c: 'settings' as const, item: { ...d.mascot, id: 'mascot' } }] : []),
    ];
    this.write(this.requireStore().putMany(entries));
    return entries.length;
  }
}
