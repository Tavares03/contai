import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SWATCHES } from '../../core/data/defaults';
import { FinanceStateService } from '../../core/data/finance-state.service';
import type { Card } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { MoneyInput } from '../../ui/money-input';
import { BrlPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';

@Component({
  selector: 'app-cards-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, MoneyInput, BrlPipe],
  templateUrl: './cards-settings.html',
  styleUrl: './settings-shared.scss',
})
export class CardsSettingsPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  protected readonly swatches = SWATCHES;
  protected readonly days = Array.from({ length: 31 }, (_, i) => i + 1);

  protected readonly editingId = signal<string | 'new' | null>(null);
  protected readonly name = signal('');
  protected readonly color = signal(SWATCHES[6]);
  protected readonly hasCredit = signal(true);
  protected readonly hasDebit = signal(true);
  protected readonly limit = signal(0);
  protected readonly closingDay = signal(5);
  protected readonly dueDay = signal(12);
  protected readonly submitted = signal(false);

  protected readonly active = computed(() => this.state.cards().filter((c) => !c.archived));
  protected readonly archived = computed(() => this.state.cards().filter((c) => c.archived));
  protected readonly editing = computed(() => this.state.cards().find((c) => c.id === this.editingId()) ?? null);
  protected readonly bestDay = computed(() => this.closingDay());

  protected readonly errors = computed(() => {
    const e: string[] = [];
    if (!this.name().trim()) e.push('name');
    if (!this.hasCredit() && !this.hasDebit()) e.push('type');
    if (this.hasCredit() && this.limit() <= 0) e.push('limit');
    return e;
  });

  protected openNew() {
    this.editingId.set('new');
    this.name.set('');
    this.color.set(SWATCHES[(this.state.cards().length + 6) % SWATCHES.length]);
    this.hasCredit.set(true);
    this.hasDebit.set(true);
    this.limit.set(0);
    this.closingDay.set(5);
    this.dueDay.set(12);
    this.submitted.set(false);
  }

  protected openEdit(c: Card) {
    this.editingId.set(c.id);
    this.name.set(c.name);
    this.color.set(c.color);
    this.hasCredit.set(c.hasCredit);
    this.hasDebit.set(c.hasDebit);
    this.limit.set(c.creditLimit);
    this.closingDay.set(c.closingDay);
    this.dueDay.set(c.dueDay);
    this.submitted.set(false);
  }

  protected close() {
    this.editingId.set(null);
  }

  protected save() {
    this.submitted.set(true);
    if (this.errors().length) return;
    const id = this.editingId();
    this.state.saveCard({
      id: id && id !== 'new' ? id : undefined,
      name: this.name(),
      color: this.color(),
      hasCredit: this.hasCredit(),
      hasDebit: this.hasDebit(),
      creditLimit: this.limit(),
      closingDay: this.closingDay(),
      dueDay: this.dueDay(),
      archived: this.editing()?.archived ?? false,
    });
    this.toast.show(id === 'new' ? 'Cartão cadastrado' : 'Cartão atualizado');
    this.close();
  }

  protected remove() {
    const c = this.editing();
    if (!c) return;
    if (!confirm(`Remover o cartão "${c.name}"?`)) return;
    const r = this.state.removeCard(c.id);
    this.toast.show(r === 'arquivado' ? 'Cartão arquivado: os gastos antigos continuam nos relatórios' : 'Cartão removido');
    this.close();
  }

  protected restore(c: Card) {
    this.state.restoreCard(c.id);
    this.toast.show('Cartão reativado');
  }

  protected num(v: string) {
    return parseInt(v, 10);
  }
}
