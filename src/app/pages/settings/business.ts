import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { PageHead } from '../../ui/page-head';

/** Ligar, nomear e desligar o espaço do Negócio. */
@Component({
  selector: 'app-business',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon],
  styleUrl: './settings-shared.scss',
  template: `
    <div class="page narrow">
      <app-page-head title="Negócio" [back]="true" />

      @if (!state.business().enabled) {
        <section class="panel hero">
          <span class="hero-ico" aria-hidden="true"><app-icon name="briefcase" [size]="28" /></span>
          <h2>Separe o dinheiro do seu negócio</h2>
          <p>
            Tem uma empresa, um CNPJ ou um trabalho por conta própria? Ligue o Negócio e o Contaí ganha um segundo espaço,
            com cartões, categorias e relatório próprios.
          </p>
          <ul class="perks">
            <li><app-icon name="store" [size]="18" /> <span><strong>Vendas</strong> por dia ou por nota, com média diária e melhor dia.</span></li>
            <li><app-icon name="repeat" [size]="18" /> <span><strong>Custos fixos</strong> (aluguel, luz, assinaturas) que entram sozinhos.</span></li>
            <li><app-icon name="trend-up" [size]="18" /> <span><strong>Lucro do mês</strong> comparado com os meses anteriores.</span></li>
            <li><app-icon name="user" [size]="18" /> <span>O que você <strong>retira</strong> para você vira renda no Pessoal.</span></li>
          </ul>
        </section>
      }

      <form class="panel form" (submit)="$event.preventDefault(); save()" novalidate>
        <div class="field">
          <label for="biz-name">Nome do negócio</label>
          <input
            id="biz-name"
            class="input"
            maxlength="30"
            placeholder="Ex.: Hamburgueria, Freelas, Loja"
            [value]="name()"
            (input)="name.set($any($event.target).value)"
          />
          <span class="hint">Aparece no seletor Pessoal | Negócio.</span>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-dark">
            {{ state.business().enabled ? 'Salvar nome' : 'Ligar o Negócio' }}
          </button>
        </div>
      </form>

      @if (state.business().enabled) {
        <section class="section">
          <div class="section-title"><h2>Como funciona</h2></div>
          <ul class="perks plain">
            <li>Use o seletor <strong>Pessoal | {{ state.business().name }}</strong> no topo do Início para trocar de espaço.</li>
            <li>
              Lance o que você tira para você como <strong>custo</strong> na categoria
              <strong>Retirada (pró-labore)</strong>: ela não conta como custo do negócio e entra como renda no Pessoal.
            </li>
            <li>Lucro = tudo o que entrou − saídas do mês (custos à vista + faturas que vencem no mês).</li>
          </ul>
        </section>

        <button type="button" class="btn btn-ghost btn-block" (click)="disable()">Desligar o Negócio</button>
        <p class="muted small center">Os dados do negócio continuam guardados e voltam se você ligar de novo.</p>
      }
    </div>
  `,
  styles: `
    .hero {
      display: grid;
      gap: 8px;
      margin-bottom: 16px;
      h2 {
        font-size: 1.2rem;
      }
      p {
        color: var(--ink-2);
      }
    }
    .hero-ico {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      border-radius: 16px;
      background: var(--butter);
      color: var(--butter-ink);
    }
    .perks {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: grid;
      gap: 10px;
      li {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        font-size: 0.93rem;
      }
      app-icon {
        margin-top: 2px;
        color: var(--muted);
      }
    }
    .perks.plain li {
      display: list-item;
      margin-left: 18px;
      list-style: disc;
    }
    .center {
      text-align: center;
      margin-top: 8px;
    }
  `,
})
export class BusinessPage {
  protected state = inject(FinanceStateService);
  private toast = inject(ToastService);
  private router = inject(Router);
  protected readonly name = signal('');
  private filled = false;

  constructor() {
    effect(() => {
      const b = this.state.business();
      if (this.filled || !this.state.ready()) return;
      this.filled = true;
      this.name.set(b.enabled ? b.name : '');
    });
  }

  protected save() {
    const name = this.name().trim();
    if (this.state.business().enabled) {
      this.state.renameBusiness(name);
      this.toast.show('Nome salvo');
      return;
    }
    this.state.enableBusiness(name);
    this.state.setSpace('negocio');
    this.toast.show('Negócio ligado! Troque entre Pessoal e o negócio no topo do Início.');
    this.router.navigateByUrl('/');
  }

  protected disable() {
    if (!confirm('Desligar o Negócio? O seletor some e o app volta a mostrar só o Pessoal. Nada é apagado.')) return;
    this.state.disableBusiness();
    this.toast.show('Negócio desligado');
  }
}
