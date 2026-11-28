import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { currentMonth, monthLabel } from '../core/dates';
import { MonthService } from '../core/month.service';
import { Icon } from './icon';

@Component({
  selector: 'app-month-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="ms" role="group" aria-label="Escolher mês">
      <button type="button" class="icon-btn" (click)="ms.prev()" aria-label="Mês anterior">
        <app-icon name="chevron-left" />
      </button>
      <button
        type="button"
        class="label"
        (click)="ms.reset()"
        [attr.aria-label]="isCurrent() ? label() : label() + ' — toque para voltar ao mês atual'"
      >
        {{ label() }}
        @if (!isCurrent()) {
          <span class="today">voltar a hoje</span>
        }
      </button>
      <button type="button" class="icon-btn" (click)="ms.next()" aria-label="Próximo mês">
        <app-icon name="chevron-right" />
      </button>
    </div>
  `,
  styles: `
    .ms {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
    .label {
      display: grid;
      justify-items: center;
      min-width: 132px;
      min-height: 44px;
      padding: 2px 8px;
      border: 0;
      background: transparent;
      font-family: var(--font-display);
      font-weight: 650;
      font-size: 1.05rem;
      line-height: 1.2;
    }
    .today {
      font-family: var(--font-body);
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--muted);
    }
  `,
})
export class MonthSwitcher {
  protected readonly ms = inject(MonthService);
  protected readonly label = computed(() => monthLabel(this.ms.month()));
  protected readonly isCurrent = computed(() => this.ms.month() === currentMonth());
}
