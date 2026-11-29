import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { addMonths, monthName } from '../../core/dates';
import { pctOf } from '../../core/money';
import { MonthService } from '../../core/month.service';
import { ThemeService } from '../../core/theme.service';
import { tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { PageHead } from '../../ui/page-head';

/** Todos os negócios lado a lado no mês, com o total. */
@Component({
  selector: 'app-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, MonthSwitcher, Icon, BrlPipe, PctPipe, RouterLink],
  template: `
    <div class="page">
      <app-page-head title="Visão geral" [back]="true" />
      <div class="month-line"><app-month-switcher /></div>

      @if (rows().length) {
        <section class="total" aria-labelledby="tot">
          <p class="label" id="tot">{{ total().profit < 0 ? 'Prejuízo' : 'Lucro' }} de todos os negócios em {{ monthName() }}</p>
          <p class="big display-num" [class.neg]="total().profit < 0">{{ abs(total().profit) | brl }}</p>
          <dl class="grid">
            <div>
              <dt>Entrou</dt>
              <dd class="num">{{ total().revenue | brl }}</dd>
            </div>
            <div>
              <dt>Saídas</dt>
              <dd class="num">{{ total().cashOut | brl }}</dd>
            </div>
            <div>
              <dt>Margem</dt>
              <dd class="num">{{ total().margin | pct }}</dd>
            </div>
          </dl>
          @if (total().prevProfit !== null) {
            <p class="vs">
              {{ total().profit >= total().prevProfit! ? 'Melhor' : 'Pior' }} que {{ prevName() }} em
              {{ abs(total().profit - total().prevProfit!) | brl }}
            </p>
          }
        </section>

        <ul class="cards">
          @for (r of rows(); track r.id) {
            <li>
              <button type="button" class="biz panel" (click)="open(r.id)" [attr.aria-label]="'Abrir ' + r.name">
                <div class="biz-top">
                  <span class="avatar" [style.background]="tint(theme.paint(r.color), 35)" aria-hidden="true">{{ r.icon }}</span>
                  <span class="biz-name">
                    <strong>{{ r.name }}</strong>
                    <span>{{ r.brands ? r.brands + (r.brands === 1 ? ' marca' : ' marcas') : 'sem marcas' }}</span>
                  </span>
                  <span class="biz-profit">
                    <strong class="num" [class.neg]="r.profit < 0">{{ r.profit | brl }}</strong>
                    <span>{{ r.profit < 0 ? 'prejuízo' : 'lucro' }}</span>
                  </span>
                </div>
                <div class="share" aria-hidden="true">
                  <span [style.width.%]="r.sharePct" [style.background]="theme.paint(r.color)"></span>
                </div>
                <div class="biz-meta">
                  <span>Entrou <strong class="num">{{ r.revenue | brl }}</strong></span>
                  <span>Saídas <strong class="num">{{ r.cashOut | brl }}</strong></span>
                  <span>Margem <strong class="num">{{ r.margin | pct }}</strong></span>
                </div>
                <p class="biz-foot">{{ r.sharePct | pct }} de tudo o que entrou nos negócios</p>
              </button>
            </li>
          }
        </ul>
        <p class="muted small center">Toque num negócio para abrir. As retiradas para você não entram nas saídas.</p>
      } @else {
        <div class="empty">
          <h3>Nenhum negócio ainda</h3>
          <p>Crie um negócio para ver vendas, custos e lucro separados do Pessoal.</p>
          <a class="btn btn-primary" routerLink="/ajustes/negocio/novo"><app-icon name="plus" [size]="20" /> Novo negócio</a>
        </div>
      }
    </div>
  `,
  styles: `
    .month-line {
      margin-bottom: 12px;
    }
    .total {
      padding: 18px 20px;
      margin-bottom: 16px;
      border-radius: var(--radius-xl);
      background: var(--butter);
      color: var(--butter-ink);
      .label {
        font-weight: 650;
        opacity: 0.85;
      }
      .big {
        font-size: clamp(2rem, 9vw, 2.8rem);
        line-height: 1.1;
        margin: 4px 0 12px;
      }
      .neg {
        color: #8f1d14;
      }
      .vs {
        margin-top: 10px;
        font-size: 0.88rem;
        opacity: 0.85;
      }
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin: 0;
      padding-top: 12px;
      border-top: 1px dashed color-mix(in srgb, var(--butter-ink) 25%, transparent);
      dt {
        font-size: 0.78rem;
        opacity: 0.75;
      }
      dd {
        margin: 0;
        font-weight: 700;
        font-size: clamp(0.82rem, 3.6vw, 1rem);
        white-space: nowrap;
      }
    }
    .cards {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
    }
    .biz {
      display: grid;
      gap: 10px;
      width: 100%;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      &:hover {
        border-color: var(--line-strong);
      }
    }
    .biz-top {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      flex: none;
      border-radius: 14px;
      font-size: 1.35rem;
    }
    .biz-name,
    .biz-profit {
      display: grid;
      min-width: 0;
      span {
        font-size: 0.78rem;
        color: var(--muted);
      }
    }
    .biz-name {
      flex: 1;
      strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
    .biz-profit {
      text-align: right;
      strong {
        font-size: 1.1rem;
      }
    }
    .share {
      height: 6px;
      border-radius: 6px;
      background: var(--surface-3);
      overflow: hidden;
      span {
        display: block;
        height: 100%;
        border-radius: 6px;
      }
    }
    .biz-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 14px;
      font-size: 0.82rem;
      color: var(--muted);
      strong {
        color: var(--ink);
      }
    }
    .biz-foot {
      font-size: 0.78rem;
      color: var(--muted);
    }
    .neg {
      color: var(--neg);
    }
    .center {
      text-align: center;
      margin-top: 12px;
    }
  `,
})
export class OverviewPage {
  protected state = inject(FinanceStateService);
  protected ms = inject(MonthService);
  protected theme = inject(ThemeService);
  private router = inject(Router);
  protected readonly tint = tint;

  protected readonly monthName = computed(() => monthName(this.ms.month()));
  protected readonly prevName = computed(() => monthName(addMonths(this.ms.month(), -1)));

  protected readonly rows = computed(() => {
    const month = this.ms.month();
    const list = this.state.businesses().map((b) => {
      const r = this.state.spaceResult(b.id, month);
      return {
        id: b.id,
        name: b.name,
        icon: b.icon,
        color: b.color,
        brands: b.brands.filter((x) => !x.archived).length,
        revenue: r.revenue,
        cashOut: r.cashOut,
        profit: r.result,
        margin: r.margin,
        sharePct: 0,
      };
    });
    const all = list.reduce((s, r) => s + r.revenue, 0);
    return list.map((r) => ({ ...r, sharePct: pctOf(r.revenue, all) ?? 0 }));
  });

  protected readonly total = computed(() => {
    const rows = this.rows();
    const revenue = rows.reduce((s, r) => s + r.revenue, 0);
    const cashOut = rows.reduce((s, r) => s + r.cashOut, 0);
    const profit = revenue - cashOut;
    const prev = addMonths(this.ms.month(), -1);
    const prevRows = this.state.businesses().map((b) => this.state.spaceResult(b.id, prev));
    const prevHad = prevRows.some((r) => r.revenue > 0 || r.cashOut > 0);
    return {
      revenue,
      cashOut,
      profit,
      margin: pctOf(profit, revenue),
      prevProfit: prevHad ? prevRows.reduce((s, r) => s + r.result, 0) : null,
    };
  });

  protected abs(n: number) {
    return Math.abs(n);
  }

  protected open(id: string) {
    this.state.setSpace(id);
    this.router.navigateByUrl('/');
  }
}
