import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { FinanceStateService } from '../core/data/finance-state.service';
import { currentMonth, monthName } from '../core/dates';
import { PESSOAL, type SpaceId } from '../core/models';
import { formatBRL } from '../core/money';
import { tint } from '../core/view';
import { Icon } from './icon';

interface SpaceItem {
  id: SpaceId;
  name: string;
  icon: string | null;
  color: string;
  sub: string;
  result: number;
  current: boolean;
}

/**
 * Troca entre o Pessoal e os negócios.
 * Com um negócio: duas opções lado a lado (um toque).
 * Com dois ou mais: um botão com o espaço atual que abre a lista de espaços.
 */
@Component({
  selector: 'app-space-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '[class.dark]': 'dark()', '[class.hidden]': '!state.hasBusiness()' },
  template: `
    @if (state.hasBusiness()) {
      @if (state.businesses().length === 1) {
        <div class="switch" role="group" aria-label="Espaço">
          <button type="button" [attr.aria-pressed]="!state.isBusiness()" (click)="go(pessoal)">
            <app-icon name="user" [size]="16" />
            <span>Pessoal</span>
          </button>
          @for (b of state.businesses(); track b.id) {
            <button type="button" [attr.aria-pressed]="state.space() === b.id" (click)="go(b.id)">
              <span class="emoji" aria-hidden="true">{{ b.icon }}</span>
              <span class="name">{{ b.name }}</span>
            </button>
          }
        </div>
      } @else {
        <button type="button" class="current" (click)="open()" aria-haspopup="dialog" [attr.aria-label]="'Espaço: ' + currentName() + '. Trocar'">
          <span class="avatar" [style.background]="avatarBg(currentColor())" aria-hidden="true">
            @if (state.currentBusiness(); as b) {
              {{ b.icon }}
            } @else {
              <app-icon name="user" [size]="16" />
            }
          </span>
          <span class="cur-text">
            <span class="cur-name">{{ currentName() }}</span>
            <span class="cur-sub">{{ state.businesses().length }} negócios · trocar</span>
          </span>
          <app-icon class="chev" name="chevron-down" [size]="18" />
        </button>
      }
    }

    <dialog #dlg class="sheet" (close)="isOpen.set(false)" (click)="backdrop($event)" aria-labelledby="space-title">
      <div class="sheet-body">
        <div class="grab" aria-hidden="true"></div>
        <header>
          <h2 id="space-title">Seus espaços</h2>
          <button type="button" class="icon-btn" (click)="close()" aria-label="Fechar"><app-icon name="close" [size]="20" /></button>
        </header>
        <p class="month">Resultado de {{ monthLabel }}</p>
        <ul class="list">
          @for (s of items(); track s.id) {
            <li>
              <button type="button" class="item" [class.on]="s.current" (click)="pick(s.id)">
                <span class="avatar big" [style.background]="avatarBg(s.color)" aria-hidden="true">
                  @if (s.icon) {
                    {{ s.icon }}
                  } @else {
                    <app-icon name="user" [size]="20" />
                  }
                </span>
                <span class="it-text">
                  <strong>{{ s.name }}</strong>
                  <span>{{ s.sub }}</span>
                </span>
                <span class="it-num num" [class.neg]="s.result < 0">{{ brl(s.result) }}</span>
                @if (s.current) {
                  <app-icon class="check" name="check" [size]="18" [stroke]="2.5" />
                }
              </button>
            </li>
          }
        </ul>
        <div class="links">
          <button type="button" (click)="goto('/negocios')"><app-icon name="bars" [size]="18" /> Visão geral dos negócios</button>
          <button type="button" (click)="goto('/ajustes/negocio/novo')"><app-icon name="plus" [size]="18" /> Novo negócio</button>
          <button type="button" (click)="goto('/ajustes/negocios')"><app-icon name="settings" [size]="18" /> Gerenciar negócios e marcas</button>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    :host(.hidden) {
      display: none;
    }

    /* ---------- Duas opções ---------- */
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
    .switch button {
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
    .emoji {
      font-size: 1rem;
      line-height: 1;
    }
    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 14ch;
    }

    /* ---------- Botão do espaço atual ---------- */
    .current {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      max-width: 100%;
      min-height: 46px;
      padding: 4px 12px 4px 4px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--surface-2);
      color: var(--ink);
      font: inherit;
      text-align: left;
      cursor: pointer;
      &:hover {
        border-color: var(--line-strong);
      }
    }
    .avatar {
      display: grid;
      place-items: center;
      flex: none;
      width: 36px;
      height: 36px;
      border-radius: 999px;
      font-size: 1.1rem;
      color: var(--ink);
      &.big {
        width: 44px;
        height: 44px;
        font-size: 1.35rem;
        border-radius: 14px;
      }
    }
    .cur-text {
      display: grid;
      min-width: 0;
      line-height: 1.2;
    }
    .cur-name {
      font-weight: 700;
      font-size: 0.95rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cur-sub {
      font-size: 0.75rem;
      color: var(--muted);
    }
    .chev {
      color: var(--muted);
    }

    /* ---------- Barra lateral do computador ---------- */
    :host(.dark) .switch {
      display: grid;
      grid-auto-flow: row;
      width: 100%;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.1);
    }
    :host(.dark) .switch button {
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
    :host(.dark) .current {
      display: flex;
      width: 100%;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.1);
      color: var(--nav-ink);
    }
    :host(.dark) .cur-sub,
    :host(.dark) .chev {
      color: var(--nav-muted);
    }

    /* ---------- Lista (folha de baixo no celular, janela no computador) ---------- */
    .sheet {
      width: 100%;
      max-width: 100%;
      max-height: 85dvh;
      margin: auto auto 0;
      padding: 0;
      border: 0;
      border-radius: 24px 24px 0 0;
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-float);
      &::backdrop {
        background: rgba(20, 14, 6, 0.45);
      }
      &[open] {
        animation: up 0.18s ease-out;
      }
    }
    @keyframes up {
      from {
        transform: translateY(24px);
        opacity: 0;
      }
    }
    .sheet-body {
      padding: 8px 16px calc(16px + var(--safe-bottom));
    }
    .grab {
      width: 40px;
      height: 4px;
      margin: 2px auto 8px;
      border-radius: 4px;
      background: var(--line-strong);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      h2 {
        font-size: 1.2rem;
      }
    }
    .month {
      font-size: 0.82rem;
      color: var(--muted);
      margin-bottom: 8px;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 4px;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      padding: 8px;
      border: 1px solid transparent;
      border-radius: 16px;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      &:hover {
        background: var(--surface-2);
      }
      &.on {
        background: var(--butter-pale);
        border-color: var(--butter-deep);
      }
    }
    .it-text {
      flex: 1;
      display: grid;
      min-width: 0;
      strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      span {
        font-size: 0.8rem;
        color: var(--muted);
      }
    }
    .it-num {
      font-weight: 700;
      white-space: nowrap;
      font-size: 0.92rem;
    }
    .check {
      color: var(--ink);
    }
    .links {
      display: grid;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--line);
      button {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 46px;
        padding: 0 8px;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--ink);
        font: inherit;
        font-weight: 600;
        font-size: 0.93rem;
        cursor: pointer;
        &:hover {
          background: var(--surface-2);
        }
      }
    }
    @media (min-width: 720px) {
      .sheet {
        width: 440px;
        margin: auto;
        border-radius: 24px;
      }
      .grab {
        display: none;
      }
    }
  `,
})
export class SpaceSwitch {
  protected state = inject(FinanceStateService);
  private router = inject(Router);
  /** Versão para a barra lateral escura. */
  readonly dark = input(false);
  protected readonly pessoal = PESSOAL;
  protected readonly isOpen = signal(false);
  private readonly dlg = viewChild<ElementRef<HTMLDialogElement>>('dlg');
  private readonly month = currentMonth();
  protected readonly monthLabel = monthName(this.month);

