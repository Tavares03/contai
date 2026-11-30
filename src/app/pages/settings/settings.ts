import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/data/auth.service';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { currentMonth } from '../../core/dates';
import { incomeForMonth } from '../../core/finance/incomes';
import { ThemeService, type ThemePref } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { Icon, type IconName } from '../../ui/icon';
import { BrlPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';
import { Mascot } from '../../ui/mascot/mascot';
import { MASCOT_NAME } from '../../ui/mascot/pipo';
import { MascotService } from '../../core/mascot.service';
import { SpaceSwitch } from '../../ui/space-switch';

@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, RouterLink, Icon, Mascot, SpaceSwitch],
  template: `
    <div class="page narrow">
      <app-page-head title="Ajustes" />

      <a routerLink="/ajustes/mascote" class="mascot-card">
        <app-mascot class="mascot-mini" [emotion]="mascot.emotion()" [look]="state.displayLook()" [metal]="mascot.metal()" />
        <span class="mi-text">
          <strong>{{ mascotName }}</strong>
          <span>Escolha o visual e veja como ele reage ao seu mês</span>
        </span>
        <app-icon name="chevron-right" [size]="18" />
      </a>

      <app-space-switch class="space" />
      @if (state.isBusiness()) {
        <p class="muted small scope">Ajustes de <strong>{{ state.currentBusiness()?.name }}</strong>. Para os do Pessoal, troque acima.</p>
      }

      <ul class="menu">
        @for (i of items(); track i.path) {
          <li>
            <a [routerLink]="i.path" class="menu-item">
              <span class="mi-ico"><app-icon [name]="i.icon" /></span>
              <span class="mi-text">
                <strong>{{ i.title }}</strong>
                <span>{{ i.sub }}</span>
              </span>
              <app-icon name="chevron-right" [size]="18" />
            </a>
          </li>
        }
      </ul>

      <section class="section">
        <div class="section-title"><h2>Extrato e negócio</h2></div>
        <ul class="menu">
          @for (i of extras(); track i.path) {
            <li>
              <a [routerLink]="i.path" class="menu-item">
                <span class="mi-ico"><app-icon [name]="i.icon" /></span>
                <span class="mi-text">
                  <strong>{{ i.title }}</strong>
                  <span>{{ i.sub }}</span>
                </span>
                <app-icon name="chevron-right" [size]="18" />
              </a>
            </li>
          }
        </ul>
      </section>

      <section class="section">
        <div class="section-title"><h2>Aparência</h2></div>
        <div class="segmented" role="group" aria-label="Tema">
          @for (t of themes; track t.id) {
            <button type="button" [attr.aria-pressed]="theme.pref() === t.id" (click)="theme.set(t.id)">
              <app-icon [name]="t.icon" [size]="18" /> {{ t.label }}
            </button>
          }
        </div>
      </section>

      <section class="section">
        <div class="section-title"><h2>Conta e dados</h2></div>
        @if (auth.mode === 'cloud') {
          <div class="panel account">
            <app-icon name="cloud" />
            <div>
              <strong>Guardado na nuvem</strong>
              <p class="muted">{{ auth.user()?.email ?? auth.user()?.name ?? 'Conta conectada' }}</p>
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-block" (click)="signOut()">
            <app-icon name="logout" [size]="18" /> Sair da conta
          </button>
        } @else {
          <div class="panel account">
            <app-icon name="cloud-off" />
            <div>
              <strong>Dados só neste aparelho</strong>
              <p class="muted">
                Para não perder nada se trocar de celular, configure o Firebase (passo a passo no README do projeto) ou
                faça backups.
              </p>
            </div>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .narrow {
      max-width: 680px;
    }
    .space {
      margin-bottom: 12px;
    }
    .scope {
      margin: -4px 0 12px;
    }
    .mascot-card {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 16px;
      padding: 10px 16px 10px 10px;
      border-radius: var(--radius-lg);
      background: var(--butter);
      color: var(--butter-ink);
      text-decoration: none;
      .mi-text span {
        color: var(--butter-ink);
        opacity: 0.8;
      }
    }
    .mascot-mini {
      width: 64px;
      flex: none;
    }
    .menu {
      list-style: none;
      margin: 0;
      padding: 0;
      border: 1px solid var(--line);
      border-radius: var(--radius-lg);
      overflow: hidden;
    }
    .menu li + li {
      border-top: 1px solid var(--line);
    }
    .menu-item {
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: 68px;
      padding: 10px 16px;
      text-decoration: none;
      color: inherit;
      background: var(--surface);
      &:hover {
        background: var(--surface-2);
      }
    }
    .mi-ico {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: var(--butter);
      color: var(--butter-ink);
    }
    .mi-text {
      flex: 1;
      display: grid;
      min-width: 0;
      span {
        font-size: 0.85rem;
        color: var(--muted);
      }
    }
    .segmented button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .account {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      margin-bottom: 12px;
      p {
        font-size: 0.88rem;
        margin-top: 2px;
      }
    }
  `,
})
export class SettingsPage {
  protected auth = inject(AuthService);
  protected theme = inject(ThemeService);
  protected state = inject(FinanceStateService);
  protected mascot = inject(MascotService);
  protected readonly mascotName = MASCOT_NAME;
  private router = inject(Router);
  private toast = inject(ToastService);

