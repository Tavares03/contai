import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FinanceStateService } from '../../core/data/finance-state.service';
import type { PipoMood } from '../../core/finance/mood';
import { MascotService } from '../../core/mascot.service';
import type { PipoLook } from '../../core/models';
import { PageHead } from '../../ui/page-head';
import { Pipo } from '../../ui/pipo/pipo';
import { LOOK_OPTIONS } from '../../ui/pipo/pipo-art';

const SLOTS: { key: keyof PipoLook; label: string }[] = [
  { key: 'head', label: 'Cabeça' },
  { key: 'eyes', label: 'Olhos' },
  { key: 'neck', label: 'Pescoço' },
  { key: 'extra', label: 'Extra' },
];

const MOODS: { id: PipoMood; label: string; when: string }[] = [
  { id: 'feliz', label: 'Feliz', when: 'Sobra pelo menos 20% da renda (ou você bateu a meta de guardar).' },
  { id: 'tranquilo', label: 'Tranquilo', when: 'O mês está andando normal.' },
  { id: 'apreensivo', label: 'Apreensivo', when: 'Já saiu 85% da renda, ou uma meta passou de 80%.' },
  { id: 'bravo', label: 'Bravo', when: 'Uma meta estourou ou as saídas passaram da renda.' },
  { id: 'esqueceu', label: 'Com saudade', when: 'Você está há 2 dias ou mais sem lançar nenhum gasto.' },
];

@Component({
  selector: 'app-pipo-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Pipo],
  template: `
    <div class="page narrow">
      <app-page-head title="Pipo" [back]="true" />

      <section class="stage">
        <app-pipo class="big" [mood]="preview() ?? mascot.mood()" [look]="state.look()" />
        <p class="bubble">{{ preview() ? previewText() : mascot.message() }}</p>
      </section>

      <section class="section">
        <div class="section-title"><h2>Roupas e acessórios</h2></div>
        <p class="hint">Pode combinar um item de cada grupo. Fica salvo na sua conta.</p>
        @for (slot of slots; track slot.key) {
          <fieldset class="slot">
            <legend>{{ slot.label }}</legend>
            <div class="chips">
              @for (o of options[slot.key]; track o.id) {
                <button type="button" class="chip" [attr.aria-pressed]="state.look()[slot.key] === o.id" (click)="set(slot.key, o.id)">
                  {{ o.label }}
                </button>
              }
            </div>
          </fieldset>
        }
      </section>

      <section class="section">
        <div class="section-title"><h2>Como o Pipo reage</h2></div>
        <p class="hint">O humor muda sozinho conforme o seu mês. Toque para ver cada um.</p>
        <ul class="moods">
          @for (m of moods; track m.id) {
            <li>
              <button type="button" class="mood" [attr.aria-pressed]="preview() === m.id" (click)="toggle(m.id)">
                <app-pipo class="mini" [mood]="m.id" [look]="state.look()" [still]="true" crop="head" />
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
      gap: 12px;
      padding: 20px 16px 18px;
      border-radius: var(--radius-xl);
      background: radial-gradient(circle at 50% 40%, var(--butter-pale), var(--surface-2) 70%);
      border: 1px solid var(--line);
    }
    .big {
      width: min(240px, 70vw);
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
      padding: 8px 12px 8px 8px;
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
      width: 56px;
      border-radius: 14px;
      background: var(--butter-pale);
    }
  `,
})
export class PipoSettingsPage {
  protected state = inject(FinanceStateService);
  protected mascot = inject(MascotService);
  protected readonly slots = SLOTS;
  protected readonly options = LOOK_OPTIONS;
  protected readonly moods = MOODS;
  protected readonly preview = signal<PipoMood | null>(null);

  protected previewText() {
    return MOODS.find((m) => m.id === this.preview())?.when ?? '';
  }

  protected toggle(m: PipoMood) {
    this.preview.update((p) => (p === m ? null : m));
  }

  protected set<K extends keyof PipoLook>(key: K, value: PipoLook[K]) {
    this.state.saveLook({ ...this.state.look(), [key]: value });
  }
}
