import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './core/data/auth.service';
import { FinanceStateService } from './core/data/finance-state.service';
import { ThemeService } from './core/theme.service';
import { ToastService } from './core/toast.service';
import { Icon, type IconName } from './ui/icon';
import { Mascot } from './ui/mascot/mascot';
import { MascotService } from './core/mascot.service';
import { UpdateService } from './core/update.service';
import { SpaceSwitch } from './ui/space-switch';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  exact?: boolean;
}

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Mascot, SpaceSwitch],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly state = inject(FinanceStateService);
  protected readonly toast = inject(ToastService);
  // Inicializa o tema (escuta o modo escuro do sistema).
  protected readonly theme = inject(ThemeService);
  // Humor do mascote (também atualiza o ícone da aba).
  protected readonly mascot = inject(MascotService);
  // Atualiza o app instalado quando sai versão nova.
  protected readonly update = inject(UpdateService);

  protected readonly left = computed<NavItem[]>(() => [
    { path: '/', label: 'Início', icon: 'home', exact: true },
    { path: '/gastos', label: this.state.words().Expenses, icon: 'receipt' },
  ]);
  /** No Negócio, a aba Cartões dá lugar às Vendas (os cartões continuam no Início e em Ajustes). */
  protected readonly right = computed<NavItem[]>(() => [
    this.state.isBusiness()
      ? { path: '/vendas', label: 'Vendas', icon: 'store' }
      : { path: '/cartoes', label: 'Cartões', icon: 'card' },
    { path: '/relatorio', label: 'Relatório', icon: 'pie' },
  ]);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Telas de foco (login e formulário de gasto) escondem a navegação. */
  protected readonly showNav = computed(() => {
    const u = this.url();
    return !(u.startsWith('/entrar') || u.startsWith('/novo') || u.startsWith('/venda/') || /^\/gastos\/[^/]+/.test(u));
  });

  protected readonly loading = computed(() => {
    if (this.url().startsWith('/entrar')) return false;
    if (this.auth.mode === 'cloud') {
      const user = this.auth.user();
      if (user === undefined) return true;
      if (user === null) return false;
    }
    return !this.state.ready();
  });
  protected readonly slow = signal(false);

  constructor() {
    setTimeout(() => this.slow.set(true), 8000);
    // Pede ao navegador para não apagar os dados guardados no aparelho.
    navigator.storage?.persist?.().catch(() => undefined);
  }
}
