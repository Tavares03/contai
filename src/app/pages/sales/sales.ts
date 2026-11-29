import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { addMonths, dayLabel, monthName, shortDate, todayISO } from '../../core/dates';
import { salesStats, weekdayName } from '../../core/finance/business';
import { pctChange } from '../../core/finance/compare';
import { incomeAmountForMonth } from '../../core/finance/incomes';
import type { IncomeVenda } from '../../core/models';
import { MonthService } from '../../core/month.service';
import { Icon } from '../../ui/icon';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { PageHead } from '../../ui/page-head';
import { BrandFilter } from '../../ui/brand-filter';
import { SpaceSwitch } from '../../ui/space-switch';
import { ThemeService } from '../../core/theme.service';

interface DayGroup {
  date: string;
  title: string;
  total: number;
  rows: IncomeVenda[];
}

@Component({
  selector: 'app-sales',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, MonthSwitcher, Icon, RouterLink, BrlPipe, PctPipe, SpaceSwitch, BrandFilter],
  styleUrl: '../expenses/expenses.scss',
  template: `
    <div class="page">
      <app-page-head title="Vendas" [settings]="true">
        <a class="btn btn-primary add" routerLink="/venda/nova"><app-icon name="plus" [size]="18" /> Venda</a>
      </app-page-head>
      <app-space-switch class="page-space" />
      <app-brand-filter />

      <div class="bar">
        <app-month-switcher />
        <p class="total">
          <strong class="display-num">{{ stats().total | brl }}</strong>
          <span class="muted">em {{ stats().days }} {{ stats().days === 1 ? 'dia' : 'dias' }} com venda</span>
        </p>
      </div>

      @if (stats().total > 0 || receipts() > 0) {
        <section class="panel kpis">
          <div>
            <span class="k">Média por dia</span>
            <strong class="num">{{ stats().avgPerDay | brl }}</strong>
          </div>
          <div>
            <span class="k">Melhor dia</span>
            <strong class="num">{{ (stats().best?.amount ?? 0) | brl }}</strong>
            @if (stats().best; as b) {
              <span class="tiny muted">{{ bestLabel(b.date) }}</span>
            }
          </div>
          <div>
            <span class="k">vs {{ prevName() }}</span>
            @if (vsPrev() !== null) {
              <span class="badge" [class.down]="vsPrev()! > 0" [class.up]="vsPrev()! < 0">
                <app-icon [name]="vsPrev()! > 0 ? 'arrow-up' : 'arrow-down'" [size]="12" [stroke]="3" />
                {{ abs(vsPrev()!) | pct }}
              </span>
            } @else {
              <strong>—</strong>
            }
          </div>
          @if (topWeekday(); as w) {
            <p class="tiny muted wd">{{ w }}</p>
          }
        </section>
      }

      @if (receipts() > 0) {
        <a class="panel receipts" routerLink="/ajustes/rendas">
          <span>Receitas do mês (contratos e avulsas)</span>
          <strong class="num">{{ receipts() | brl }}</strong>
          <app-icon name="chevron-right" [size]="18" />
        </a>
      }

      @if (groups().length) {
        @for (g of groups(); track g.date) {
          <section class="day">
            <h2 class="day-head">
              <span>{{ g.title }}</span>
              <span class="num muted">{{ g.total | brl }}</span>
            </h2>
            <ul class="rows">
              @for (s of g.rows; track s.id) {
                <li>
                  <a class="row item" [routerLink]="['/venda', s.id]">
                    <span class="cat-dot sale" aria-hidden="true" [style.--b]="brandColor(s.brandId)" [class.branded]="!!brandColor(s.brandId)">
                      <app-icon name="store" [size]="18" />
                    </span>
                    <span class="info">
                      <span class="title">{{ s.name }}</span>
                      <span class="sub">{{ saleSub(s) }}</span>
                    </span>
                    <span class="amt num pos">{{ s.amount | brl }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      } @else {
        <div class="empty">
          <h3>Nenhuma venda em {{ monthName() }}</h3>
          <p>Lance o quanto entrou no dia (ou importe o extrato da conta do negócio) para ver o lucro do mês.</p>
          <a class="btn btn-primary" routerLink="/venda/nova"><app-icon name="plus" [size]="20" /> Lançar venda</a>
        </div>
      }
    </div>
  `,
  styles: `
    .add {
      min-height: 40px;
      padding: 0 14px;
    }
    .page-space {
      margin: -4px 0 12px;
    }
    @media (min-width: 960px) {
      .page-space {
        display: none;
      }
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 16px;
      div {
        display: grid;
        gap: 2px;
        align-content: start;
        min-width: 0;
      }
      .k {
        font-size: 0.8rem;
        color: var(--muted);
        font-weight: 600;
      }
      strong {
        font-size: 1.05rem;
      }
      .badge {
        justify-self: start;
      }
      .wd {
        grid-column: 1 / -1;
        margin: 0;
      }
    }
    .receipts {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 16px;
      text-decoration: none;
      color: inherit;
      span {
        flex: 1;
        font-size: 0.92rem;
      }
    }
    .sale {
      background: var(--pos-bg);
      color: var(--pos);
      &.branded {
        background: color-mix(in srgb, var(--b) 18%, var(--surface));
        color: var(--b);
      }
    }
    .pos {
      color: var(--pos);
    }
  `,
})
export class SalesPage {
  protected state = inject(FinanceStateService);
  protected ms = inject(MonthService);

