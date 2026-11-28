import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Marca do Contaí: um "C" com o acento do "í", sobre o amarelo manteiga. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 64 64" [attr.width]="size()" [attr.height]="size()" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#F7E08A" />
      <path
        d="M41.6 27.4 A16 16 0 1 0 41.6 50.1"
        fill="none"
        stroke="#2B2114"
        stroke-width="9"
        stroke-linecap="round"
      />
      <path d="M44 19 L50 12" stroke="#2B2114" stroke-width="7" stroke-linecap="round" />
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
