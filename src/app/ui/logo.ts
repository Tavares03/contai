import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Marca do Contaí: a "fatia do mês" — uma pizza com uma fatia separada, sobre o amarelo manteiga. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 100 100" [attr.width]="size()" [attr.height]="size()" aria-hidden="true">
      <rect width="100" height="100" rx="22" fill="#F7E08A" />
      <path d="M68 54 A22 22 0 1 1 46 32" fill="none" stroke="#2B2114" stroke-width="13" />
      <path d="M54 24 A22 22 0 0 1 76 46" fill="none" stroke="#2B2114" stroke-width="13" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      line-height: 0;
    }
  `,
})
export class Logo {
  readonly size = input(28);
}
