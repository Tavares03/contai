import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FinanceStateService } from '../../core/data/finance-state.service';
import type { MascotMood } from '../../core/finance/mood';
import { MascotService } from '../../core/mascot.service';
import { LOOK_IDS, type MascotLook } from '../../core/models';
import { Icon } from '../../ui/icon';
import { Mascot, type CoinSide } from '../../ui/mascot/mascot';
import { LOOK_OPTIONS, MASCOT_NAME } from '../../ui/mascot/mascot-art';
import { PageHead } from '../../ui/page-head';

const SLOTS: { key: keyof MascotLook; label: string }[] = [
  { key: 'head', label: 'Cabeça' },
  { key: 'eyes', label: 'Olhos' },
  { key: 'neck', label: 'Pescoço' },
  { key: 'extra', label: 'Na mão e extras' },
  { key: 'feet', label: 'Tênis' },
  { key: 'metal', label: 'Metal da moeda' },
];

const MOODS: { id: MascotMood; label: string; when: string }[] = [
  { id: 'radiante', label: 'Radiante', when: 'Sobra 40% ou mais da renda do mês.' },
  {
    id: 'feliz',
    label: 'Feliz',
    when: 'Sobra pelo menos 20% da renda (ou você bateu a meta de guardar).',
  },
  { id: 'tranquilo', label: 'Tranquilo', when: 'O mês está andando normal.' },
  { id: 'confuso', label: 'Confuso', when: 'Tem gasto do extrato esperando categoria.' },
  {
    id: 'esqueceu',
    label: 'Cochilando',
    when: 'Você está há 2 dias ou mais sem lançar nenhum gasto.',
  },
  {
    id: 'apreensivo',
    label: 'Apreensivo',
    when: 'Já saiu 85% da renda, ou uma meta passou de 80%.',
  },
  { id: 'bravo', label: 'Bravo', when: 'Uma meta de categoria ou de cartão estourou.' },
  { id: 'triste', label: 'Triste', when: 'As saídas do mês passaram da renda.' },
];