  protected readonly monthName = computed(() => monthName(this.ms.month()));
  protected readonly prevName = computed(() => monthName(addMonths(this.ms.month(), -1)));
  protected readonly stats = computed(() => salesStats(this.state.sales(), this.ms.month()));
  private readonly prevStats = computed(() => salesStats(this.state.sales(), addMonths(this.ms.month(), -1)));
  protected readonly vsPrev = computed(() => pctChange(this.stats().total, this.prevStats().total));
  protected readonly receipts = computed(() =>
    this.state
      .incomes()
      .filter((i) => i.kind !== 'venda')
      .reduce((s, i) => s + incomeAmountForMonth(i, this.ms.month()), 0),
  );

  protected readonly topWeekday = computed(() => {
    const w = this.stats().byWeekday[0];
    if (!w || w.days < 2 || this.stats().byWeekday.length < 2) return null;
    return `${weekdayName(w.weekday).replace(/^./, (c) => c.toUpperCase())} é o dia mais forte: média de ${new BrlPipe().transform(w.avg)}.`;
  });

  protected readonly groups = computed<DayGroup[]>(() => {
    const today = todayISO();
    const month = this.ms.month();
    const map = new Map<string, IncomeVenda[]>();
    for (const s of this.state.sales()) {
      if (!s.date.startsWith(month)) continue;
      map.set(s.date, [...(map.get(s.date) ?? []), s]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([date, rows]) => ({ date, title: dayLabel(date, today), total: rows.reduce((t, r) => t + r.amount, 0), rows }));
  });

  private theme = inject(ThemeService);
  private readonly brandsById = computed(() => new Map((this.state.currentBusiness()?.brands ?? []).map((b) => [b.id, b])));

  protected brandColor(id?: string | null): string | null {
    const b = id ? this.brandsById().get(id) : undefined;
    return b ? this.theme.paint(b.color) : null;
  }

  protected saleSub(s: IncomeVenda): string {
    const parts = [s.importId ? 'Do extrato' : 'Venda'];
    if (this.state.brands().length && !this.state.activeBrand()) {
      parts.push(s.brandId ? (this.brandsById().get(s.brandId)?.name ?? 'Marca arquivada') : 'Geral');
    }
    return parts.join(' · ');
  }

  protected bestLabel(date: string) {
    const w = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)).getDay();
    return `${weekdayName(w).slice(0, 3)}, ${shortDate(date)}`;
  }

  protected abs(n: number) {
    return Math.abs(n);
  }
}
