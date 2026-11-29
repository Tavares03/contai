import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { monthName, shortMonthLabel, todayISO } from '../../core/dates';
import { cardUsage } from '../../core/finance/cards';
import { brandBreakdown } from '../../core/finance/brands';
import { businessHistory, businessInsights, businessMonth, compareBusiness, salesStats } from '../../core/finance/business';
import { compareMonth, history, insights } from '../../core/finance/compare';
import { goalStatus } from '../../core/finance/goals';
import { monthSummary } from '../../core/finance/summary';
import { formatBRL, formatPct, pctOf } from '../../core/money';
import { MonthService } from '../../core/month.service';
import { ThemeService } from '../../core/theme.service';
import { byId, METHOD_ICON, METHOD_LABEL, tint, categoryFrom } from '../../core/view';
import { BarChart, type BarItem } from '../../ui/bar-chart';
import { Icon } from '../../ui/icon';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { PageHead } from '../../ui/page-head';
import { ProgressBar } from '../../ui/progress-bar';
import { BrandFilter } from '../../ui/brand-filter';
import { SpaceSwitch } from '../../ui/space-switch';

@Component({
  selector: 'app-report',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, MonthSwitcher, BarChart, Icon, BrlPipe, PctPipe, ProgressBar, RouterLink, SpaceSwitch, BrandFilter],
  templateUrl: './report.html',
  styleUrl: './report.scss',
})
export class ReportPage {
  protected state = inject(FinanceStateService);
  protected ms = inject(MonthService);
  protected theme = inject(ThemeService);
  protected readonly tint = tint;
  protected readonly methodLabel = METHOD_LABEL;
  protected readonly methodIcon = METHOD_ICON;

  protected readonly cats = computed(() => byId(this.state.categories()));
  protected readonly cardsById = computed(() => byId(this.state.cards()));
  protected readonly summary = computed(() => monthSummary(this.state.data(), this.ms.month(), this.state.calcParcels()));
  protected readonly comparison = computed(() =>
    compareMonth(this.state.data(), this.ms.month(), this.state.calcParcels()),
  );
  protected readonly monthName = computed(() => monthName(this.ms.month()));
  protected readonly prevName = computed(() => monthName(this.comparison().prevMonth));
  protected readonly spentPctOfIncome = computed(() => pctOf(this.summary().spent, this.summary().income));

  protected readonly words = this.state.words;
  protected readonly biz = this.state.isBusiness;

  // ---------- Negócio ----------
  protected readonly bizMonth = computed(() =>
    this.biz()
      ? businessMonth(this.state.data(), this.ms.month(), this.state.calcParcels(), this.state.withdrawals(), this.state.allocation())
      : null,
  );
  protected readonly bizCompare = computed(() => {
    const cur = this.bizMonth();
    return cur
      ? compareBusiness(
          this.state.data(),
          this.ms.month(),
          this.state.calcParcels(),
          this.state.withdrawals(),
          cur,
          this.state.allocation(),
        )
      : null;
  });

