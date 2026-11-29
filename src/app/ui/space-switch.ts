import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FinanceStateService } from '../core/data/finance-state.service';
import type { SpaceId } from '../core/models';
import { Icon } from './icon';

/** Troca entre o Pessoal e o Negócio. Só aparece quando o Negócio está ligado. */
@Component({
  selector: 'app-space-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '[class.dark]': 'dark()', '[class.hidden]': '!state.business().enabled' },
  template: `
    @if (state.business().enabled) {
      <div class="switch" role="group" aria-label="Espaço">
        <button type="button" [attr.aria-pressed]="state.space() === 'pessoal'" (click)="go('pessoal')">
          <app-icon name="user" [size]="16" />
          <span>Pessoal</span>
        </button>
        <button type="button" [attr.aria-pressed]="state.space() === 'negocio'" (click)="go('negocio')">
          <app-icon name="briefcase" [size]="16" />
          <span class="name">{{ state.business().name }}</span>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    :host(.hidden) {
      display: none;
    }
    .switch {
      display: inline-grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, auto);
      gap: 2px;
      max-width: 100%;
      padding: 3px;
      border-radius: 999px;
      background: var(--surface-2);
      border: 1px solid var(--line);
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      min-height: 36px;
      padding: 0 14px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--muted);
      font: inherit;
      font-size: 0.88rem;
      font-weight: 650;
      cursor: pointer;

      &[aria-pressed='true'] {
        background: var(--butter);
        color: var(--butter-ink);
      }
    }
    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 14ch;
    }
    /* Barra lateral do computador: um embaixo do outro, com o nome inteiro. */
    :host(.dark) .switch {
      display: grid;
      grid-auto-flow: row;
      width: 100%;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.1);
    }
    :host(.dark) button {
      color: var(--nav-muted);
      justify-content: flex-start;
      border-radius: 10px;
      padding: 0 12px;
      &[aria-pressed='true'] {
        color: var(--butter-ink);
      }
    }
    :host(.dark) .name {
      max-width: none;
    }
  `,
})
export class SpaceSwitch {
  protected state = inject(FinanceStateService);
  /** Versão para a barra lateral escura. */
  readonly dark = input(false);

  protected go(space: SpaceId) {
    this.state.setSpace(space);
  }
}
