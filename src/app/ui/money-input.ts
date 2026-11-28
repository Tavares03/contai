import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { digitsToCents, formatBRL } from '../core/money';

/** Campo de valor em reais: os dígitos preenchem da direita (1 → 0,01; 1234 → 12,34). */
@Component({
  selector: 'app-money-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="money" [class.big]="big()">
      <span class="cur" aria-hidden="true">R$</span>
      <input
        #el
        [id]="inputId()"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        enterkeyhint="done"
        [attr.aria-label]="ariaLabel()"
        [value]="text()"
        (input)="onInput(el)"
        (focus)="toEnd(el)"
        (click)="toEnd(el)"
      />
    </div>
  `,
  styles: `
    .money {
      display: flex;
      align-items: baseline;
      gap: 8px;
      min-height: 48px;
      padding: 6px 14px;
      border-radius: var(--radius-md);
      border: 1px solid var(--line-strong);
      background: var(--surface);
      &:focus-within {
        border-color: var(--butter-deep);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--butter) 55%, transparent);
      }
    }
    .cur {
      font-weight: 650;
      color: var(--muted);
    }
    input {
      flex: 1;
      min-width: 0;
      border: 0;
      background: transparent;
      outline: none;
      font-size: 1.1rem;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      padding: 6px 0;
    }
    .big {
      border: 0;
      background: transparent;
      padding: 0;
      box-shadow: none !important;
      .cur {
        font-family: var(--font-display);
        font-size: 1.6rem;
      }
      input {
        font-family: var(--font-display);
        font-size: clamp(2.4rem, 11vw, 3.4rem);
        font-weight: 700;
        letter-spacing: -0.02em;
      }
    }
  `,
})
export class MoneyInput {
  readonly value = model<number>(0);
  readonly big = input(false);
  readonly inputId = input<string | null>(null);
  readonly ariaLabel = input('Valor em reais');
  protected readonly text = computed(() => formatBRL(this.value()).replace(/^R\$\s?/, ''));

  protected onInput(el: HTMLInputElement) {
    this.value.set(digitsToCents(el.value));
    el.value = this.text();
    this.toEnd(el);
  }

  protected toEnd(el: HTMLInputElement) {
    const n = el.value.length;
    requestAnimationFrame(() => el.setSelectionRange(n, n));
  }
}
