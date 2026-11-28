import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatBRL } from '../core/money';

export interface BarItem {
  key: string;
  label: string;
  value: number;
  /** Marcador horizontal (ex.: renda do mês). */
  marker?: number;
  highlight?: boolean;
  /** Linhas do tooltip. */
  tip: string[];
}

/** Barras verticais de uma série, com marcador opcional no mesmo eixo. */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chart">
      <div class="legend" aria-hidden="true">
        <span><i class="sw bar"></i>{{ valueLabel() }}</span>
        @if (hasMarker()) {
          <span><i class="sw mark"></i>{{ markerLabel() }}</span>
        }
      </div>
      <div class="plot" role="list">
        @for (b of bars(); track b.key) {
          <button
            type="button"
            class="col"
            role="listitem"
            [class.on]="active() === b.key"
            [attr.aria-label]="b.label + ': ' + b.tip.join(', ')"
            (pointerenter)="active.set(b.key)"
            (pointerleave)="active.set(null)"
            (focus)="active.set(b.key)"
            (blur)="active.set(null)"
            (click)="active.set(active() === b.key ? null : b.key)"
          >
            <span class="area">
              <span class="bar" [class.hl]="b.highlight" [style.height.%]="b.h"></span>
              @if (b.m !== null) {
                <span class="marker" [style.bottom.%]="b.m"></span>
              }
            </span>
            <span class="x" [class.hl]="b.highlight">{{ b.label }}</span>
          </button>
        }
      </div>
      <div class="tip" aria-live="polite">
        @if (activeBar(); as b) {
          <strong>{{ b.label }}</strong>
          @for (t of b.tip; track $index) {
            <span>{{ t }}</span>
          }
        } @else {
          <span class="muted">Toque numa barra para ver os valores. Maior valor: {{ maxText() }}</span>
        }
      </div>
    </div>
  `,
  styles: `
    .legend {
      display: flex;
      gap: 16px;
      font-size: 0.82rem;
      color: var(--ink-2);
      margin-bottom: 10px;
      span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
    }
    .sw {
      display: inline-block;
    }
    .sw.bar {
      width: 10px;
      height: 12px;
      border-radius: 3px 3px 0 0;
      background: var(--butter-deep);
    }
    .sw.mark {
      width: 14px;
      height: 0;
      border-top: 2px dashed var(--ink);
    }
    .plot {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: 1fr;
      gap: 6px;
      height: 170px;
      border-bottom: 1px solid var(--line-strong);
    }
    .col {
      display: grid;
      grid-template-rows: 1fr auto;
      border: 0;
      padding: 0;
      background: transparent;
      border-radius: 8px;
      min-width: 0;
    }
    .col.on .area {
      background: var(--surface-2);
    }
    .area {
      position: relative;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      border-radius: 8px 8px 0 0;
    }
    .bar {
      width: min(28px, 62%);
      min-height: 2px;
      border-radius: 4px 4px 0 0;
      background: color-mix(in srgb, var(--butter-deep) 55%, var(--surface));
    }
    .bar.hl {
      background: var(--butter-deep);
    }
    .marker {
      position: absolute;
      left: 12%;
      right: 12%;
      border-top: 2px dashed var(--ink);
    }
    .x {
      font-size: 0.78rem;
      color: var(--muted);
      padding: 6px 0 2px;
      transform: translateY(100%);
      margin-top: -2px;
    }
    .x.hl {
      color: var(--ink);
      font-weight: 700;
    }
    .tip {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 14px;
      min-height: 44px;
      margin-top: 30px;
      font-size: 0.88rem;
      align-items: baseline;
    }
  `,
})
export class BarChart {
  readonly items = input.required<BarItem[]>();
  readonly valueLabel = input('Gastos');
  readonly markerLabel = input('Renda');
  protected readonly active = signal<string | null>(null);

  protected readonly max = computed(() =>
    Math.max(1, ...this.items().map((i) => Math.max(i.value, i.marker ?? 0))),
  );
  protected readonly hasMarker = computed(() => this.items().some((i) => (i.marker ?? 0) > 0));
  protected readonly bars = computed(() =>
    this.items().map((i) => ({
      ...i,
      h: (i.value / this.max()) * 100,
      m: i.marker ? (i.marker / this.max()) * 100 : null,
    })),
  );
  protected readonly activeBar = computed(() => this.items().find((i) => i.key === this.active()) ?? null);
  protected readonly maxText = computed(() => {
    const top = [...this.items()].sort((a, b) => b.value - a.value)[0];
    return top ? `${top.label}, ${formatBRL(top.value)}` : '—';
  });
}