  protected readonly currentName = computed(() => this.state.currentBusiness()?.name ?? 'Pessoal');
  protected readonly currentColor = computed(() => this.state.currentBusiness()?.color ?? '#f7e08a');

  /** Só calcula os resultados quando a lista está aberta. */
  protected readonly items = computed<SpaceItem[]>(() => {
    if (!this.isOpen()) return [];
    const cur = this.state.space();
    const pessoal = this.state.spaceResult(PESSOAL, this.month);
    const list: SpaceItem[] = [
      {
        id: PESSOAL,
        name: 'Pessoal',
        icon: null,
        color: '#f7e08a',
        sub: pessoal.result < 0 ? 'Passou da renda' : 'Sobra do mês',
        result: pessoal.result,
        current: cur === PESSOAL,
      },
    ];
    for (const b of this.state.businesses()) {
      const r = this.state.spaceResult(b.id, this.month);
      const brands = b.brands.filter((x) => !x.archived).length;
      const parts = [r.result < 0 ? 'Prejuízo' : 'Lucro'];
      if (brands) parts.push(`${brands} ${brands === 1 ? 'marca' : 'marcas'}`);
      list.push({ id: b.id, name: b.name, icon: b.icon, color: b.color, sub: parts.join(' · '), result: r.result, current: cur === b.id });
    }
    return list;
  });

  protected avatarBg(color: string) {
    return tint(color, 35);
  }

  protected brl(v: number) {
    return formatBRL(v);
  }

  protected go(space: SpaceId) {
    this.state.setSpace(space);
  }

  protected open() {
    this.isOpen.set(true);
    this.dlg()?.nativeElement.showModal();
  }

  protected close() {
    this.dlg()?.nativeElement.close();
  }

  protected pick(space: SpaceId) {
    this.state.setSpace(space);
    this.close();
  }

  protected goto(url: string) {
    this.close();
    this.router.navigateByUrl(url);
  }

  /** Toque fora da folha fecha. */
  protected backdrop(ev: MouseEvent) {
    if (ev.target === this.dlg()?.nativeElement) this.close();
  }
}
