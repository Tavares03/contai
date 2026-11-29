import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { monthName, shortDate, todayISO } from '../../core/dates';
import { cardUsage } from '../../core/finance/cards';
import { brandBreakdown } from '../../core/finance/brands';
import { businessMonth, compareBusiness } from '../../core/finance/business';
import { compareMonth } from '../../core/finance/compare';
import { goalStatus } from '../../core/finance/goals';
import { monthSummary } from '../../core/finance/summary';
import { pctOf } from '../../core/money';
import { MonthService } from '../../core/month.service';
import { ThemeService } from '../../core/theme.service';
import { byId, METHOD_LABEL, tint, categoryFrom } from '../../core/view';
import { DonutChart, type DonutSegment } from '../../ui/donut-chart';
import { Icon } from '../../ui/icon';
import { Mascot, type CoinSide } from '../../ui/mascot/mascot';
import { MASCOT_NAME } from '../../ui/mascot/mascot-art';
import { MascotService } from '../../core/mascot.service';
import { MigrationService } from '../../core/migration.service';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { ProgressBar } from '../../ui/progress-bar';
import { BrandFilter } from '../../ui/brand-filter';
import { SpaceSwitch } from '../../ui/space-switch';

const TOP = 5;

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MonthSwitcher, DonutChart, Icon, BrlPipe, PctPipe, ProgressBar, Mascot, SpaceSwitch, BrandFilter],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  protected state = inject(FinanceStateService);
  protected ms = inject(MonthService);
  protected theme = inject(ThemeService);
  protected mascot = inject(MascotService);
  protected migration = inject(MigrationService);
  protected readonly mascotName = MASCOT_NAME;
  /** Frase depois de jogar a moeda (some sozinha). */
  protected readonly quip = signal<string | null>(null);
  private quipTimer?: ReturnType<typeof setTimeout>;
  protected readonly tint = tint;
  protected readonly shortDate = shortDate;
  protected readonly nameOf = monthName;
  protected readonly methodLabel = METHOD_LABEL;

  protected readonly cats = computed(() => byId(this.state.categories()));
  protected readonly summary = computed(() => monthSummary(this.state.data(), this.ms.month(), this.state.calcParcels()));
  protected readonly comparison = computed(() =>
    compareMonth(this.state.data(), this.ms.month(), this.state.calcParcels()),
  );
  protected readonly prevName = computed(() => monthName(this.comparison().prevMonth));
  protected readonly monthName = computed(() => monthName(this.ms.month()));

  protected readonly isNew = computed(
    () => this.state.spaceExpenses().length === 0 && this.state.spaceIncomes().length === 0,
  );
  protected readonly words = this.state.words;
  protected readonly biz = this.state.isBusiness;

  /** Lucro, vendas e retiradas do mês (só no Negócio). */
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
  protected readonly isGeneral = computed(() => this.biz() && this.state.brandFilter() === 'geral');
  /** Resultado de cada marca (só em "Todas", quando o negócio tem marcas). */
  protected readonly brandRows = computed(() => {
    if (!this.biz() || !this.state.brands().length || this.state.brandFilter() !== 'todas') return null;
    return brandBreakdown(this.state.businessData(), this.ms.month(), this.state.brands());
  });
  protected pickBrand(id: string) {
    this.state.setBrandFilter(id);
  }
  protected readonly salesToday = computed(() => {
    const today = todayISO();
    return this.state.sales().filter((s) => s.date === today).reduce((t, s) => t + s.amount, 0);
  });
  protected readonly isCurrentMonth = computed(() => this.ms.month() === todayISO().slice(0, 7));
  protected readonly pending = computed(() => this.state.pendingExpenses().length);

  /** Quanto da renda ainda sobra (a "barra de manteiga"). */
  protected readonly remainingPct = computed(() => {
    const s = this.summary();
    const p = pctOf(s.balance, s.income);
    return p === null ? 0 : Math.max(0, Math.min(100, p));
  });

  protected readonly segments = computed<DonutSegment[]>(() => {
    const list = this.summary().byCategory;
    const top = list.slice(0, TOP).map((c) => {
      const cat = this.category(c.categoryId);
      return { id: c.categoryId, label: cat.name, value: c.amount, color: this.theme.paint(cat.color) };
    });
    const rest = list.slice(TOP).reduce((s, c) => s + c.amount, 0);
    if (rest > 0) top.push({ id: 'demais', label: 'Demais', value: rest, color: 'var(--line-strong)' });
    return top;
  });

  protected readonly topCategories = computed(() => {
    const comp = new Map(this.comparison().categories.map((c) => [c.categoryId, c]));
    return this.summary()
      .byCategory.slice(0, TOP)
      .map((c) => ({ ...c, cat: this.category(c.categoryId), vsPrev: comp.get(c.categoryId)?.vsPrev ?? null }));
  });

  protected readonly cardsView = computed(() => {
    const today = todayISO();
    return this.state
      .activeCards()
      .filter((c) => c.hasCredit)
      .map((c) => cardUsage(c, this.state.cardParcels(), today));
  });

  protected readonly goals = computed(() => {
    const usages = new Map(this.cardsView().map((u) => [u.card.id, u]));
    return goalStatus(this.state.data(), this.summary(), usages);
  });

  protected readonly alerts = computed(() => {
    const g = this.goals();
    const out: { text: string; level: 'alerta' | 'estourou' }[] = [];
    for (const c of g.categories) {
      if (c.level === 'ok') continue;
      const name = this.category(c.categoryId).name;
      out.push({
        level: c.level,
        text:
          c.level === 'estourou'
            ? `${name} passou do teto: ${Math.round(c.pct ?? 0)}% da meta.`
            : `${name} já usou ${Math.round(c.pct ?? 0)}% da meta do mês.`,
      });
    }
    for (const c of g.cards) {
      if (c.level === 'ok') continue;
      const name = this.state.cards().find((x) => x.id === c.cardId)?.name ?? 'Cartão';
      out.push({
        level: c.level,
        text: `${name} está com ${Math.round(c.usedPct)}% do limite usado (meta: até ${c.maxPct}%).`,
      });
    }
    return out;
  });

  protected readonly recent = computed(() =>
    this.state
      .parcels()
      .filter((p) => p.index === 0 && p.consumptionMonth === this.ms.month())
      .slice(0, 5),
  );
  protected abs(n: number) {
    return Math.abs(n);
  }

  protected category(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected onFlip(side: CoinSide) {
    clearTimeout(this.quipTimer);
    this.quip.set(this.mascot.quip(side));
    this.quipTimer = setTimeout(() => this.quip.set(null), 5000);
  }
}
