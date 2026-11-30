import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FinanceStateService } from '../../core/data/finance-state.service';
import type { MascotMood } from '../../core/finance/mood';
import { MascotService } from '../../core/mascot.service';
import {
  COIN_TIERS,
  MASCOT_SLOTS,
  type CoinChoice,
  type CoinTier,
  type MascotLook,
  type MascotSlot,
} from '../../core/models';
import { Icon } from '../../ui/icon';
import { Mascot, type CoinSide } from '../../ui/mascot/mascot';
import {
  ACTIONS,
  coinAllowed,
  EMOTIONS,
  emotionForMood,
  MASCOT_NAME,
  SPECIAL_COLORS,
  testUnlockAll,
  TIER_INFO,
  TIER_SWATCH,
  type MascotAction,
  type MascotEmotion,
} from '../../ui/mascot/pipo';
import { loadPipo } from '../../ui/mascot/pipo3d/loader';
import { PageHead } from '../../ui/page-head';

interface CatalogItem {
  id: string;
  name: string;
  slot: MascotSlot;
  colors: { id: string; name: string; hex: string }[];
  conflicts: MascotSlot[];
  season: boolean;
}

const GROUPS: { id: string; label: string; slots: MascotSlot[] }[] = [
  { id: 'cabeca', label: 'Cabeça', slots: ['head', 'clip', 'ears'] },
  { id: 'oculos', label: 'Óculos', slots: ['eyes'] },
  { id: 'roupas', label: 'Roupas', slots: ['top', 'outer', 'scarf'] },
  { id: 'colares', label: 'Colares e broches', slots: ['neck', 'brooch'] },
  { id: 'pulsos', label: 'Pulsos', slots: ['watch', 'bracelet', 'ring'] },
  { id: 'calcados', label: 'Calçados', slots: ['feet'] },
  { id: 'bolsas', label: 'Bolsas', slots: ['bag'] },
  { id: 'objetos', label: 'Na mão', slots: ['hand'] },
];

const SLOT_LABEL: Record<MascotSlot, string> = {
  head: 'Chapéus e bonés',
  clip: 'Laços e presilhas',
  ears: 'Fones',
  eyes: 'Óculos',
  top: 'Camisetas e moletons',
  outer: 'Jaquetas e casacos',
  scarf: 'Cachecol',
  neck: 'Colares',
  brooch: 'Broches',
  watch: 'Relógios',
  bracelet: 'Pulseiras',
  ring: 'Anéis',
  feet: 'Calçados',
  bag: 'Bolsas',
  hand: 'Objetos',
};

const MOODS: { id: MascotMood; label: string; when: string }[] = [
  { id: 'radiante', label: 'Muito feliz', when: 'Sobra 40% ou mais da renda do mês.' },
  {
    id: 'feliz',
    label: 'Feliz',
    when: 'Sobra pelo menos 20% da renda (ou você bateu a meta de guardar).',
  },
  { id: 'tranquilo', label: 'Tranquilo', when: 'O mês está andando normal.' },
  { id: 'confuso', label: 'Pensativo', when: 'Tem gasto do extrato esperando categoria.' },
  {
    id: 'esqueceu',
    label: 'Sonolento',
    when: 'Você está há 2 dias ou mais sem lançar nada. Depois de 5 dias ele fica com saudade.',
  },
  {
    id: 'apreensivo',
    label: 'Preocupado',
    when: 'Já saiu 85% da renda, ou uma meta passou de 80%.',
  },
  { id: 'bravo', label: 'Surpreso', when: 'Uma meta de categoria ou de cartão estourou.' },
  {
    id: 'triste',
    label: 'Pensativo',
    when: 'As saídas do mês passaram da renda. Ele ajuda a replanejar.',
  },
];