  protected readonly themes: { id: ThemePref; label: string; icon: IconName }[] = [
    { id: 'auto', label: 'Automático', icon: 'monitor' },
    { id: 'light', label: 'Claro', icon: 'sun' },
    { id: 'dark', label: 'Escuro', icon: 'moon' },
  ];

  private readonly income = computed(() => incomeForMonth(this.state.data().incomes, currentMonth()).total);
  private brl = new BrlPipe();

  protected readonly items = computed<{ path: string; title: string; sub: string; icon: IconName }[]>(() => {
    const cards = this.state.activeCards().length;
    const goals = this.state.goals();
    const nGoals =
      Object.values(goals.categoryLimits).filter((v) => v > 0).length +
      Object.values(goals.cardLimitPct).filter((v) => v > 0).length +
      (goals.savingsPct ? 1 : 0);
    const biz = this.state.isBusiness();
    const fixed = this.state.recurring().filter((r) => !r.endMonth || r.endMonth >= currentMonth()).length;
    return [
      {
        path: '/ajustes/rendas',
        title: biz ? 'Receitas do mês' : 'Rendas',
        sub: biz
          ? 'Contratos e entradas por mês (as vendas do dia ficam em Vendas)'
          : this.income()
            ? `${this.brl.transform(this.income())} neste mês`
            : 'Salário e dinheiro extra',
        icon: 'wallet',
      },
      {
        path: '/ajustes/fixos',
        title: this.state.words().fixedPlural,
        sub: fixed
          ? `${fixed} ${fixed === 1 ? 'entra' : 'entram'} sozinho${fixed === 1 ? '' : 's'} todo mês`
          : biz
            ? 'Aluguel, luz, assinaturas: entram sozinhos todo mês'
            : 'Aluguel, internet, streaming: entram sozinhos todo mês',
        icon: 'repeat',
      },
      {
        path: '/ajustes/cartoes',
        title: 'Cartões',
        sub: cards ? `${cards} ${cards === 1 ? 'cartão' : 'cartões'}` : 'Limite, fechamento e vencimento',
        icon: 'card',
      },
      {
        path: '/ajustes/categorias',
        title: 'Categorias',
        sub: `${this.state.activeCategories().length} categorias`,
        icon: 'tags',
      },
      {
        path: '/ajustes/metas',
        title: 'Metas',
        sub: nGoals ? `${nGoals} ${nGoals === 1 ? 'meta ativa' : 'metas ativas'}` : 'Tetos de gasto e quanto guardar',
        icon: 'target',
      },
      { path: '/ajustes/backup', title: 'Backup', sub: 'Baixar ou importar seus dados', icon: 'download' },
    ];
  });

  protected readonly extras = computed<{ path: string; title: string; sub: string; icon: IconName }[]>(() => {
    const rules = this.state.rules().length;
    const pending = this.state.pendingExpenses().length;
    const businesses = this.state.businesses();
    const cur = this.state.currentBusiness();
    return [
      { path: '/importar', title: 'Importar extrato', sub: 'Arquivo OFX ou CSV do banco ou do cartão', icon: 'file-up' },
      {
        path: pending ? '/pendentes' : '/ajustes/nomes',
        title: pending ? 'Pendentes de categoria' : 'Nomes do extrato',
        sub: pending
          ? `${pending} esperando categoria`
          : rules
            ? `${rules} ${rules === 1 ? 'nome lembrado' : 'nomes lembrados'}`
            : 'Nomes que o app já sabe categorizar',
        icon: pending ? 'help' : 'bookmark',
      },
      ...(pending ? [{ path: '/ajustes/nomes', title: 'Nomes do extrato', sub: rules ? `${rules} ${rules === 1 ? 'nome lembrado' : 'nomes lembrados'}` : 'Nomes que o app já sabe categorizar', icon: 'bookmark' as IconName }] : []),
      ...(cur
        ? [
            {
              path: `/ajustes/negocio/${cur.id}`,
              title: `${cur.icon} ${cur.name}`,
              sub: cur.brands.some((x) => !x.archived)
                ? `Marcas: ${cur.brands
                    .filter((x) => !x.archived)
                    .map((x) => x.name)
                    .join(', ')}`
                : 'Nome, ícone e marcas deste negócio',
              icon: 'tags' as IconName,
            },
          ]
        : []),
      {
        path: businesses.length ? '/ajustes/negocios' : '/ajustes/negocio/novo',
        title: businesses.length ? 'Negócios' : 'Tenho um negócio',
        sub: businesses.length
          ? `${businesses.length} ${businesses.length === 1 ? 'negócio' : 'negócios'} · criar, ordenar e arquivar`
          : 'Separe vendas, custos e lucro da sua empresa',
        icon: 'briefcase',
      },
    ];
  });

  protected async signOut() {
    try {
      await this.auth.signOut();
      this.router.navigateByUrl('/entrar');
    } catch (e) {
      this.toast.show((e as Error).message, 'erro');
    }
  }
}
