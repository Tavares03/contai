import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { monthName, shortDate, todayISO } from '../../core/dates';
import { cardUsage, type Invoice, type InvoiceStatus } from '../../core/finance/cards';
import { MonthService } from '../../core/month.service';
import { ThemeService } from '../../core/theme.service';
import { byId, tint, UNKNOWN_CATEGORY } from '../../core/view';
import { Icon } from '../../ui/icon';
import { BrlPipe, PctPipe } from '../../ui/money.pipe';
import { MonthSwitcher } from '../../ui/month-switcher';
import { PageHead } from '../../ui/page-head';
import { ProgressBar } from '../../ui/progress-bar';

const STATUS: Record<InvoiceStatus, string> = {
  paga: 'Paga',
  fechada: 'Fechada',
  aberta: 'Aberta',
  futura: 'Próxima',
};

@Component({
  selector: 'app-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, RouterLink, Icon, BrlPipe, PctPipe, ProgressBar, MonthSwitcher],
  templateUrl: './cards.html',
  styleUrl: './cards.scss',
})
export class CardsPage {
  protected state = inject(FinanceStateService);
  protected ms = inject(MonthService);
  protected theme = inject(ThemeService);
  protected readonly tint = tint;
  protected readonly shortDate = shortDate;
  protected readonly monthNameOf = monthName;
  protected readonly statusLabel = STATUS;

  protected readonly selectedId = signal<string | null>(null);
  protected readonly openInvoice = signal<string | null>(null);
  protected readonly showPaid = signal(false);

  protected readonly cats = computed(() => byId(this.state.categories()));
  protected readonly cards = computed(() => this.state.activeCards());
  protected readonly selected = computed(() => {
    const list = this.cards();
    return list.find((c) => c.id === this.selectedId()) ?? list[0] ?? null;
  });

  protected readonly usage = computed(() => {
    const c = this.selected();
    return c ? cardUsage(c, this.state.parcels(), todayISO()) : null;
  });

  protected readonly invoices = computed<Invoice[]>(() => {
    const u = this.usage();
    if (!u) return [];
    const pending = u.invoices.filter((i) => i.status !== 'paga');
    const paid = u.invoices.filter((i) => i.status === 'paga').reverse();
    return this.showPaid() ? [...pending, ...paid] : pending;
  });
  protected readonly paidCount = computed(() => this.usage()?.invoices.filter((i) => i.status === 'paga').length ?? 0);

  /** Gastos do mês escolhido neste cartão, por forma de pagamento. */
  protected readonly monthUse = computed(() => {
    const c = this.selected();
    const m = this.ms.month();
    let credit = 0;
    let debit = 0;
    if (c) {
      for (const p of this.state.parcels()) {
        if (p.consumptionMonth !== m || p.expense.cardId !== c.id) continue;
        if (p.expense.method === 'credito') credit += p.amount;
        else debit += p.amount;
      }
    }
    return { credit, debit };
  });

  protected category(id: string) {
    return this.cats().get(id) ?? UNKNOWN_CATEGORY;
  }

  protected clampPct(p: number | null): number {
    return Math.min(100, Math.max(0, p ?? 0));
  }

  protected toggleInvoice(month: string) {
    this.openInvoice.update((m) => (m === month ? null : month));
  }
}
