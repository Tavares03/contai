import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { shortDate } from '../../core/dates';
import { ruleMatches } from '../../core/import/categorize';
import type { Expense } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { byId, categoryFrom, METHOD_LABEL, tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { BrlPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';

/** Gastos do extrato sem categoria: escolher a categoria e, se quiser, lembrar o nome. */
@Component({
  selector: 'app-pending',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, BrlPipe, RouterLink],
  template: `
    <div class="page narrow">
      <app-page-head title="Pendentes" [back]="true" />

      @if (items().length) {
        <p class="intro">
          {{ items().length }} {{ items().length === 1 ? words().expense + ' veio' : words().expenses + ' vieram' }} do extrato sem
          categoria e já {{ items().length === 1 ? 'conta' : 'contam' }} nos totais como "Pendente". Escolha a categoria e diga se
          o app deve lembrar o nome para as próximas importações.
        </p>

        <ul class="list">
          @for (e of items(); track e.id) {
            <li class="panel item" [class.open]="chosen()[e.id]">
              <div class="top">
                <span class="info">
                  <strong class="title">{{ e.description }}</strong>
                  <span class="sub">{{ shortDate(e.date) }} · {{ how(e) }}{{ e.installments > 1 ? ' · ' + e.installments + 'x' : '' }}</span>
                  @if (e.bankText && e.bankText !== e.description) {
                    <span class="bank">No extrato: {{ e.bankText }}</span>
                  }
                </span>
                <strong class="num amt">{{ e.amount | brl }}</strong>
              </div>

              <div class="cats" role="group" [attr.aria-label]="'Categoria de ' + e.description">
                @for (c of state.activeCategories(); track c.id) {
                  <button
                    type="button"
                    class="cat"
                    [attr.aria-pressed]="chosen()[e.id] === c.id"
                    [style.--c]="theme.paint(c.color)"
                    (click)="choose(e, c.id)"
                  >
                    <span class="cat-ico" [style.background]="tint(theme.paint(c.color), 22)" aria-hidden="true">{{ c.icon }}</span>
                    <span>{{ c.name }}</span>
                  </button>
                }
              </div>

              @if (chosen()[e.id]; as catId) {
                <div class="ask">
                  @if (e.importKey) {
                    <p>
                      Sempre que aparecer <strong class="key">{{ e.importKey }}</strong> no extrato, usar
                      <strong>{{ cat(catId).icon }} {{ cat(catId).name }}</strong>?
                      @if (same(e) > 0) {
                        <span class="muted">Tem mais {{ same(e) }} {{ same(e) === 1 ? 'pendente igual' : 'pendentes iguais' }}, que já entram junto.</span>
                      }
                    </p>
                    <label class="field name">
                      <span>Nome no app (opcional)</span>
                      <input
                        class="input"
                        maxlength="60"
                        placeholder="Ex.: Estacionamento"
                        [value]="names()[e.id] ?? ''"
                        (input)="setName(e.id, $any($event.target).value)"
                      />
                    </label>
                    <div class="actions">
                      <button type="button" class="btn btn-dark" (click)="save(e, true)"><app-icon name="bookmark" [size]="18" /> Sim, lembrar</button>
                      <button type="button" class="btn btn-ghost" (click)="save(e, false)">Só desta vez</button>
                    </div>
                  } @else {
                    <label class="field name">
                      <span>Nome no app (opcional)</span>
                      <input class="input" maxlength="60" [value]="names()[e.id] ?? ''" (input)="setName(e.id, $any($event.target).value)" />
                    </label>
                    <div class="actions">
                      <button type="button" class="btn btn-dark" (click)="save(e, false)">Salvar</button>
                    </div>
                  }
                </div>
              }
              <a class="edit" [routerLink]="['/gastos', e.id]">Abrir o lançamento</a>
            </li>
          }
        </ul>
      } @else {
        <div class="empty">
          <h3>Nada pendente</h3>
          <p>Todos os {{ words().expenses }} do extrato já têm categoria.</p>
          <a class="btn btn-primary" routerLink="/importar"><app-icon name="file-up" [size]="20" /> Importar extrato</a>
        </div>
      }
    </div>
  `,
  styles: `
    .narrow {
      max-width: 720px;
    }
    .intro {
      color: var(--ink-2);
      font-size: 0.95rem;
      margin-bottom: 16px;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
    }
    .item {
      display: grid;
      gap: 12px;
      &.open {
        border-color: var(--butter-deep);
      }
    }
    .top {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .info {
      flex: 1;
      display: grid;
      gap: 2px;
      min-width: 0;
    }
    .title {
      word-break: break-word;
    }
    .sub,
    .bank {
      font-size: 0.82rem;
      color: var(--muted);
    }
    .bank {
      font-family: ui-monospace, 'SF Mono', Menlo, monospace;
      font-size: 0.76rem;
      word-break: break-all;
    }
    .amt {
      white-space: nowrap;
    }
    .cats {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 4px;
      margin: 0 -4px;
      padding-left: 4px;
      scrollbar-width: thin;
    }
    .cat {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex: none;
      min-height: 40px;
      padding: 0 12px 0 6px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--surface);
      color: var(--ink);
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
      &[aria-pressed='true'] {
        border-color: var(--c);
        box-shadow: inset 0 0 0 1px var(--c);
        background: color-mix(in srgb, var(--c) 12%, var(--surface));
      }
    }
    .cat-ico {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 999px;
      font-size: 0.95rem;
    }
    .ask {
      display: grid;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
      p {
        font-size: 0.93rem;
      }
      .muted {
        display: block;
        margin-top: 4px;
        font-size: 0.85rem;
      }
    }
    .key {
      font-family: ui-monospace, 'SF Mono', Menlo, monospace;
      font-size: 0.86rem;
      word-break: break-word;
    }
    .name {
      display: grid;
      gap: 4px;
      margin: 0;
      span {
        font-size: 0.85rem;
        font-weight: 600;
      }
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      .btn {
        flex: 1 1 140px;
        white-space: nowrap;
      }
    }
    .edit {
      justify-self: start;
      font-size: 0.82rem;
      color: var(--muted);
    }
  `,
})
export class PendingPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  protected readonly tint = tint;
  protected readonly shortDate = shortDate;
  protected readonly words = this.state.words;

  protected readonly chosen = signal<Record<string, string>>({});
  protected readonly names = signal<Record<string, string>>({});
  protected readonly items = computed(() => this.state.pendingExpenses());

  private readonly cats = computed(() => byId(this.state.categories()));
  protected cat(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected how(e: Expense) {
    const card = e.cardId ? this.state.cards().find((c) => c.id === e.cardId)?.name : null;
    return card ? `${METHOD_LABEL[e.method]} ${card}` : METHOD_LABEL[e.method];
  }

  /** Outros pendentes com o mesmo nome do extrato. */
  protected same(e: Expense) {
    const key = e.importKey;
    if (!key) return 0;
    return this.items().filter((x) => x.id !== e.id && x.importKey && ruleMatches(key, x.importKey)).length;
  }

  protected choose(e: Expense, categoryId: string) {
    this.chosen.update((m) => ({ ...m, [e.id]: categoryId }));
  }

  protected setName(id: string, v: string) {
    this.names.update((m) => ({ ...m, [id]: v }));
  }

  protected save(e: Expense, remember: boolean) {
    const categoryId = this.chosen()[e.id];
    if (!categoryId) return;
    const name = this.names()[e.id]?.trim() || null;
    if (remember && e.importKey) {
      const n = this.state.saveRule(e.importKey, categoryId, name);
      this.toast.show(n > 1 ? `Nome lembrado · ${n} pendentes organizados` : 'Nome lembrado para as próximas importações');
    } else {
      this.state.resolvePending(e.id, categoryId, name);
      this.toast.show('Categoria salva');
    }
    this.chosen.update(({ [e.id]: _, ...rest }) => rest);
  }
}