@Component({
  selector: 'app-mascot-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Mascot, Icon],
  template: `
    <div class="page narrow">
      <app-page-head [title]="name" [back]="true" />

      <section class="stage">
        <app-mascot
          #coin
          class="big"
          [interactive]="true"
          [emotion]="preview() ?? mascot.emotion()"
          [look]="state.look()"
          [metal]="mascot.metal()"
          (flipped)="onFlip($event)"
        />
        <p class="bubble" aria-live="polite">
          {{ quip() ?? (preview() ? previewText() : mascot.message()) }}
        </p>
        <div class="chips center">
          @for (a of actions; track a.id) {
            <button type="button" class="chip" (click)="play(coin, a.id)">{{ a.name }}</button>
          }
          <button type="button" class="chip" (click)="coin.flip()">Cara ou coroa</button>
        </div>
        <p class="tip">Arraste para girar. Toque no {{ name }} para ver a reação.</p>
      </section>

      <section class="section">
        <div class="section-title"><h2>Nível da moeda</h2></div>
        <p class="hint">
          A moeda sobe com o tempo de uso e com a saúde do mês. Se o mês apertar, ela desce um
          degrau até as contas se ajeitarem.
        </p>
        <ol class="tiers">
          @for (t of tiers; track t) {
            <li class="tier" [class.on]="mascot.tier().tier === t" [class.got]="reached(t)">
              <span class="disc" [style.background]="tierSwatch[t]"></span>
              <strong>{{ tierInfo[t].name }}</strong>
              <span class="coin">{{ tierInfo[t].coin }}</span>
              <span class="state">{{
                mascot.tier().tier === t ? 'Agora' : reached(t) ? 'Já alcançado' : 'Bloqueado'
              }}</span>
            </li>
          }
        </ol>
        <p class="stats">
          {{ mascot.tier().daysUsing }} {{ mascot.tier().daysUsing === 1 ? 'dia' : 'dias' }} de
          Contaí · {{ mascot.tier().activeDays }}
          {{ mascot.tier().activeDays === 1 ? 'dia' : 'dias' }} com lançamentos
        </p>
        @if (mascot.tier().next; as next) {
          <div class="next">
            <strong>Para chegar ao {{ tierInfo[next].name.toLowerCase() }}</strong>
            <ul>
              @for (m of mascot.tier().missing; track m) {
                <li>{{ m }}</li>
              }
            </ul>
          </div>
        } @else {
          <p class="next"><strong>Moeda de ouro!</strong> Todas as cores estão liberadas.</p>
        }
      </section>

      <section class="section">
        <div class="section-title"><h2>Cor da moeda</h2></div>
        <p class="hint">
          Automática segue o nível. Os níveis já alcançados ficam liberados; as cores especiais e a
          personalizada liberam no ouro.
        </p>
        @if (testMode) {
          <p class="test-note">
            Modo de teste: todas as cores estão liberadas neste computador. No app publicado vale a
            regra dos níveis.
          </p>
        }
        <div class="chips">
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="state.look().coin === 'auto'"
            (click)="setCoin('auto')"
          >
            <span class="swatch" [style.background]="tierSwatch[mascot.tier().tier]"></span>
            Automática
          </button>
          @for (t of tiers; track t) {
            <button
              type="button"
              class="chip"
              [disabled]="!allowed(t)"
              [attr.aria-pressed]="state.look().coin === t"
              (click)="setCoin(t)"
            >
              <span class="swatch" [style.background]="tierSwatch[t]"></span> {{ tierInfo[t].name }}
              @if (!allowed(t)) {
                <app-icon name="lock" [size]="13" />
              }
            </button>
          }
          @for (c of specials; track c.id) {
            <button
              type="button"
              class="chip"
              [disabled]="!allowed(c.id)"
              [attr.aria-pressed]="state.look().coin === c.id"
              (click)="setCoin(c.id)"
            >
              <span class="swatch" [style.background]="c.swatch"></span> {{ c.name }}
              @if (!allowed(c.id)) {
                <app-icon name="lock" [size]="13" />
              }
            </button>
          }
          <label
            class="chip picker"
            [class.off]="!allowed('custom')"
            [attr.aria-pressed]="state.look().coin === 'custom'"
          >
            <input
              type="color"
              [disabled]="!allowed('custom')"
              [value]="state.look().customColor ?? '#F9DC8B'"
              (change)="setCustom($event)"
              aria-label="Escolher cor personalizada"
            />
            Personalizada
            @if (!allowed('custom')) {
              <app-icon name="lock" [size]="13" />
            }
          </label>
        </div>
      </section>

      <section class="section">
        <div class="section-title">
          <h2>Visual do {{ name }}</h2>
          <div class="row">
            <button type="button" class="btn btn-ghost small-btn" (click)="surprise()">
              <app-icon name="sparkles" [size]="16" /> Me surpreenda
            </button>
            <button type="button" class="btn btn-ghost small-btn" (click)="clearAll()">
              Tirar tudo
            </button>
          </div>
        </div>
        <p class="hint">
          Toque numa peça para vestir, toque de novo para tirar. Fica salvo na sua conta.
        </p>
        @if (state.isBusiness()) {
          <p class="test-note">
            Nos negócios o {{ name }} trabalha sempre de blazer com gravata, óculos escuros e
            maleta. O visual que você monta aqui aparece no espaço Pessoal.
          </p>
        }
        <div class="chips tabs" role="tablist">
          @for (g of groups; track g.id) {
            <button
              type="button"
              role="tab"
              class="chip"
              [attr.aria-selected]="group() === g.id"
              (click)="group.set(g.id)"
            >
              {{ g.label }}
            </button>
          }
        </div>
        @if (catalog(); as cat) {
          @for (slot of groupSlots(); track slot) {
            <fieldset class="slot">
              <legend>{{ slotLabel[slot] }}</legend>
              <div class="chips">
                @for (it of cat[slot]; track it.id) {
                  <button
                    type="button"
                    class="chip"
                    [attr.aria-pressed]="state.look().items[slot]?.id === it.id"
                    (click)="toggle(it)"
                  >
                    {{ it.name }}
                  </button>
                }
              </div>
              @if (equipped(slot); as it) {
                @if (it.colors.length) {
                  <div class="chips colors">
                    @for (c of it.colors; track c.id) {
                      <button
                        type="button"
                        class="dot"
                        [style.background]="c.hex"
                        [attr.aria-label]="c.name"
                        [attr.aria-pressed]="colorOf(slot, it) === c.id"
                        (click)="setColor(slot, c.id)"
                      ></button>
                    }
                  </div>
                }
              }
            </fieldset>
          }
        } @else {
          <p class="hint">Carregando as peças…</p>
        }
      </section>

      <section class="section">
        <div class="section-title">
          <h2>Como o {{ name }} reage</h2>
        </div>
        <p class="hint">A emoção muda sozinha conforme o seu mês. Toque para ver no palco.</p>
        <ul class="moods">
          @for (m of moods; track m.id + m.label) {
            <li>
              <button
                type="button"
                class="mood"
                [attr.aria-pressed]="preview() === emo(m.id)"
                (click)="toggle2(emo(m.id), m.when)"
              >
                <app-mascot
                  class="mini"
                  [emotion]="emo(m.id)"
                  [look]="state.look()"
                  [metal]="mascot.metal()"
                  [still]="true"
                  [px]="64"
                />
                <span>
                  <strong>{{ m.label }}{{ mascot.mood() === m.id ? ' · agora' : '' }}</strong>
                  <span>{{ m.when }}</span>
                </span>
              </button>
            </li>
          }
        </ul>
        <h3 class="sub">Todas as emoções</h3>
        <div class="chips">
          @for (e of emotions; track e.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="preview() === e.id"
              (click)="toggle2(e.id, e.name)"
            >
              {{ e.name }}
            </button>
          }
        </div>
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
      padding: 12px 14px 14px;
      border-radius: var(--radius-xl);
      background: radial-gradient(circle at 50% 35%, var(--butter-pale), var(--surface-2) 72%);
      border: 1px solid var(--line);
    }
    .big {
      width: min(340px, 82vw);
    }
    .bubble {
      max-width: 42ch;
      padding: 12px 16px;
      border-radius: 18px;
      background: var(--surface);
      border: 1px solid var(--line-strong);
      text-align: center;
      font-weight: 600;
      margin: 0;
    }
    .test-note {
      margin: -4px 0 12px;
      padding: 8px 12px;
      border-radius: var(--radius-md);
      background: var(--butter-pale);
      border: 1px dashed var(--butter-deep);
      font-size: 0.85rem;
      font-weight: 600;
    }
    .tip,
    .stats {
      margin: 0;
      font-size: 0.82rem;
      color: var(--muted);
    }
    .hint {
      color: var(--muted);
      font-size: 0.9rem;
      margin: -4px 0 12px;
    }
    .row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .small-btn {
      min-height: 36px;
      padding: 0 12px;
      font-size: 0.88rem;
      gap: 6px;
    }
    .center {
      justify-content: center;
    }
    .tabs {
      margin-bottom: 12px;
    }
    .tabs .chip[aria-selected='true'] {
      background: var(--ink);
      color: var(--bg);
      border-color: var(--ink);
    }
    .slot {
      border: 0;
      padding: 0;
      margin: 0 0 14px;
      min-width: 0;
    }
    legend,
    .sub {
      font-weight: 700;
      font-size: 0.9rem;
      color: var(--ink-2);
      margin: 0 0 8px;
      padding: 0;
    }
    .sub {
      margin-top: 16px;
    }
    .colors {
      margin-top: 8px;
    }
    .dot {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 2px solid var(--surface);
      box-shadow: 0 0 0 1px var(--line-strong);
      padding: 0;
      cursor: pointer;
    }
    .dot[aria-pressed='true'] {
      box-shadow: 0 0 0 2px var(--ink);
    }
    .swatch {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.18);
      flex: none;
    }
    .chip:disabled,
    .picker.off {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .picker {
      cursor: pointer;
    }
    .picker input {
      width: 18px;
      height: 18px;
      padding: 0;
      border: 0;
      background: none;
      cursor: inherit;
    }
    .tiers {
      list-style: none;
      margin: 0 0 10px;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .tier {
      display: grid;
      justify-items: center;
      gap: 2px;
      padding: 12px 8px;
      border-radius: var(--radius-md);
      border: 1px solid var(--line);
      background: var(--surface);
      text-align: center;
      opacity: 0.6;
    }
    .tier.got {
      opacity: 1;
    }
    .tier.on {
      border-color: var(--butter-deep);
      box-shadow: inset 0 0 0 1px var(--butter-deep);
      opacity: 1;
    }
    .disc {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      box-shadow:
        inset 0 0 0 4px rgba(255, 255, 255, 0.35),
        inset 0 -4px 8px rgba(0, 0, 0, 0.15);
      margin-bottom: 4px;
    }
    .coin {
      font-size: 0.75rem;
      color: var(--muted);
      line-height: 1.25;
    }
    .state {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--ink-2);
      margin-top: 2px;
    }
    .next {
      margin: 10px 0 0;
      padding: 12px 14px;
      border-radius: var(--radius-md);
      background: var(--surface-2);
      border: 1px solid var(--line);
      font-size: 0.9rem;
    }
    .next ul {
      margin: 6px 0 0;
      padding-left: 18px;
      color: var(--muted);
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
      border-radius: 14px;
      background: var(--butter-pale);
    }
  `,
})
export class MascotSettingsPage {
  protected state = inject(FinanceStateService);
  protected mascot = inject(MascotService);
  protected readonly name = MASCOT_NAME;
  protected readonly moods = MOODS;
  protected readonly emotions = EMOTIONS;
  protected readonly actions = ACTIONS;
  protected readonly groups = GROUPS;
  protected readonly slotLabel = SLOT_LABEL;
  protected readonly tiers = COIN_TIERS;
  protected readonly tierInfo = TIER_INFO;
  protected readonly tierSwatch = TIER_SWATCH;
  protected readonly specials = SPECIAL_COLORS;
  protected readonly preview = signal<MascotEmotion | null>(null);
  protected readonly previewNote = signal('');
  protected readonly quip = signal<string | null>(null);
  protected readonly group = signal('cabeca');
  protected readonly catalog = signal<Record<MascotSlot, CatalogItem[]> | null>(null);
  private readonly byId = new Map<string, CatalogItem>();
  private quipTimer?: ReturnType<typeof setTimeout>;

