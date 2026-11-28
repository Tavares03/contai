import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { GoalLevel } from '../core/finance/goals';

@Component({
  selector: 'app-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="track"
      role="progressbar"
      [attr.aria-valuenow]="rounded()"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-label]="label()"
    >
      <div class="fill" [class]="level()" [style.width.%]="width()" [style.background]="color()"></div>
    </div>
  `,
  styles: `
    .track {
      height: 10px;
      border-radius: 999px;
      background: var(--surface-3);
      overflow: hidden;
    }
    .fill {
      height: 100%;
      border-radius: 999px;
      background: var(--butter-deep);
      transition: width 0.3s ease;
    }
    .alerta {
      background: var(--warn);
    }
    .estourou {
      background: var(--neg);
    }
  `,
})
export class ProgressBar {
  readonly pct = input<number | null>(0);
  readonly level = input<GoalLevel>('ok');
  readonly label = input('Progresso');
  /** Cor opcional (ex.: cor do cartão) usada só no nível ok. */
  readonly tint = input<string | null>(null);
  protected readonly width = computed(() => Math.min(100, Math.max(0, this.pct() ?? 0)));
  protected readonly rounded = computed(() => Math.round(this.pct() ?? 0));
  protected readonly color = computed(() => (this.level() === 'ok' ? this.tint() : null));
}
