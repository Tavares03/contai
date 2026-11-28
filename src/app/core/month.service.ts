import { Injectable, signal } from '@angular/core';
import { addMonths, currentMonth } from './dates';
import type { Month } from './models';

/** Mês escolhido nas telas mensais (compartilhado entre Início, Gastos, Relatório). */
@Injectable({ providedIn: 'root' })
export class MonthService {
  readonly month = signal<Month>(currentMonth());

  prev() {
    this.month.update((m) => addMonths(m, -1));
  }
  next() {
    this.month.update((m) => addMonths(m, 1));
  }
  reset() {
    this.month.set(currentMonth());
  }
}
