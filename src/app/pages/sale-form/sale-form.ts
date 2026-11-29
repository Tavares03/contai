import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { dayLabel, todayISO } from '../../core/dates';
import type { IncomeVenda } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { MoneyInput } from '../../ui/money-input';

const SUGGESTIONS = ['Balcão', 'iFood', 'Delivery próprio', 'Pix', 'Maquininha', 'Nota fiscal'];

/** Lançar ou editar uma venda do Negócio. */
@Component({
  selector: 'app-sale-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, MoneyInput],
  styleUrl: '../expense-form/expense-form.scss',
  styles: `
    .plain-fs {
      border: 0;
      padding: 0;
      margin: 0 0 16px;
      min-width: 0;
    }
  `,
  template: `
    <div class="sheet">
      <header class="top">
        <button type="button" class="icon-btn" (click)="close()" aria-label="Cancelar e voltar">
          <app-icon name="close" />
        </button>
        <h1>{{ isEdit() ? 'Editar venda' : 'Nova venda' }}</h1>
        @if (editing()) {
          <button type="button" class="icon-btn danger" (click)="remove()" aria-label="Excluir venda">
            <app-icon name="trash" />
          </button>
        } @else {
          <span class="spacer"></span>
        }
      </header>

      @if (notFound()) {
        <div class="empty">
          <h3>Essa venda não existe mais</h3>
          <p>Ela pode ter sido excluída em outro aparelho.</p>
          <button type="button" class="btn btn-primary" (click)="close()">Voltar</button>
        </div>
      } @else {
        @if (!isEdit()) {
          <div class="segmented kind" role="group" aria-label="O que lançar">
            <button type="button" aria-pressed="true"><app-icon name="store" [size]="18" /> Venda</button>
            <button type="button" (click)="goCost()"><app-icon name="receipt" [size]="18" /> Custo</button>
          </div>
        }
        <form (submit)="$event.preventDefault(); save()" novalidate>
          <section class="amount" [class.invalid]="submitted() && amount() <= 0">
            <label class="amount-label" for="valor">Quanto vendeu?</label>
            <app-money-input inputId="valor" [big]="true" [(value)]="amount" ariaLabel="Valor da venda" />
            @if (submitted() && amount() <= 0) {
              <p class="err">Digite o valor da venda.</p>
            }
          </section>

          <div class="field">
            <label for="desc">De onde veio? (opcional)</label>
            <input
              id="desc"
              class="input"
              type="text"
              maxlength="60"
              autocomplete="off"
              placeholder="Ex.: vendas do dia, iFood, cliente X"
              [value]="name()"
              (input)="name.set($any($event.target).value)"
            />
            <div class="chips suggest">
              @for (s of suggestions; track s) {
                <button type="button" class="chip" [attr.aria-pressed]="name() === s" (click)="name.set(s)">{{ s }}</button>
              }
            </div>
          </div>

          @if (state.brands().length) {
            <fieldset class="field plain-fs">
              <legend class="label">De qual marca?</legend>
              <div class="chips">
                @for (b of state.brands(); track b.id) {
                  <button type="button" class="chip" [attr.aria-pressed]="brandId() === b.id" (click)="brandId.set(b.id)">
                    <span class="card-dot round" [style.background]="theme.paint(b.color)" aria-hidden="true"></span>
                    {{ b.name }}
                  </button>
                }
                <button type="button" class="chip" [attr.aria-pressed]="!brandId()" (click)="brandId.set(null)">Sem marca</button>
              </div>
            </fieldset>
          }

          <div class="field">
            <label for="data">Quando?</label>
            <div class="date-row">
              <button type="button" class="chip" [attr.aria-pressed]="date() === today" (click)="date.set(today)">Hoje</button>
              <button type="button" class="chip" [attr.aria-pressed]="date() === yesterday" (click)="date.set(yesterday)">
                Ontem
              </button>
              <input id="data" class="input date" type="date" [value]="date()" (change)="setDate($any($event.target).value)" />
            </div>
            <span class="hint">{{ dateText() }}</span>
          </div>

          <div class="actions">
            <button type="submit" class="btn btn-dark btn-block">
              <app-icon name="check" [size]="20" />
              {{ isEdit() ? 'Salvar alterações' : 'Lançar venda' }}
            </button>
          </div>
        </form>
      }
    </div>
  `,
})
export class SaleFormPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private router = inject(Router);
  private location = inject(Location);
  private toast = inject(ToastService);

  /** Vem da rota /venda/:id ("nova" para lançar). */
  readonly id = input<string>();

  protected readonly suggestions = SUGGESTIONS;
  protected readonly today = todayISO();
  protected readonly yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return todayISO(d);
  })();

  protected readonly amount = signal(0);
  protected readonly name = signal('');
  protected readonly date = signal(this.today);
  protected readonly submitted = signal(false);
  /** Marca da venda: a do filtro, senão a última usada neste negócio. */
  protected readonly brandId = signal<string | null>(this.state.defaultBrandId() ?? this.lastBrand());
  private loadedFor: string | null = null;

  protected readonly isEdit = computed(() => !!this.id() && this.id() !== 'nova');
  protected readonly editing = computed<IncomeVenda | null>(() => {
    if (!this.isEdit()) return null;
    const i = this.state.incomes().find((x) => x.id === this.id());
    return i?.kind === 'venda' ? i : null;
  });
  protected readonly notFound = computed(() => this.isEdit() && this.state.ready() && !this.editing());
  protected readonly dateText = computed(() => dayLabel(this.date(), this.today));

  constructor() {
    effect(() => {
      const v = this.editing();
      if (!v || this.loadedFor === v.id) return;
      this.loadedFor = v.id;
      this.amount.set(v.amount);
      this.name.set(v.name === 'Vendas do dia' ? '' : v.name);
      this.date.set(v.date);
      this.brandId.set(v.brandId ?? null);
    });
  }

  protected setDate(v: string) {
    if (v) this.date.set(v);
  }

  protected goCost() {
    this.router.navigateByUrl('/novo', { replaceUrl: true });
  }

  protected save() {
    this.submitted.set(true);
    if (this.amount() <= 0) return;
    const edit = this.editing();
    this.state.saveIncome({
      ...(edit ?? {}),
      id: edit?.id,
      kind: 'venda',
      name: this.name().trim() || 'Vendas do dia',
      amount: this.amount(),
      date: this.date(),
      brandId: this.brandId(),
    });
    this.rememberBrand(this.brandId());
    this.toast.show(edit ? 'Venda atualizada' : 'Venda lançada');
    this.close();
  }

  private brandKey() {
    return `contai.lastBrand.${this.state.space()}`;
  }

  private lastBrand(): string | null {
    try {
      const id = localStorage.getItem(this.brandKey());
      return id && this.state.brands().some((b) => b.id === id) ? id : (this.state.brands()[0]?.id ?? null);
    } catch {
      return this.state.brands()[0]?.id ?? null;
    }
  }

  private rememberBrand(id: string | null) {
    try {
      if (id) localStorage.setItem(this.brandKey(), id);
    } catch {
      /* sem armazenamento */
    }
  }

  protected remove() {
    const v = this.editing();
    if (!v || !confirm('Excluir esta venda? Não dá para desfazer.')) return;
    this.state.deleteIncome(v.id);
    this.toast.show('Venda excluída');
    this.close();
  }

  protected close() {
    if (history.length > 1) this.location.back();
    else this.router.navigateByUrl('/vendas');
  }
}
