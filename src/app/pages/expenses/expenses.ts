import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { dayLabel, monthName, todayISO } from '../../core/dates';
import type { Parcel } from '../../core/finance/installments';
import { PENDING_CATEGORY_ID, PAYMENT_METHODS, type PaymentMethod } from '../../core/models';
import { formatBRL } from '../../core/money';
import { MonthService } from '../../core/month.service';
import { ThemeService } from '../../core/theme.service';
import { byId, METHOD_LABEL, tint, categoryFrom } from '../../core/view';
import { Icon } from '../../ui/icon';
import { BrlPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { PageHead } from '../../ui/page-head';
import { BrandFilter } from '../../ui/brand-filter';
import { SpaceSwitch } from '../../ui/space-switch';

interface Group {
  key: string;
  title: string;
  total: number;
  rows: Parcel[];
}

@Component({
  selector: 'app-expenses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, MonthSwitcher, Icon, RouterLink, BrlPipe, SpaceSwitch, BrandFilter],
  templateUrl: './expenses.html',
  styleUrl: './expenses.scss',
})
export class ExpensesPage {
  protected state = inject(FinanceStateService);
  protected ms = inject(MonthService);
  protected theme = inject(ThemeService);
  protected readonly tint = tint;
  protected readonly methods = PAYMENT_METHODS;
  protected readonly methodLabel = METHOD_LABEL;
  protected readonly words = this.state.words;
  protected readonly pendingId = PENDING_CATEGORY_ID;
  protected readonly pendingCount = computed(() => this.state.pendingExpenses().length);

  protected readonly query = signal('');
  protected readonly cat = signal<string>('');
  protected readonly method = signal<PaymentMethod | ''>('');
  protected readonly card = signal<string>('');

  protected readonly cats = computed(() => byId(this.state.categories()));
  protected readonly cardsById = computed(() => byId(this.state.cards()));

  private readonly monthParcels = computed(() =>
    this.state.parcels().filter((p) => p.consumptionMonth === this.ms.month()),
  );

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLocaleLowerCase('pt-BR');
    const cat = this.cat();
    const method = this.method();
    const card = this.card();
    return this.monthParcels().filter((p) => {
      const e = p.expense;
      if (cat && e.categoryId !== cat) return false;
      if (method && e.method !== method) return false;
      if (card && e.cardId !== card) return false;
      if (q) {
        const hay = `${e.description} ${this.cats().get(e.categoryId)?.name ?? ''}`.toLocaleLowerCase('pt-BR');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly total = computed(() => this.filtered().reduce((s, p) => s + p.amount, 0));
  protected readonly hasFilters = computed(() => !!(this.query() || this.cat() || this.method() || this.card()));
  protected readonly monthName = computed(() => monthName(this.ms.month()));

  protected readonly groups = computed<Group[]>(() => {
    const today = todayISO();
    const byDay = new Map<string, Parcel[]>();
    const carried: Parcel[] = [];
    for (const p of this.filtered()) {
      if (p.index > 0) carried.push(p);
      else byDay.set(p.expense.date, [...(byDay.get(p.expense.date) ?? []), p]);
    }
    const groups: Group[] = [...byDay.entries()]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([day, rows]) => ({
        key: day,
        title: dayLabel(day, today),
        total: rows.reduce((s, p) => s + p.amount, 0),
        rows,
      }));
    if (carried.length) {
      groups.push({
        key: 'parcelas',
        title: 'Parcelas de compras anteriores',
        total: carried.reduce((s, p) => s + p.amount, 0),
        rows: carried,
      });
    }
    return groups;
  });

  protected category(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected sub(p: Parcel): string {
    const e = p.expense;
    const parts: string[] = [];
    if (p.count > 1) parts.push(`${p.index + 1}/${p.count} de ${formatBRL(e.amount)}`);
    parts.push(this.category(e.categoryId).name);
    // Com marcas e sem uma marca filtrada, mostra de qual marca é (ou Geral).
    if (this.state.brands().length && !this.state.activeBrand()) {
      parts.push(this.brandName(e.brandId));
    }
    const card = e.cardId ? this.cardsById().get(e.cardId) : undefined;
    parts.push(card ? `${METHOD_LABEL[e.method]} ${card.name}` : METHOD_LABEL[e.method]);
    return parts.join(' · ');
  }

  private readonly brandsById = computed(() => byId(this.state.currentBusiness()?.brands ?? []));
  protected brandName(id?: string | null): string {
    return id ? (this.brandsById().get(id)?.name ?? 'Marca arquivada') : 'Geral';
  }

  protected clear() {
    this.query.set('');
    this.cat.set('');
    this.method.set('');
    this.card.set('');
  }

  protected onQuery(v: string) {
    this.query.set(v);
  }
  protected onCat(v: string) {
    this.cat.set(v);
  }
  protected onMethod(v: string) {
    this.method.set(v as PaymentMethod | '');
  }
  protected onCard(v: string) {
    this.card.set(v);
  }
}
