import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatBRL, formatPct } from '../core/money';

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  color: string;
}

const SIZE = 200;
const STROKE = 24;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const GAP = 2.5;

@Component({
  selector: 'app-donut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="donut" [attr.aria-label]="summary()" role="img">
      <svg [attr.viewBox]="'0 0 ' + size + ' ' + size" aria-hidden="true">
        <circle class="track" [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="r" [attr.stroke-width]="stroke" />
        @for (a of arcs(); track a.id) {
          <circle
            class="arc"
            [class.dim]="active() && active() !== a.id"
            [attr.cx]="size / 2"
            [attr.cy]="size / 2"
            [attr.r]="r"
            [attr.stroke]="a.color"
            [attr.stroke-width]="active() === a.id ? stroke + 6 : stroke"
            [attr.stroke-dasharray]="a.len + ' ' + (circ - a.len)"
            [attr.stroke-dashoffset]="-a.offset"
            (pointerenter)="active.set(a.id)"
            (pointerleave)="active.set(null)"
            (click)="toggle(a.id)"
          />
        }
      </svg>
      <figcaption class="center">
        @if (activeSeg(); as s) {
          <span class="c-label">{{ s.label }}</span>
          <strong class="c-value display-num">{{ fmt(s.value) }}</strong>
          <span class="c-sub">{{ pct(s.value) }} do total</span>
        } @else {
          <span class="c-label">{{ centerLabel() }}</span>
          <strong class="c-value display-num">{{ fmt(total()) }}</strong>
          @if (centerSub()) {
            <span class="c-sub">{{ centerSub() }}</span>
          }
        }
      </figcaption>
    </figure>
  `,
  styles: `
    .donut {
      position: relative;
      margin: 0;
      width: 100%;
      max-width: 240px;
      aspect-ratio: 1;
    }
    svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
      overflow: visible;
    }
    circle {
      fill: none;
    }
    .track {
      stroke: var(--surface-3);
    }
    .arc {
      cursor: pointer;
      transition:
        opacity 0.15s ease,
        stroke-width 0.15s ease;
    }
    .dim {
      opacity: 0.35;
    }
    .center {
      position: absolute;
      inset: 18%;
      display: grid;
      place-content: center;
      text-align: center;
      gap: 2px;
      pointer-events: none;
    }
    .c-label {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--muted);
    }
    .c-value {
      font-size: clamp(1.2rem, 5.5vw, 1.55rem);
      line-height: 1.1;
    }
    .c-sub {
      font-size: 0.78rem;
      color: var(--muted);
    }
  `,
})
export class DonutChart {
  readonly segments = input.required<DonutSegment[]>();
  readonly centerLabel = input('Total');
  readonly centerSub = input<string | null>(null);

  protected readonly size = SIZE;
  protected readonly stroke = STROKE;
  protected readonly r = R;
  protected readonly circ = C;
  protected readonly active = signal<string | null>(null);

  protected readonly total = computed(() => this.segments().reduce((s, x) => s + x.value, 0));
  protected readonly arcs = computed(() => {
    const total = this.total();
    if (!total) return [];
    const segs = this.segments().filter((s) => s.value > 0);
    const gap = segs.length > 1 ? GAP : 0;
    let offset = 0;
    return segs.map((s) => {
      const full = (s.value / total) * C;
      const arc = { id: s.id, color: s.color, len: Math.max(0.5, full - gap), offset };
      offset += full;
      return arc;
    });
  });
  protected readonly activeSeg = computed(() => this.segments().find((s) => s.id === this.active()) ?? null);
  protected readonly summary = computed(() =>
    this.segments()
      .map((s) => `${s.label}: ${formatBRL(s.value)}`)
      .join(', '),
  );

  protected toggle(id: string) {
    this.active.update((a) => (a === id ? null : id));
  }
  protected fmt(v: number) {
    return formatBRL(v);
  }
  protected pct(v: number) {
    return formatPct(this.total() ? (v / this.total()) * 100 : null);
  }
}