  protected readonly groupSlots = computed(
    () => GROUPS.find((g) => g.id === this.group())?.slots ?? [],
  );
  /** Maior nível já alcançado (o salvo ou o atual, o que for maior). */
  protected readonly testMode = testUnlockAll();
  private readonly best = computed<CoinTier>(() => {
    if (this.testMode) return 'ouro';
    const rank = { bronze: 0, prata: 1, ouro: 2 } as const;
    const a = this.state.look().best;
    const b = this.mascot.tier().tier;
    return rank[b] > rank[a] ? b : a;
  });

  constructor() {
    loadPipo().then((E) => {
      const cat = Object.fromEntries(MASCOT_SLOTS.map((s) => [s, [] as CatalogItem[]])) as Record<
        MascotSlot,
        CatalogItem[]
      >;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const it of Object.values(E.ITEMS) as any[]) {
        if (it.hidden || !cat[it.slot as MascotSlot]) continue;
        const colors = ((it.colors ?? []) as string[]).map((c) => ({
          id: c,
          name: E.ACC_NAME[c] ?? c,
          hex: E.COL[c] ?? c,
        }));
        const item: CatalogItem = {
          id: it.id,
          name: it.name,
          slot: it.slot,
          colors,
          conflicts: it.conflicts ?? [],
          season: !!it.season,
        };
        cat[item.slot].push(item);
        this.byId.set(item.id, item);
      }
      this.catalog.set(cat);
    });
  }

  protected emo(m: MascotMood): MascotEmotion {
    return emotionForMood(m);
  }

  protected reached(t: CoinTier) {
    return coinAllowed(t, this.best());
  }

  protected allowed(c: CoinChoice) {
    return coinAllowed(c, this.best());
  }

  protected previewText() {
    return this.previewNote();
  }

  protected toggle2(e: MascotEmotion, note: string) {
    this.quip.set(null);
    if (this.preview() === e) this.preview.set(null);
    else {
      this.preview.set(e);
      this.previewNote.set(note);
    }
  }

  protected play(coin: Mascot, a: MascotAction) {
    coin.play(a);
  }

  protected onFlip(side: CoinSide) {
    clearTimeout(this.quipTimer);
    this.quip.set(this.mascot.quip(side));
    this.quipTimer = setTimeout(() => this.quip.set(null), 5000);
  }

  private save(look: MascotLook) {
    this.state.saveLook(look);
  }

  protected setCoin(c: CoinChoice) {
    if (!this.allowed(c)) return;
    this.save({ ...this.state.look(), coin: c, best: this.best() });
  }

  protected setCustom(ev: Event) {
    const v = (ev.target as HTMLInputElement).value;
    if (!this.allowed('custom') || !/^#[0-9a-f]{6}$/i.test(v)) return;
    this.save({
      ...this.state.look(),
      coin: 'custom',
      customColor: v.toUpperCase(),
      best: this.best(),
    });
  }

  protected equipped(slot: MascotSlot): CatalogItem | null {
    const id = this.state.look().items[slot]?.id;
    return (id && this.byId.get(id)) || null;
  }

  protected colorOf(slot: MascotSlot, it: CatalogItem) {
    return this.state.look().items[slot]?.color ?? it.colors[0]?.id;
  }

  protected toggle(it: CatalogItem) {
    const look = this.state.look();
    const items = { ...look.items };
    if (items[it.slot]?.id === it.id) delete items[it.slot];
    else {
      items[it.slot] = it.colors.length ? { id: it.id, color: it.colors[0].id } : { id: it.id };
      for (const s of it.conflicts) delete items[s];
      for (const [s, p] of Object.entries(items)) {
        const other = p && this.byId.get(p.id);
        if (other && s !== it.slot && other.conflicts.includes(it.slot))
          delete items[s as MascotSlot];
      }
    }
    this.save({ ...look, items });
  }

  protected setColor(slot: MascotSlot, color: string) {
    const look = this.state.look();
    const p = look.items[slot];
    if (!p) return;
    this.save({ ...look, items: { ...look.items, [slot]: { id: p.id, color } } });
  }

  protected clearAll() {
    this.save({ ...this.state.look(), items: {} });
  }

  /** Sorteia um visual com poucas peças (para não virar árvore de Natal). */
  protected surprise() {
    const cat = this.catalog();
    if (!cat) return;
    const items: MascotLook['items'] = {};
    const chance: Partial<Record<MascotSlot, number>> = {
      head: 0.6,
      eyes: 0.45,
      top: 0.55,
      outer: 0.2,
      neck: 0.3,
      watch: 0.25,
      feet: 0.8,
      bag: 0.25,
      hand: 0.3,
      ears: 0.15,
    };
    for (const [slot, p] of Object.entries(chance) as [MascotSlot, number][]) {
      if (Math.random() > p) continue;
      const list = cat[slot].filter((i) => !i.season);
      const it = list[Math.floor(Math.random() * list.length)];
      if (!it || it.conflicts.some((c) => items[c])) continue;
      items[slot] = it.colors.length
        ? { id: it.id, color: it.colors[Math.floor(Math.random() * it.colors.length)].id }
        : { id: it.id };
    }
    this.save({ ...this.state.look(), items });
  }
}
