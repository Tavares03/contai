import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { currentMonth, dayLabel, monthLabel, todayISO } from '../../core/dates';
import { nextOccurrence } from '../../core/finance/recurring';
import { PAYMENT_METHODS, type PaymentMethod, type RecurringExpense } from '../../core/models';
import { monthOptions } from '../../core/month-options';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { byId, categoryFrom, METHOD_ICON, METHOD_LABEL, tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { MoneyInput } from '../../ui/money-input';
import { BrlPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';

type Mode = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; id: string };

/** Gastos (ou custos) fixos: entram sozinhos no dia escolhido de cada mês. */
@Component({
  selector: 'app-recurring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, MoneyInput, BrlPipe],
  styleUrl: './settings-shared.scss',
  template: `
    <div class="page narrow">
      <app-page-head [title]="words().fixedPlural" [back]="true" />

      <p class="intro">
        Cadastre uma vez e o {{ words().expense }} entra sozinho no dia escolhido de cada mês. Se num mês o valor for
        diferente (como a conta de luz), edite o lançamento daquele mês. Total por mês:
        <strong class="num">{{ monthlyTotal() | brl }}</strong>.
      </p>

      @if (mode().kind !== 'closed') {
        <form class="panel form" (submit)="$event.preventDefault(); save()" novalidate>
          <h2>{{ mode().kind === 'new' ? 'Novo ' + words().fixed.toLowerCase() : 'Editar ' + words().fixed.toLowerCase() }}</h2>

          <div class="field">
            <label for="fx-desc">Nome</label>
            <input
              id="fx-desc"
              class="input"
              maxlength="60"
              [placeholder]="biz() ? 'Ex.: Aluguel da loja, Claude Code, Contador' : 'Ex.: Aluguel, Internet, Netflix'"
              [value]="description()"
              (input)="description.set($any($event.target).value)"
            />
            @if (submitted() && !description().trim()) {
              <span class="err">Dê um nome.</span>
            }
          </div>

          <div class="field">
            <label for="fx-val">Valor de todo mês</label>
            <app-money-input inputId="fx-val" [(value)]="amount" />
            @if (submitted() && amount() <= 0) {
              <span class="err">Digite o valor.</span>
            }
          </div>

          @if (state.brands().length) {
            <div class="field">
              <label for="fx-brand">Marca</label>
              <select id="fx-brand" class="input" (change)="brandId.set($any($event.target).value || null)">
                <option value="" [selected]="!brandId()">Geral (dividido entre as marcas)</option>
                @for (b of state.brands(); track b.id) {
                  <option [value]="b.id" [selected]="b.id === brandId()">{{ b.name }}</option>
                }
              </select>
            </div>
          }

          <div class="field">
            <label for="fx-cat">Categoria</label>
            <select id="fx-cat" class="input" (change)="categoryId.set($any($event.target).value)">
              <option value="" [selected]="!categoryId()">Escolha…</option>
              @for (c of categories(); track c.id) {
                <option [value]="c.id" [selected]="c.id === categoryId()">{{ c.icon }} {{ c.name }}</option>
              }
            </select>
            @if (submitted() && !categoryId()) {
              <span class="err">Escolha a categoria.</span>
            }
          </div>

          <fieldset class="field plain">
            <legend class="label">Como paga?</legend>
            <div class="segmented methods">
              @for (m of methods; track m.id) {
                <button type="button" [attr.aria-pressed]="method() === m.id" (click)="setMethod(m.id)">
                  <app-icon [name]="methodIcon[m.id]" [size]="16" /> {{ m.label }}
                </button>
              }
            </div>
          </fieldset>

          @if (method() === 'credito' || method() === 'debito') {
            <div class="field">
              <label for="fx-card">{{ method() === 'credito' ? 'Cartão de crédito' : 'Cartão (opcional)' }}</label>
              <select id="fx-card" class="input" (change)="cardId.set($any($event.target).value || null)">
                <option value="" [selected]="!cardId()">{{ method() === 'credito' ? 'Escolha…' : 'Sem cartão' }}</option>
                @for (c of cards(); track c.id) {
                  <option [value]="c.id" [selected]="c.id === cardId()">{{ c.name }}</option>
                }
              </select>
              @if (submitted() && method() === 'credito' && !cardId()) {
                <span class="err">Escolha o cartão.</span>
              }
            </div>
          }

          <div class="row-2">
            <div class="field">
              <label for="fx-day">Dia do mês</label>
              <select id="fx-day" class="input" (change)="day.set(+$any($event.target).value)">
                @for (d of days; track d) {
                  <option [value]="d" [selected]="d === day()">Dia {{ d }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="fx-start">Começa em</label>
              <select id="fx-start" class="input" (change)="startMonth.set($any($event.target).value)">
                @for (o of startOptions(); track o.value) {
                  <option [value]="o.value" [selected]="o.value === startMonth()">{{ o.label }}</option>
                }
              </select>
            </div>
          </div>
          @if (startMonth() < now) {
            <span class="hint">Os meses desde {{ monthLabel(startMonth()) }} que ainda não foram lançados entram de uma vez.</span>
          }

          <div class="form-actions">
            <button type="submit" class="btn btn-dark">Salvar</button>
            <button type="button" class="btn btn-ghost" (click)="close()">Cancelar</button>
          </div>

          @if (editing(); as e) {
            <div class="field end">
              <label for="fx-end">Encerrar (último mês que entra)</label>
              <select id="fx-end" class="input" (change)="setEnd($any($event.target).value)">
                <option value="" [selected]="!e.endMonth">Não encerrar, continua todo mês</option>
                @for (o of endOptions(); track o.value) {
                  <option [value]="o.value" [selected]="o.value === e.endMonth">{{ o.label }}</option>
                }
              </select>
            </div>
            <button type="button" class="btn btn-danger btn-block" (click)="remove()">
              <app-icon name="trash" [size]="18" /> Excluir {{ words().fixed.toLowerCase() }}
            </button>
          }
        </form>
      } @else {
        <div class="add-row">
          <button type="button" class="btn btn-primary" (click)="openNew()">
            <app-icon name="plus" [size]="18" /> {{ words().fixed }}
          </button>
        </div>
      }

      <section class="section">
        @if (active().length) {
          <ul class="rows">
            @for (r of active(); track r.id) {
              <li>
                <button type="button" class="row list-btn" (click)="openEdit(r)">
                  <span class="cat-dot" [style.background]="tint(theme.paint(cat(r.categoryId).color), 22)" aria-hidden="true">{{ cat(r.categoryId).icon }}</span>
                  <span class="lb-info">
                    <strong>{{ r.description }}</strong>
                    <span>{{ sub(r) }}</span>
                  </span>
                  <span class="num amt">{{ r.amount | brl }}</span>
                  <app-icon name="chevron-right" [size]="18" />
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="muted">
            Nenhum {{ words().fixed.toLowerCase() }}.
            {{ biz() ? 'Aluguel, luz, contador e assinaturas são bons para começar.' : 'Aluguel, internet e streaming são bons para começar.' }}
            Você também pode marcar "Repetir todo mês" ao lançar um {{ words().expense }}.
          </p>
        }
      </section>

      @if (ended().length) {
        <section class="section archived">
          <div class="section-title"><h2>Encerrados</h2></div>
          <ul class="rows">
            @for (r of ended(); track r.id) {
              <li>
                <button type="button" class="row list-btn" (click)="openEdit(r)">
                  <span class="lb-info">
                    <strong>{{ r.description }}</strong>
                    <span>Último mês: {{ monthLabel(r.endMonth!) }}</span>
                  </span>
                  <span class="num amt">{{ r.amount | brl }}</span>
                  <app-icon name="chevron-right" [size]="18" />
                </button>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    .plain {
      border: 0;
      padding: 0;
      margin: 0 0 12px;
      min-width: 0;
    }
    .label {
      font-weight: 650;
      font-size: 0.92rem;
      margin-bottom: 6px;
      padding: 0;
    }
    .methods button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      font-size: 0.85rem;
      padding: 0 4px;
    }
    .row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
  `,
})
export class RecurringPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  protected readonly tint = tint;
  protected readonly monthLabel = monthLabel;
  protected readonly methods = PAYMENT_METHODS;
  protected readonly methodIcon = METHOD_ICON;
  protected readonly days = Array.from({ length: 31 }, (_, i) => i + 1);
  protected readonly now = currentMonth();
  protected readonly words = this.state.words;
  protected readonly biz = this.state.isBusiness;

  protected readonly mode = signal<Mode>({ kind: 'closed' });
  protected readonly description = signal('');
  protected readonly amount = signal(0);
  protected readonly categoryId = signal('');
  protected readonly method = signal<PaymentMethod>('pix');
  protected readonly cardId = signal<string | null>(null);
  protected readonly day = signal(5);
  protected readonly startMonth = signal(this.now);
  protected readonly brandId = signal<string | null>(null);
  protected readonly submitted = signal(false);

  private readonly cats = computed(() => byId(this.state.categories()));
  protected readonly categories = computed(() => this.state.activeCategories());
  protected readonly cards = computed(() =>
    this.state.activeCards().filter((c) => (this.method() === 'credito' ? c.hasCredit : c.hasDebit)),
  );
  protected readonly editing = computed(() => {
    const m = this.mode();
    return m.kind === 'edit' ? (this.state.recurring().find((r) => r.id === m.id) ?? null) : null;
  });
  protected readonly active = computed(() => this.state.recurring().filter((r) => !r.endMonth || r.endMonth >= this.now));
  protected readonly ended = computed(() => this.state.recurring().filter((r) => r.endMonth && r.endMonth < this.now));
  protected readonly monthlyTotal = computed(() => this.active().reduce((s, r) => s + r.amount, 0));
  protected readonly startOptions = computed(() => monthOptions(this.startMonth()));
  protected readonly endOptions = computed(() => monthOptions(this.editing()?.endMonth ?? null));

  protected cat(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected sub(r: RecurringExpense): string {
    const card = r.cardId ? this.state.cards().find((c) => c.id === r.cardId)?.name : null;
    const how = card ? `${METHOD_LABEL[r.method]} ${card}` : METHOD_LABEL[r.method];
    const next = nextOccurrence(r, todayISO());
    const when = next ? `próximo: ${dayLabel(next).replace(/^\w/, (c) => c.toLowerCase())}` : 'encerrado';
    const brands = this.state.currentBusiness()?.brands ?? [];
    const brand = brands.length ? ` · ${r.brandId ? (brands.find((b) => b.id === r.brandId)?.name ?? 'Marca arquivada') : 'Geral'}` : '';
    return `Dia ${r.day} · ${how} · ${when}${brand}`;
  }

  protected setMethod(m: PaymentMethod) {
    this.method.set(m);
    if (m === 'pix' || m === 'dinheiro') this.cardId.set(null);
    else if (!this.cards().some((c) => c.id === this.cardId())) {
      this.cardId.set(m === 'credito' && this.cards().length === 1 ? this.cards()[0].id : null);
    }
  }

  protected openNew() {
    this.mode.set({ kind: 'new' });
    this.description.set('');
    this.amount.set(0);
    this.categoryId.set('');
    this.method.set('pix');
    this.cardId.set(null);
    this.day.set(Math.min(28, new Date().getDate()));
    this.startMonth.set(this.now);
    this.brandId.set(this.state.defaultBrandId());
    this.submitted.set(false);
  }

  protected openEdit(r: RecurringExpense) {
    this.mode.set({ kind: 'edit', id: r.id });
    this.description.set(r.description);
    this.amount.set(r.amount);
    this.categoryId.set(r.categoryId);
    this.method.set(r.method);
    this.cardId.set(r.cardId ?? null);
    this.day.set(r.day);
    this.startMonth.set(r.startMonth);
    this.brandId.set(r.brandId ?? null);
    this.submitted.set(false);
  }

  protected close() {
    this.mode.set({ kind: 'closed' });
  }

  protected save() {
    this.submitted.set(true);
    const invalid =
      !this.description().trim() || this.amount() <= 0 || !this.categoryId() || (this.method() === 'credito' && !this.cardId());
    if (invalid) return;
    const edit = this.editing();
    this.state.saveRecurring({
      id: edit?.id,
      description: this.description(),
      amount: this.amount(),
      categoryId: this.categoryId(),
      method: this.method(),
      cardId: this.cardId(),
      day: this.day(),
      startMonth: this.startMonth(),
      brandId: this.brandId(),
      endMonth: edit?.endMonth ?? null,
      // Mudou o começo para antes do que já foi lançado: deixa lançar os meses que faltam.
      ...(edit && this.startMonth() < edit.startMonth ? { lastMonth: null } : {}),
    });
    this.toast.show(edit ? 'Alterações salvas (valem dos próximos lançamentos em diante)' : `${this.words().fixed} cadastrado`);
    this.close();
  }

  protected setEnd(value: string) {
    const edit = this.editing();
    if (!edit) return;
    this.state.endRecurring(edit.id, value || null);
    this.toast.show(value ? `Encerrado depois de ${monthLabel(value)}` : 'Volta a entrar todo mês');
  }

  protected remove() {
    const edit = this.editing();
    if (!edit) return;
    if (!confirm(`Excluir "${edit.description}"? Os lançamentos que ele já fez continuam nos ${this.words().expenses}.`)) return;
    this.state.deleteRecurring(edit.id);
    this.toast.show('Excluído');
    this.close();
  }
}