@Component({
  selector: 'app-mascot-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Mascot, Icon],
  template: `
    <div class="page narrow">
      <app-page-head [title]="name" [back]="true" />

      <section class="stage">
        <button
          type="button"
          class="coin-btn"
          (click)="coin.flip()"
          [attr.aria-label]="'Jogar o ' + name + ' para cima'"
        >
          <app-mascot
            #coin
            class="big"
            [mood]="preview() ?? mascot.mood()"
            [look]="state.look()"
            (flipped)="onFlip($event)"
          />
        </button>
        <p class="bubble" aria-live="polite">
          {{ quip() ?? (preview() ? previewText() : mascot.message()) }}
        </p>
        <p class="tip">Toque na moeda para jogar cara ou coroa.</p>
      </section>

      <section class="section">
        <div class="section-title">
          <h2>Visual do {{ name }}</h2>
          <button type="button" class="btn btn-ghost surprise" (click)="surprise()">
            <app-icon name="sparkles" [size]="16" /> Me surpreenda
          </button>
        </div>
        <p class="hint">Combine um item de cada grupo. Fica salvo na sua conta.</p>
        @for (slot of slots; track slot.key) {
          <fieldset class="slot">
            <legend>{{ slot.label }}</legend>
            <div class="chips">
              @for (o of options[slot.key]; track o.id) {
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="state.look()[slot.key] === o.id"
                  (click)="set(slot.key, o.id)"
                >
                  @if (o.swatch) {
                    <span class="swatch" [style.background]="o.swatch"></span>
                  }
                  {{ o.label }}
                </button>
              }
            </div>
          </fieldset>
        }
      </section>

      <section class="section">
        <div class="section-title">
          <h2>Como o {{ name }} reage</h2>
        </div>
        <p class="hint">O humor muda sozinho conforme o seu mês. Toque para ver cada um.</p>
        <ul class="moods">
          @for (m of moods; track m.id) {
            <li>
              <button
                type="button"
                class="mood"
                [attr.aria-pressed]="preview() === m.id"
                (click)="toggle(m.id)"
              >
                <app-mascot class="mini" [mood]="m.id" [look]="state.look()" [still]="true" />
                <span>
                  <strong>{{ m.label }}{{ mascot.mood() === m.id ? ' · agora' : '' }}</strong>
                  <span>{{ m.when }}</span>
                </span>
              </button>
            </li>
          }
        </ul>
      </section>
    </div>
  `,
  styles: `
    .narrow {
      max-width: 680px;
    }
    .stage {
      display: grid;
      justify-items: center;
      gap: 10px;
      padding: 16px 16px 14px;
      border-radius: var(--radius-xl);
      background: radial-gradient(circle at 50% 40%, var(--butter-pale), var(--surface-2) 70%);
      border: 1px solid var(--line);
    }
    .coin-btn {
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      border-radius: 50%;
    }
    .big {
      width: min(250px, 68vw);
    }
    .bubble {
      position: relative;
      max-width: 40ch;
      padding: 12px 16px;
      border-radius: 18px;
      background: var(--surface);
      border: 1px solid var(--line-strong);
      text-align: center;
      font-weight: 600;
    }
    .tip {
      margin: 0;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .surprise {
      min-height: 36px;
      padding: 0 12px;
      font-size: 0.88rem;
      gap: 6px;
    }
    .hint {
      color: var(--muted);
      font-size: 0.9rem;
      margin: -4px 0 12px;
    }
    .slot {
      border: 0;
      padding: 0;
      margin: 0 0 14px;
      min-width: 0;
    }
    legend {
      font-weight: 700;
      font-size: 0.9rem;
      color: var(--ink-2);
      margin-bottom: 8px;
      padding: 0;
    }
    .swatch {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.18);
      flex: none;
    }
    .moods {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }
    .mood {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      padding: 6px 12px 6px 6px;
      border-radius: var(--radius-md);
      border: 1px solid var(--line);
      background: var(--surface);
      text-align: left;
      &[aria-pressed='true'] {
        border-color: var(--butter-deep);
        box-shadow: inset 0 0 0 1px var(--butter-deep);
      }
      > span {
        display: grid;
        min-width: 0;
        span {
          font-size: 0.85rem;
          color: var(--muted);
        }
      }
    }
    .mini {
      flex: none;
      width: 64px;
      padding: 2px;
      border-radius: 14px;
      background: var(--butter-pale);
    }
  `,
})
export class MascotSettingsPage {
  protected state = inject(FinanceStateService);
  protected mascot = inject(MascotService);
  protected readonly name = MASCOT_NAME;
  protected readonly slots = SLOTS;
  protected readonly options = LOOK_OPTIONS;
  protected readonly moods = MOODS;
  protected readonly preview = signal<MascotMood | null>(null);
  protected readonly quip = signal<string | null>(null);
  private quipTimer?: ReturnType<typeof setTimeout>;

  protected previewText() {
    return MOODS.find((m) => m.id === this.preview())?.when ?? '';
  }

  protected toggle(m: MascotMood) {
    this.quip.set(null);
    this.preview.update((p) => (p === m ? null : m));
  }

  protected onFlip(side: CoinSide) {
    clearTimeout(this.quipTimer);
    this.quip.set(this.mascot.quip(side));
    this.quipTimer = setTimeout(() => this.quip.set(null), 5000);
  }

  protected set<K extends keyof MascotLook>(key: K, value: MascotLook[K]) {
    this.state.saveLook({ ...this.state.look(), [key]: value });
  }

  /** Sorteia um visual (metade das vezes deixa cada acessório vazio, para não virar árvore de Natal). */
  protected surprise() {
    const any = <K extends keyof MascotLook>(k: K) => {
      const ids = LOOK_IDS[k] as unknown as readonly MascotLook[K][];
      return ids[Math.floor(Math.random() * ids.length)];
    };
    const maybe = <K extends 'head' | 'eyes' | 'neck' | 'extra'>(k: K) =>
      Math.random() < 0.55 ? any(k) : ('nenhum' as MascotLook[K]);
    this.state.saveLook({
      head: maybe('head'),
      eyes: maybe('eyes'),
      neck: maybe('neck'),
      extra: maybe('extra'),
      feet: any('feet'),
      metal: Math.random() < 0.7 ? 'ouro' : any('metal'),
    });
  }
}
