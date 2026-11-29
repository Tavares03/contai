import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { currentMonth } from '../../core/dates';
import { incomeForMonth } from '../../core/finance/incomes';
import { pctOf } from '../../core/money';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { MoneyInput } from '../../ui/money-input';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';

@Component({
  selector: 'app-goals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, MoneyInput, BrlPipe, PctPipe],
  template: `
    <div class="page narrow">
      <app-page-head title="Metas" [back]="true" />
      <p class="intro">Deixe em branco (zero) o que não quiser acompanhar. Os avisos aparecem no Início e no Relatório.</p>

      <form (submit)="$event.preventDefault(); save()" novalidate>
        <section class="section">
          <div class="section-title"><h2>{{ biz() ? 'Margem de lucro' : 'Quanto guardar da renda' }}</h2></div>
          <div class="pct-field">
            <app-icon name="piggy" />
            <label for="g-sav" class="grow">{{ biz() ? 'Lucro mínimo por mês' : 'Guardar por mês' }}</label>
            <input id="g-sav" class="input pct" type="number" inputmode="numeric" min="0" max="100" [value]="savings() ?? ''" (input)="savings.set(toNum($any($event.target).value))" />
            <span>% {{ words().ofIncome }}</span>
          </div>
          @if (income() > 0 && savings()) {
            <p class="hint">Com {{ biz() ? 'as vendas' : 'a renda' }} deste mês ({{ income() | brl }}), isso é {{ (income() * (savings() ?? 0)) / 100 | brl }}.</p>
          }
        </section>

        @if (creditCards().length) {
          <section class="section">
            <div class="section-title"><h2>Uso do limite dos cartões</h2></div>
            @for (c of creditCards(); track c.id) {
              <div class="pct-field">
                <span class="cat-dot sm" [style.background]="theme.paint(c.color)" style="color: #fff" aria-hidden="true"><app-icon name="card" [size]="16" /></span>
                <label [for]="'g-card-' + c.id" class="grow">{{ c.name }} <span class="muted">(limite {{ c.creditLimit | brl }})</span></label>
                <span>até</span>
                <input [id]="'g-card-' + c.id" class="input pct" type="number" inputmode="numeric" min="0" max="100" [value]="cardPct()[c.id] || ''" (input)="setCard(c.id, $any($event.target).value)" />
                <span>%</span>
              </div>
            }
          </section>
        }

        <section class="section">
          <div class="section-title"><h2>Teto de {{ words().expense }} por categoria</h2></div>
          <ul class="rows">
            @for (c of state.activeCategories(); track c.id) {
              <li class="row cat-goal">
                <span class="cat-dot sm" [style.background]="tint(theme.paint(c.color), 22)" aria-hidden="true">{{ c.icon }}</span>
                <label [for]="'g-cat-' + c.id" class="grow">
                  {{ c.name }}
                  @if (income() > 0 && (limits()[c.id] ?? 0) > 0) {
                    <span class="muted small">{{ pctIncome(limits()[c.id]) | pct }} {{ words().ofIncome }}</span>
                  }
                </label>
                <app-money-input class="limit" [inputId]="'g-cat-' + c.id" [value]="limits()[c.id] ?? 0" (valueChange)="setLimit(c.id, $event)" [ariaLabel]="'Teto de ' + c.name" />
              </li>
            }
          </ul>
        </section>

        <div class="sticky">
          <button type="submit" class="btn btn-dark btn-block"><app-icon name="check" [size]="20" /> Salvar metas</button>
        </div>
      </form>
    </div>
  `,
  styleUrl: './settings-shared.scss',
  styles: `
    .pct-field {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 0;
      border-bottom: 1px solid var(--line);
    }
    .grow {
      flex: 1;
      min-width: 0;
      display: grid;
      font-weight: 600;
    }
    .small {
      font-size: 0.8rem;
      font-weight: 500;
    }
    .pct {
      width: 84px;
      text-align: right;
    }
    .hint {
      font-size: 0.85rem;
      color: var(--muted);
      margin-top: 8px;
    }
    .cat-dot.sm {
      width: 34px;
      height: 34px;
      font-size: 1rem;
      border-radius: 10px;
    }
    .cat-goal .limit {
      width: 150px;
    }
    .sticky {
      position: sticky;
      bottom: calc(var(--nav-h) + var(--safe-bottom) + 8px);
      margin-top: 24px;
      padding: 8px 0;
      background: linear-gradient(to top, var(--bg) 70%, transparent);
    }
    @media (min-width: 960px) {
      .sticky {
        bottom: 0;
      }
    }
  `,
})
export class GoalsPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  protected readonly tint = tint;

  protected readonly savings = signal<number | null>(null);
  protected readonly cardPct = signal<Record<string, number>>({});
  protected readonly limits = signal<Record<string, number>>({});
  private loaded = false;

  protected readonly creditCards = computed(() => this.state.activeCards().filter((c) => c.hasCredit));
  protected readonly income = computed(() => incomeForMonth(this.state.data().incomes, currentMonth()).total);
  protected readonly biz = this.state.isBusiness;
  protected readonly words = this.state.words;

  constructor() {
    effect(() => {
      const g = this.state.goals();
      if (this.loaded || !this.state.ready()) return;
      this.loaded = true;
      this.savings.set(g.savingsPct);
      this.cardPct.set({ ...g.cardLimitPct });
      this.limits.set({ ...g.categoryLimits });
    });
  }

  protected toNum(v: string): number | null {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n > 0 ? Math.min(100, n) : null;
  }

  protected setCard(id: string, v: string) {
    this.cardPct.update((m) => ({ ...m, [id]: this.toNum(v) ?? 0 }));
  }

  protected setLimit(id: string, cents: number) {
    this.limits.update((m) => ({ ...m, [id]: cents }));
  }

  protected pctIncome(cents: number) {
    return pctOf(cents, this.income());
  }

  protected save() {
    const clean = <T extends Record<string, number>>(m: T) =>
      Object.fromEntries(Object.entries(m).filter(([, v]) => v > 0));
    this.state.saveGoals({
      id: 'goals',
      savingsPct: this.savings(),
      cardLimitPct: clean(this.cardPct()),
      categoryLimits: clean(this.limits()),
    });
    this.toast.show('Metas salvas');
  }
}
