import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { BUSINESS_TEMPLATES } from '../../core/data/defaults';
import type { Business } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { PageHead } from '../../ui/page-head';

/** Lista de negócios: abrir, reordenar, criar e restaurar arquivados. */
@Component({
  selector: 'app-businesses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, RouterLink],
  styleUrl: './settings-shared.scss',
  template: `
    <div class="page narrow">
      <app-page-head title="Negócios" [back]="true" />

      <p class="intro">
        Negócios em lugares diferentes ficam separados aqui, cada um com cartões, categorias e relatório próprios. Marcas que
        saem do mesmo lugar ficam <strong>dentro</strong> de um negócio.
      </p>

      <div class="add-row">
        <a class="btn btn-primary" routerLink="/ajustes/negocio/novo"><app-icon name="plus" [size]="18" /> Novo negócio</a>
        @if (state.businesses().length > 1) {
          <a class="btn btn-ghost" routerLink="/negocios"><app-icon name="bars" [size]="18" /> Visão geral</a>
        }
      </div>

      <section class="section">
        @if (state.businesses().length) {
          <ul class="rows">
            @for (b of state.businesses(); track b.id; let i = $index, last = $last) {
              <li class="row biz">
                <a class="biz-link" [routerLink]="['/ajustes/negocio', b.id]">
                  <span class="avatar" [style.background]="tint(theme.paint(b.color), 35)" aria-hidden="true">{{ b.icon }}</span>
                  <span class="lb-info">
                    <strong>{{ b.name }}</strong>
                    <span>{{ sub(b) }}</span>
                  </span>
                </a>
                @if (state.businesses().length > 1) {
                  <span class="order">
                    <button type="button" class="icon-btn" [disabled]="i === 0" (click)="state.moveBusiness(b.id, -1)" [attr.aria-label]="'Subir ' + b.name">
                      <app-icon name="chevron-up" [size]="18" />
                    </button>
                    <button type="button" class="icon-btn" [disabled]="last" (click)="state.moveBusiness(b.id, 1)" [attr.aria-label]="'Descer ' + b.name">
                      <app-icon name="chevron-down" [size]="18" />
                    </button>
                  </span>
                }
                <app-icon class="chev" name="chevron-right" [size]="18" />
              </li>
            }
          </ul>
        } @else {
          <p class="muted">Nenhum negócio ainda. Crie o primeiro para separar vendas, custos e lucro do seu dinheiro pessoal.</p>
        }
      </section>

      @if (archived().length) {
        <section class="section archived">
          <div class="section-title"><h2>Arquivados</h2></div>
          <ul class="rows">
            @for (b of archived(); track b.id) {
              <li class="row biz">
                <a class="biz-link" [routerLink]="['/ajustes/negocio', b.id]">
                  <span class="avatar" [style.background]="tint(theme.paint(b.color), 20)" aria-hidden="true">{{ b.icon }}</span>
                  <span class="lb-info">
                    <strong>{{ b.name }}</strong>
                    <span>Arquivado · nada foi apagado</span>
                  </span>
                </a>
                <button type="button" class="btn btn-ghost small-btn" (click)="state.restoreBusiness(b.id)">Restaurar</button>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    .biz {
      gap: 8px;
    }
    .biz-link {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
      color: inherit;
      text-decoration: none;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      flex: none;
      border-radius: 14px;
      font-size: 1.35rem;
    }
    .order {
      display: flex;
    }
    .order .icon-btn {
      width: 36px;
      height: 36px;
    }
    .chev {
      color: var(--muted);
    }
    .small-btn {
      min-height: 36px;
      padding: 0 12px;
    }
  `,
})
export class BusinessesPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  protected readonly tint = tint;
  protected readonly archived = computed(() => this.state.allBusinesses().filter((b) => b.archived));

  protected sub(b: Business): string {
    const brands = b.brands.filter((x) => !x.archived).length;
    const parts = [BUSINESS_TEMPLATES[b.template]?.label ?? 'Geral'];
    parts.push(brands ? `${brands} ${brands === 1 ? 'marca' : 'marcas'}` : 'sem marcas');
    if (this.state.space() === b.id) parts.push('aberto agora');
    return parts.join(' · ');
  }
}
