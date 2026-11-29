import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../core/data/finance-state.service';
import { ALL_BRANDS, GENERAL, type BrandFilter as Filter } from '../core/finance/brands';
import { ThemeService } from '../core/theme.service';
import { Icon } from './icon';

/**
 * Filtro de marca do negócio ativo: Todas, cada marca e Gerais (custos sem marca).
 * Some quando o espaço não é um negócio ou o negócio não tem marcas.
 */
@Component({
  selector: 'app-brand-filter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  host: { '[class.hidden]': '!visible()' },
  template: `
    @if (visible()) {
      <div class="row" role="group" aria-label="Filtrar por marca">
        <button type="button" class="pill" [attr.aria-pressed]="state.brandFilter() === all" (click)="set(all)">Todas</button>
        @for (b of state.brands(); track b.id) {
          <button
            type="button"
            class="pill"
            [attr.aria-pressed]="state.brandFilter() === b.id"
            [style.--c]="theme.paint(b.color)"
            (click)="set(b.id)"
          >
            <i class="dot" aria-hidden="true"></i>{{ b.name }}
          </button>
        }
        <button type="button" class="pill general" [attr.aria-pressed]="state.brandFilter() === general" (click)="set(general)">
          Gerais
        </button>
        @if (manage()) {
          <a class="pill add" [routerLink]="['/ajustes/negocio', state.space()]" aria-label="Editar marcas">
            <app-icon name="edit" [size]="14" />
          </a>
        }
      </div>
      @if (note() && hint(); as h) {
        <p class="note">{{ h }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      margin-bottom: 12px;
    }
    :host(.hidden) {
      display: none;
    }
    .row {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding: 2px 2px 4px;
      margin: 0 -2px;
      scrollbar-width: none;
      &::-webkit-scrollbar {
        display: none;
      }
    }
    .pill {
      --c: var(--ink);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex: none;
      min-height: 34px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--surface);
      color: var(--ink-2);
      font: inherit;
      font-size: 0.85rem;
      font-weight: 650;
      text-decoration: none;
      cursor: pointer;
      &[aria-pressed='true'] {
        border-color: var(--c);
        background: color-mix(in srgb, var(--c) 14%, var(--surface));
        color: var(--ink);
        box-shadow: inset 0 0 0 1px var(--c);
      }
    }
    .general {
      --c: var(--muted);
      border-style: dashed;
    }
    .add {
      color: var(--muted);
      padding: 0 10px;
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      background: var(--c);
    }
    .note {
      margin-top: 4px;
      font-size: 0.8rem;
      color: var(--muted);
    }
  `,
})
export class BrandFilter {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  /** Mostra a frase que explica o filtro ativo (Início e Relatório). */
  readonly note = input(false);
  /** Mostra o atalho para editar as marcas. */
  readonly manage = input(true);
  protected readonly all = ALL_BRANDS;
  protected readonly general = GENERAL;

  protected readonly visible = computed(() => this.state.isBusiness() && this.state.brands().length > 0);

  protected readonly hint = computed(() => {
    const f = this.state.brandFilter();
    if (f === ALL_BRANDS) return null;
    if (f === GENERAL) return 'Custos sem marca (aluguel, contador…). No resultado de cada marca, eles entram divididos pelo que cada uma vendeu.';
    const b = this.state.activeBrand();
    return b ? `Só ${b.name}. A parte dela nos custos gerais entra no lucro, dividida pelo que cada marca vendeu.` : null;
  });

  protected set(f: Filter) {
    this.state.setBrandFilter(f);
  }
}
