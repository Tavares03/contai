import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { addMonths, dayLabel, monthName, shortDate, todayISO } from '../../core/dates';
import { invoiceDates, invoiceDueMonth, splitAmount } from '../../core/finance/installments';
import { formatBRL } from '../../core/money';
import { PENDING_CATEGORY_ID, PAYMENT_METHODS, type PaymentMethod } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { METHOD_ICON, tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { MoneyInput } from '../../ui/money-input';

const LAST_KEY = 'contai.lastPayment';

@Component({
  selector: 'app-expense-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, MoneyInput, RouterLink],
  templateUrl: './expense-form.html',
  styleUrl: './expense-form.scss',
})
export class ExpenseFormPage {
  protected state = inject(FinanceStateService);
  private router = inject(Router);
  private location = inject(Location);
  private toast = inject(ToastService);
  protected theme = inject(ThemeService);

  /** Vem da rota /gastos/:id */
  readonly id = input<string>();

  protected readonly methods = PAYMENT_METHODS;
  protected readonly methodIcon = METHOD_ICON;
  protected readonly tint = tint;
  protected readonly installmentOptions = Array.from({ length: 24 }, (_, i) => i + 1);
  protected readonly today = todayISO();
  protected readonly yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return todayISO(d);
  })();

  protected readonly amount = signal(0);
  protected readonly description = signal('');
  protected readonly categoryId = signal<string | null>(null);
  protected readonly method = signal<PaymentMethod>('pix');
  protected readonly cardId = signal<string | null>(null);
  protected readonly installments = signal(1);
  protected readonly date = signal(this.today);
  protected readonly submitted = signal(false);
  /** Novo gasto que se repete todo mês. */
  protected readonly repeat = signal(false);
  /** Gasto do extrato: lembrar a categoria para esse nome. */
  protected readonly remember = signal(true);
  /** Marca do custo (null = Geral, dividido entre as marcas). */
  protected readonly brandId = signal<string | null>(this.state.defaultBrandId());
  private loadedFor: string | null = null;
  protected readonly words = this.state.words;
  protected readonly biz = this.state.isBusiness;

  protected readonly editing = computed(() => this.state.expenses().find((e) => e.id === this.id()) ?? null);
  protected readonly isEdit = computed(() => !!this.id());
  /** Era pendente quando abriu (veio do extrato sem categoria). */
  protected readonly wasPending = computed(() => !!this.editing()?.pending);
  protected readonly recurringOf = computed(() => {
    const rid = this.editing()?.recurringId;
    return rid ? (this.state.recurring().find((r) => r.id === rid) ?? null) : null;
  });
  protected readonly canRepeat = computed(() => !this.isEdit() && this.installments() <= 1);
  protected readonly notFound = computed(() => this.isEdit() && this.state.ready() && !this.editing());

  protected readonly categories = computed(() => {
    const active = this.state.activeCategories();
    const current = this.categoryId();
    const archived = this.state.categories().find((c) => c.id === current && c.archived);
    return archived ? [...active, archived] : active;
  });

  protected readonly cardsForMethod = computed(() => {
    const m = this.method();
    const current = this.cardId();
    return this.state
      .cards()
      .filter((c) => (!c.archived || c.id === current) && (m === 'credito' ? c.hasCredit : c.hasDebit));
  });

  protected readonly selectedCard = computed(() => this.state.cards().find((c) => c.id === this.cardId()) ?? null);

  protected readonly installmentText = computed(() => {
    const n = this.installments();
    if (n <= 1 || !this.amount()) return null;
    const parts = splitAmount(this.amount(), n);
    return parts[0] === parts[n - 1]
      ? `${n}x de ${formatBRL(parts[1] ?? parts[0])}`
      : `${n}x de ${formatBRL(parts[1])} (1ª de ${formatBRL(parts[0])})`;
  });

  protected readonly invoiceText = computed(() => {
    const card = this.selectedCard();
    if (this.method() !== 'credito' || !card) return null;
    const due = invoiceDueMonth(this.date(), card);
    const { due: dueDate } = invoiceDates(due, card);
    const n = this.installments();
    const last = n > 1 ? ` e a última na de ${monthName(addMonths(due, n - 1))}` : '';
    return `${n > 1 ? 'A 1ª parcela entra' : 'Entra'} na fatura de ${monthName(due)} (vence ${shortDate(dueDate)})${last}.`;
  });

  protected readonly dateText = computed(() => dayLabel(this.date(), this.today));

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (this.amount() <= 0) e['amount'] = 'Digite o valor do gasto.';
    if (!this.categoryId() || this.categoryId() === PENDING_CATEGORY_ID) e['category'] = 'Escolha uma categoria.';
    if (this.method() === 'credito' && !this.cardId()) e['card'] = 'Escolha o cartão de crédito.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.date())) e['date'] = 'Escolha a data.';
    return e;
  });
  protected readonly errorCount = computed(() => Object.keys(this.errors()).length);
  protected readonly hasErrors = computed(() => this.errorCount() > 0);

  constructor() {
    // Novo gasto: começa com a última forma de pagamento usada.
    if (!this.id()) this.restoreLastPayment();

    effect(() => {
      const e = this.editing();
      if (!e || this.loadedFor === e.id) return;
      this.loadedFor = e.id;
      this.amount.set(e.amount);
      this.description.set(e.description);
      this.categoryId.set(e.categoryId);
      this.method.set(e.method);
      this.cardId.set(e.cardId ?? null);
      this.brandId.set(e.brandId ?? null);
      this.installments.set(e.installments);
      this.date.set(e.date);
    });
  }

  private restoreLastPayment() {
    try {
      const raw = localStorage.getItem(LAST_KEY);
      if (!raw) return;
      const last = JSON.parse(raw) as { method: PaymentMethod; cardId: string | null };
      if (PAYMENT_METHODS.some((m) => m.id === last.method)) this.method.set(last.method);
      const card = this.state.activeCards().find((c) => c.id === last.cardId);
      if (card) this.cardId.set(card.id);
    } catch {
      /* ignora */
    }
  }

  protected setMethod(m: PaymentMethod) {
    this.method.set(m);
    const cards = this.cardsForMethod();
    if (m === 'pix' || m === 'dinheiro') this.cardId.set(null);
    else if (!cards.some((c) => c.id === this.cardId())) {
      this.cardId.set(m === 'credito' && cards.length === 1 ? cards[0].id : null);
    }
    if (m !== 'credito') this.installments.set(1);
  }

  protected setInstallments(v: string) {
    this.installments.set(parseInt(v, 10) || 1);
  }

  protected save() {
    this.submitted.set(true);
    if (this.hasErrors()) return;
    const input = {
      id: this.id(),
      description: this.description(),
      amount: this.amount(),
      date: this.date(),
      categoryId: this.categoryId()!,
      method: this.method(),
      cardId: this.cardId(),
      installments: this.installments(),
      brandId: this.brandId(),
    };
    const editing = this.editing();
    let extra = '';
    if (!this.isEdit() && this.repeat() && this.canRepeat()) {
      this.state.saveExpenseAsRecurring(input);
      extra = ' e repete todo mês';
    } else {
      this.state.saveExpense(input);
    }
    if (editing?.pending && editing.importKey && this.remember()) {
      const n = this.state.saveRule(editing.importKey, input.categoryId, null);
      extra = n > 0 ? ` · ${n} ${n === 1 ? 'outro pendente igual também' : 'outros pendentes iguais também'}` : ' · nome lembrado';
    }
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ method: this.method(), cardId: this.cardId() }));
    } catch {
      /* ignora */
    }
    this.toast.show((this.isEdit() ? 'Alterações salvas' : `${this.biz() ? 'Custo' : 'Gasto'} lançado`) + extra);
    this.close();
  }

  protected remove() {
    const e = this.editing();
    if (!e) return;
    const what = e.installments > 1 ? `esta compra e as ${e.installments} parcelas` : 'este gasto';
    const fixed = e.recurringId ? ' O gasto fixo continua valendo nos próximos meses.' : '';
    if (!confirm(`Excluir ${what}? Não dá para desfazer.${fixed}`)) return;
    this.state.deleteExpense(e.id);
    this.toast.show(`${this.biz() ? 'Custo' : 'Gasto'} excluído`);
    this.close();
  }

  protected close() {
    if (history.length > 1) this.location.back();
    else this.router.navigateByUrl('/');
  }

  /** No Negócio, o mesmo botão "+" lança venda ou custo. */
  protected goSale() {
    this.router.navigateByUrl('/venda/nova', { replaceUrl: true });
  }

  protected setDescription(v: string) {
    this.description.set(v);
  }

  protected setDate(v: string) {
    if (v) this.date.set(v);
  }
}