  // ---------- Marcas ----------
  /** Resultado de cada marca no mês (com os custos gerais divididos). */
  protected readonly brandBreakdown = computed(() =>
    this.biz() && this.state.brands().length
      ? brandBreakdown(this.state.businessData(), this.ms.month(), this.state.brands())
      : null,
  );
  protected readonly showBrands = computed(() => !!this.brandBreakdown() && this.state.brandFilter() === 'todas');
  protected readonly isGeneral = computed(() => this.biz() && this.state.brandFilter() === 'geral');
  protected readonly showGeneralSplit = computed(() => !!this.brandBreakdown() && this.state.brandFilter() === 'geral');
  protected readonly maxBrandRevenue = computed(() =>
    Math.max(1, ...(this.brandBreakdown()?.rows.map((r) => r.revenue) ?? [1])),
  );
  protected pickBrand(id: string) {
    this.state.setBrandFilter(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  protected readonly stats = computed(() => salesStats(this.state.sales(), this.ms.month()));

  /** Entradas do mês: no Negócio as vendas do dia aparecem somadas numa linha só. */
  protected readonly incomeRows = computed(() => {
    const items = this.summary().incomeItems;
    if (!this.biz()) {
      return items.map((i) => ({
        id: i.income.id,
        name: i.income.name,
        sub: i.income.kind === 'fixa' ? 'Fixa, todo mês' : i.income.id.startsWith('retiradas-') ? 'Retiradas do negócio' : 'Avulsa, só neste mês',
        amount: i.amount,
      }));
    }
    const st = this.stats();
    const rows = items
      .filter((i) => i.income.kind !== 'venda')
      .map((i) => ({ id: i.income.id, name: i.income.name, sub: i.income.kind === 'fixa' ? 'Receita fixa' : 'Receita avulsa', amount: i.amount }));
    return st.total > 0
      ? [{ id: 'vendas', name: 'Vendas', sub: `${st.days} ${st.days === 1 ? 'dia' : 'dias'} com venda · média de ${formatBRL(st.avgPerDay)}`, amount: st.total }, ...rows]
      : rows;
  });

  protected readonly phrases = computed(() => {
    // Em "Gerais" não há vendas: frases de lucro e prejuízo confundiriam.
    if (this.isGeneral()) return [];
    const b = this.bizMonth();
    const c = this.bizCompare();
    if (b && c) {
      return businessInsights(
        b,
        c,
        this.stats(),
        { month: this.monthName(), prevMonth: this.prevName(), category: (id) => this.category(id).name },
        (v) => formatBRL(v),
        (v) => formatPct(v),
      );
    }
    return insights(this.summary(), this.comparison(), this.state.categories());
  });

  protected readonly categoryRows = computed(() => {
    const s = this.summary();
    const comp = new Map(this.comparison().categories.map((c) => [c.categoryId, c]));
    const rows = s.byCategory.map((c) => ({
      ...c,
      cat: this.category(c.categoryId),
      prev: comp.get(c.categoryId)?.prev ?? 0,
      vsPrev: comp.get(c.categoryId)?.vsPrev ?? null,
      vsAvg3: comp.get(c.categoryId)?.vsAvg3 ?? null,
    }));
    // Categorias que tiveram gasto no mês anterior e zeraram agora.
    const gone = this.comparison()
      .categories.filter((c) => c.amount === 0 && c.prev > 0)
      .map((c) => ({
        categoryId: c.categoryId,
        amount: 0,
        pctOfSpent: 0,
        pctOfIncome: s.income ? 0 : null,
        cat: this.category(c.categoryId),
        prev: c.prev,
        vsPrev: -100,
        vsAvg3: c.vsAvg3,
      }));
    return [...rows, ...gone];
  });

  protected readonly maxCategory = computed(() => Math.max(1, ...this.summary().byCategory.map((c) => c.amount)));

  protected readonly cardRows = computed(() =>
    this.summary().byCard.map((c) => ({ ...c, card: this.cardsById().get(c.cardId) })),
  );

  protected readonly historyItems = computed<BarItem[]>(() => {
    if (this.biz()) {
      return businessHistory(
        this.state.data(),
        this.ms.month(),
        this.state.calcParcels(),
        this.state.withdrawals(),
        6,
        this.state.allocation(),
      ).map((h) => ({
        key: h.month,
        label: shortMonthLabel(h.month),
        value: h.costs,
        marker: h.revenue,
        highlight: h.month === this.ms.month(),
        tip: [`Entrou ${formatBRL(h.revenue)}`, `Saiu ${formatBRL(h.costs)}`, `${h.profit < 0 ? 'Prejuízo' : 'Lucro'} ${formatBRL(Math.abs(h.profit))}`],
      }));
    }
    return history(this.state.data(), this.ms.month(), 6, this.state.calcParcels()).map((h) => ({
      key: h.month,
      label: shortMonthLabel(h.month),
      value: h.spent,
      marker: h.income,
      highlight: h.month === this.ms.month(),
      tip: [
        `Gastei ${formatBRL(h.spent)}`,
        `Renda ${formatBRL(h.income)}`,
        `Saídas ${formatBRL(h.cashOut)}`,
      ],
    }));
  });

  protected readonly goals = computed(() => {
    const today = todayISO();
    const usages = new Map(
      this.state.activeCards()
        .filter((c) => c.hasCredit)
        .map((c) => [c.id, cardUsage(c, this.state.cardParcels(), today)]),
    );
    return goalStatus(this.state.data(), this.summary(), usages);
  });
  protected readonly hasGoals = computed(() => {
    const g = this.goals();
    return g.categories.length > 0 || g.cards.length > 0 || g.savings !== null;
  });

  protected category(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected cardName(id: string) {
    return this.cardsById().get(id)?.name ?? 'Cartão removido';
  }

  protected abs(n: number) {
    return Math.abs(n);
  }

  protected barWidth(amount: number) {
    return (amount / this.maxCategory()) * 100;
  }
}
