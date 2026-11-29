import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { currentMonth, monthLabel, monthLong } from '../../core/dates';
import { incomeAmountForMonth } from '../../core/finance/incomes';
import type { IncomeAvulsa, IncomeFixa } from '../../core/models';
import { monthOptions } from '../../core/month-options';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { MoneyInput } from '../../ui/money-input';
import { BrlPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';

type Mode = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; id: string };
type MonthlyIncome = IncomeFixa | IncomeAvulsa;

@Component({
  selector: 'app-incomes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, MoneyInput, BrlPipe],
  templateUrl: './incomes.html',
  styleUrl: './settings-shared.scss',
})
export class IncomesPage {
  protected state = inject(FinanceStateService);
  private toast = inject(ToastService);
  protected readonly monthLabel = monthLabel;
  protected readonly now = currentMonth();

  protected readonly mode = signal<Mode>({ kind: 'closed' });
  protected readonly name = signal('');
  protected readonly amount = signal(0);
  protected readonly kind = signal<'fixa' | 'avulsa'>('fixa');
  protected readonly month = signal(this.now);
  protected readonly endMonth = signal<string>('');
  protected readonly submitted = signal(false);

  protected readonly editing = computed<MonthlyIncome | null>(() => {
    const m = this.mode();
    if (m.kind !== 'edit') return null;
    const i = this.state.incomes().find((x) => x.id === m.id);
    return i && i.kind !== 'venda' ? i : null;
  });
  protected readonly options = computed(() => monthOptions(this.month()));

  protected readonly fixed = computed(() => this.state.incomes().filter((i): i is IncomeFixa => i.kind === 'fixa'));
  protected readonly oneOff = computed(() =>
    this.state
      .incomes()
      .filter((i): i is IncomeAvulsa => i.kind === 'avulsa')
      .sort((a, b) => (a.month < b.month ? 1 : -1)),
  );
  /** Retiradas do Negócio que entram como renda no Pessoal (só leitura). */
  protected readonly fromBusiness = computed(() =>
    this.state.isBusiness() ? [] : this.state.withdrawalIncomes().slice().sort((a, b) => (a.month < b.month ? 1 : -1)),
  );
  protected readonly totalNow = computed(() =>
    [...this.fixed(), ...this.oneOff(), ...this.fromBusiness()].reduce((s, i) => s + incomeAmountForMonth(i, this.now), 0),
  );
  protected readonly biz = this.state.isBusiness;

  protected current(i: MonthlyIncome): number {
    if (i.kind === 'avulsa') return i.amount;
    const v = incomeAmountForMonth(i, this.now);
    return v || (i.history.at(-1)?.amount ?? 0);
  }

  protected fixedStatus(i: MonthlyIncome): string {
    if (i.kind !== 'fixa') return '';
    if (i.endMonth && i.endMonth < this.now) return `Encerrada em ${monthLong(i.endMonth)}`;
    if (i.startMonth > this.now) return `Começa em ${monthLong(i.startMonth)}`;
    const changes = i.history.length > 1 ? ` · ${i.history.length - 1} mudança(s) de valor` : '';
    return `Todo mês desde ${monthLong(i.startMonth)}${i.endMonth ? ` até ${monthLong(i.endMonth)}` : ''}${changes}`;
  }

  protected openNew(kind: 'fixa' | 'avulsa') {
    this.mode.set({ kind: 'new' });
    this.kind.set(kind);
    this.name.set(kind === 'fixa' && !this.fixed().length ? 'Salário' : '');
    this.amount.set(0);
    this.month.set(this.now);
    this.endMonth.set('');
    this.submitted.set(false);
  }

  protected openEdit(i: MonthlyIncome) {
    this.mode.set({ kind: 'edit', id: i.id });
    this.kind.set(i.kind);
    this.name.set(i.name);
    this.submitted.set(false);
    if (i.kind === 'avulsa') {
      this.amount.set(i.amount);
      this.month.set(i.month);
    } else {
      this.amount.set(this.current(i));
      this.month.set(this.now < i.startMonth ? i.startMonth : this.now);
      this.endMonth.set(i.endMonth ?? '');
    }
  }

  protected close() {
    this.mode.set({ kind: 'closed' });
  }

  protected save() {
    this.submitted.set(true);
    if (!this.name().trim() || this.amount() <= 0) return;
    const edit = this.editing();
    if (!edit) {
      if (this.kind() === 'fixa') {
        this.state.saveIncome({
          name: this.name(),
          kind: 'fixa',
          startMonth: this.month(),
          endMonth: null,
          history: [{ from: this.month(), amount: this.amount() }],
          brandId: this.state.defaultBrandId(),
        });
      } else {
        this.state.saveIncome({
          name: this.name(),
          kind: 'avulsa',
          month: this.month(),
          amount: this.amount(),
          brandId: this.state.defaultBrandId(),
        });
      }
      this.toast.show('Renda adicionada');
    } else if (edit.kind === 'avulsa') {
      this.state.saveIncome({ ...edit, name: this.name(), month: this.month(), amount: this.amount() });
      this.toast.show('Renda atualizada');
    } else {
      const valueChanged = incomeAmountForMonth({ ...edit, endMonth: null }, this.month()) !== this.amount();
      if (valueChanged) {
        this.state.setIncomeAmountFrom(edit.id, this.month(), this.amount(), this.name());
        this.toast.show(`Novo valor vale a partir de ${monthLabel(this.month())}`);
      } else {
        this.state.saveIncome({ ...edit, name: this.name() });
        this.toast.show('Renda atualizada');
      }
    }
    this.close();
  }

  protected setEnd(value: string) {
    const edit = this.editing();
    if (!edit) return;
    this.endMonth.set(value);
    this.state.endIncome(edit.id, value || null);
    this.toast.show(value ? `Renda encerrada depois de ${monthLabel(value)}` : 'Renda volta a valer todo mês');
  }

  protected remove() {
    const edit = this.editing();
    if (!edit) return;
    const msg =
      edit.kind === 'fixa'
        ? `Excluir "${edit.name}"? Ela some também dos meses anteriores. Para parar só daqui pra frente, use "Encerrar".`
        : `Excluir "${edit.name}"?`;
    if (!confirm(msg)) return;
    this.state.deleteIncome(edit.id);
    this.toast.show('Renda excluída');
    this.close();
  }
}
