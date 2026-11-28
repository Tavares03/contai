import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { monthName, shortMonthLabel, todayISO } from '../../core/dates';
import { cardUsage } from '../../core/finance/cards';
import { compareMonth, history, insights } from '../../core/finance/compare';
import { goalStatus } from '../../core/finance/goals';
import { monthSummary } from '../../core/finance/summary';
import { formatBRL, pctOf } from '../../core/money';
import { MonthService } from '../../core/month.service';
import { ThemeService } from '../../core/theme.service';
import { byId, METHOD_ICON, METHOD_LABEL, tint, UNKNOWN_CATEGORY } from '../../core/view';
import { BarChart, type BarItem } from '../../ui/bar-chart';
import { Icon } from '../../ui/icon';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { PageHead } from '../../ui/page-head';
import { ProgressBar } from '../../ui/progress-bar';

@Component({
  selector: 'app-report',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, MonthSwitcher, BarChart, Icon, BrlPipe, PctPipe, ProgressBar, RouterLink],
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
  protected readonly summary = computed(() => monthSummary(this.state.data(), this.ms.month(), this.state.parcels()));
  protected readonly comparison = computed(() =>
    compareMonth(this.state.data(), this.ms.month(), this.state.parcels()),
  );
  protected readonly monthName = computed(() => monthName(this.ms.month()));
  protected readonly prevName = computed(() => monthName(this.comparison().prevMonth));
  protected readonly spentPctOfIncome = computed(() => pctOf(this.summary().spent, this.summary().income));

  protected readonly phrases = computed(() =>
    insights(this.summary(), this.comparison(), this.state.categories()),
  );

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

  protected readonly historyItems = computed<BarItem[]>(() =>
    history(this.state.data(), this.ms.month(), 6, this.state.parcels()).map((h) => ({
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
    })),
  );

  protected readonly goals = computed(() => {
    const today = todayISO();
    const usages = new Map(
      this.state.activeCards()
        .filter((c) => c.hasCredit)
        .map((c) => [c.id, cardUsage(c, this.state.parcels(), today)]),
    );
    return goalStatus(this.state.data(), this.summary(), usages);
  });
  protected readonly hasGoals = computed(() => {
    const g = this.goals();
    return g.categories.length > 0 || g.cards.length > 0 || g.savings !== null;
  });

  protected category(id: string) {
    return this.cats().get(id) ?? UNKNOWN_CATEGORY;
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
