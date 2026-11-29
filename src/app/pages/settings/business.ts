import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { BRAND_COLORS, BUSINESS_EMOJIS, BUSINESS_TEMPLATES, SWATCHES } from '../../core/data/defaults';
import type { Brand, BusinessTemplate } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { PageHead } from '../../ui/page-head';

type BrandEdit = { id: string | null; name: string; color: string };

/** Criar (/ajustes/negocio/novo) ou editar um negócio e as marcas dele. */
@Component({
  selector: 'app-business',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, RouterLink],
  styleUrl: './settings-shared.scss',
  template: `
    <div class="page narrow">
      <app-page-head [title]="isNew() ? 'Novo negócio' : (business()?.name ?? 'Negócio')" [back]="true" />

      @if (notFound()) {
        <div class="empty">
          <h3>Esse negócio não existe mais</h3>
          <a class="btn btn-primary" routerLink="/ajustes/negocios">Ver negócios</a>
        </div>
      } @else {
        @if (isNew() && !state.hasBusiness()) {
          <section class="panel hero">
            <span class="hero-ico" aria-hidden="true"><app-icon name="briefcase" [size]="28" /></span>
            <h2>Separe o dinheiro do seu negócio</h2>
            <p>Cada negócio ganha cartões, categorias, metas e relatório próprios, separados do seu Pessoal.</p>
            <ul class="perks">
              <li><app-icon name="store" [size]="18" /><span><strong>Vendas</strong> por dia, com média diária e melhor dia.</span></li>
              <li><app-icon name="tags" [size]="18" /><span><strong>Marcas</strong> no mesmo negócio (hamburgueria de carne e de frango) com lucro de cada uma.</span></li>
              <li><app-icon name="trend-up" [size]="18" /><span><strong>Lucro do mês</strong> comparado com os meses anteriores.</span></li>
              <li><app-icon name="user" [size]="18" /><span>O que você <strong>retira</strong> vira renda no Pessoal.</span></li>
            </ul>
          </section>
        }

        <form class="panel form" (submit)="$event.preventDefault(); save()" novalidate>
          <div class="preview">
            <span class="avatar" [style.background]="tint(theme.paint(color()), 35)" aria-hidden="true">{{ icon() }}</span>
            <div>
              <strong>{{ name().trim() || 'Nome do negócio' }}</strong>
              <span>{{ templateLabel() }}</span>
            </div>
          </div>

          <div class="field">
            <label for="biz-name">Nome</label>
            <input
              id="biz-name"
              class="input"
              maxlength="30"
              placeholder="Ex.: Grupo Burger, Pizzaria Bella, Freelas"
              [value]="name()"
              (input)="name.set($any($event.target).value)"
            />
            @if (submitted() && !name().trim()) {
              <span class="err">Dê um nome para o negócio.</span>
            }
          </div>

          @if (isNew()) {
            <fieldset class="field plain">
              <legend class="label">Que tipo de negócio?</legend>
              <span class="hint">Define as categorias de custo que ele já começa tendo. Dá para mudar depois em Categorias.</span>
              <div class="templates">
                @for (t of templates; track t.id) {
                  <button type="button" class="tpl" [attr.aria-pressed]="template() === t.id" (click)="pickTemplate(t.id)">
                    <span class="tpl-ico" aria-hidden="true">{{ t.icon }}</span>
                    <strong>{{ t.label }}</strong>
                    <span>{{ t.hint }}</span>
                  </button>
                }
              </div>
            </fieldset>
          }

          <fieldset class="field plain">
            <legend class="label">Ícone</legend>
            <div class="emojis">
              @for (e of emojis; track e) {
                <button type="button" [attr.aria-pressed]="icon() === e" (click)="icon.set(e)" [attr.aria-label]="'Ícone ' + e">{{ e }}</button>
              }
            </div>
          </fieldset>

          <fieldset class="field plain">
            <legend class="label">Cor</legend>
            <div class="swatches">
              @for (c of swatches; track c) {
                <button type="button" [style.background]="theme.paint(c)" [attr.aria-pressed]="color() === c" (click)="color.set(c)" [attr.aria-label]="'Cor ' + c"></button>
              }
            </div>
          </fieldset>

          @if (isNew()) {
            <div class="field">
              <label for="biz-brands">Marcas (opcional)</label>
              <input
                id="biz-brands"
                class="input"
                maxlength="120"
                placeholder="Ex.: Burger Carne, Burger Frango"
                [value]="brandsText()"
                (input)="brandsText.set($any($event.target).value)"
              />
              <span class="hint">Separe por vírgula. Use quando várias marcas saem do mesmo lugar e dividem custos.</span>
            </div>
          }

          <div class="form-actions">
            <button type="submit" class="btn btn-dark">{{ isNew() ? 'Criar negócio' : 'Salvar' }}</button>
            @if (isNew()) {
              <button type="button" class="btn btn-ghost" (click)="back()">Cancelar</button>
            }
          </div>
        </form>

        @if (business(); as b) {
          <!-- Marcas -->
          <section class="section">
            <div class="section-title">
              <h2>Marcas</h2>
              @if (!editing()) {
                <button type="button" class="link-btn" (click)="newBrand()"><app-icon name="plus" [size]="16" /> Marca</button>
              }
            </div>
            <p class="muted small">
              Várias marcas do mesmo lugar (hamburgueria de carne, de frango…). Cada venda e custo pode ser de uma marca ou
              <strong>Geral</strong>. Os custos gerais (aluguel, gás, contador) são divididos entre as marcas pelo que cada uma
              vendeu no mês.
            </p>

            @if (editing(); as ed) {
              <form class="panel form brand-form" (submit)="$event.preventDefault(); saveBrand()" novalidate>
                <div class="field">
                  <label for="brand-name">{{ ed.id ? 'Nome da marca' : 'Nova marca' }}</label>
                  <input
                    id="brand-name"
                    class="input"
                    maxlength="24"
                    placeholder="Ex.: Burger Frango"
                    [value]="ed.name"
                    (input)="setBrand({ name: $any($event.target).value })"
                  />
                </div>
                <div class="swatches small">
                  @for (c of brandColors; track c) {
                    <button type="button" [style.background]="theme.paint(c)" [attr.aria-pressed]="ed.color === c" (click)="setBrand({ color: c })" [attr.aria-label]="'Cor ' + c"></button>
                  }
                </div>
                <div class="form-actions">
                  <button type="submit" class="btn btn-dark">Salvar marca</button>
                  <button type="button" class="btn btn-ghost" (click)="editing.set(null)">Cancelar</button>
                </div>
              </form>
            }

            @if (activeBrands().length) {
              <ul class="rows">
                @for (br of activeBrands(); track br.id) {
                  <li class="row brand-row">
                    <i class="dot" [style.background]="theme.paint(br.color)" aria-hidden="true"></i>
                    <span class="lb-info"><strong>{{ br.name }}</strong></span>
                    <button type="button" class="icon-btn" (click)="editBrand(br)" [attr.aria-label]="'Editar ' + br.name"><app-icon name="edit" [size]="18" /></button>
                    <button type="button" class="icon-btn" (click)="archiveBrand(br)" [attr.aria-label]="'Arquivar ' + br.name"><app-icon name="archive" [size]="18" /></button>
                  </li>
                }
              </ul>
            } @else if (!editing()) {
              <p class="muted">Nenhuma marca. Sem marcas, o negócio funciona como um só.</p>
            }

            @if (archivedBrands().length) {
              <p class="muted small archived-title">Arquivadas</p>
              <ul class="rows">
                @for (br of archivedBrands(); track br.id) {
                  <li class="row brand-row muted">
                    <i class="dot" [style.background]="theme.paint(br.color)" aria-hidden="true"></i>
                    <span class="lb-info">{{ br.name }}</span>
                    <button type="button" class="icon-btn" (click)="restoreBrand(br)" [attr.aria-label]="'Restaurar ' + br.name"><app-icon name="restore" [size]="18" /></button>
                  </li>
                }
              </ul>
            }
          </section>

          <section class="section">
            <div class="section-title"><h2>Como funciona</h2></div>
            <ul class="how">
              <li>Troque de espaço no topo do Início (ou na barra lateral do computador).</li>
              <li>
                O que você tira para você vai na categoria <strong>Retirada (pró-labore)</strong>: não conta como custo e entra como
                renda no Pessoal.
              </li>
              <li>Lucro = tudo o que entrou − saídas do mês (custos à vista + faturas que vencem no mês).</li>
            </ul>
          </section>

          @if (!b.archived) {
            <button type="button" class="btn btn-ghost btn-block" (click)="archive()"><app-icon name="archive" [size]="18" /> Arquivar negócio</button>
            <p class="muted small center">Ele some do seletor, mas nada é apagado. Dá para restaurar em Negócios.</p>
          } @else {
            <button type="button" class="btn btn-primary btn-block" (click)="restore()"><app-icon name="restore" [size]="18" /> Restaurar negócio</button>
          }
        }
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
    .preview {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
      div {
        display: grid;
        min-width: 0;
      }
      strong {
        font-size: 1.05rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      span {
        font-size: 0.82rem;
        color: var(--muted);
      }
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      flex: none;
      border-radius: 16px;
      font-size: 1.6rem;
    }
    .plain {
      border: 0;
      padding: 0;
      margin: 0 0 14px;
      min-width: 0;
    }
    .label {
      font-weight: 650;
      font-size: 0.92rem;
      padding: 0;
      margin-bottom: 4px;
    }
    .templates {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 8px;
      margin-top: 8px;
    }
    .tpl {
      display: grid;
      gap: 2px;
      justify-items: start;
      padding: 12px;
      border-radius: var(--radius-md);
      border: 1px solid var(--line);
      background: var(--surface);
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      span:last-child {
        font-size: 0.78rem;
        color: var(--muted);
      }
      &[aria-pressed='true'] {
        border-color: var(--butter-deep);
        background: var(--butter-pale);
        box-shadow: inset 0 0 0 1px var(--butter-deep);
      }
    }
    .tpl-ico {
      font-size: 1.4rem;
    }
    .swatches.small button {
      width: 32px;
      height: 32px;
    }
    .brand-form {
      margin: 8px 0 12px;
    }
    .brand-row {
      gap: 10px;
      padding: 6px 0;
    }
    .dot {
      width: 14px;
      height: 14px;
      border-radius: 999px;
      flex: none;
    }
    .link-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      border: 0;
      background: none;
      color: var(--ink);
      font: inherit;
      font-weight: 650;
      font-size: 0.9rem;
      cursor: pointer;
    }
    .archived-title {
      margin-top: 12px;
    }
    .how {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 6px;
      font-size: 0.92rem;
      color: var(--ink-2);
    }
    .center {
      text-align: center;
      margin-top: 8px;
    }
  `,
})
export class BusinessPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  private router = inject(Router);
  protected readonly tint = tint;
  protected readonly emojis = BUSINESS_EMOJIS;
  protected readonly swatches = SWATCHES.filter((c) => c !== '#2b2114');
  protected readonly brandColors = BRAND_COLORS;
  protected readonly templates = (Object.keys(BUSINESS_TEMPLATES) as BusinessTemplate[]).map((id) => ({
    id,
    ...BUSINESS_TEMPLATES[id],
  }));

  /** Vem da rota: o id do negócio ou "novo". */
  readonly id = input<string>();

  protected readonly name = signal('');
  protected readonly icon = signal(BUSINESS_TEMPLATES.comida.icon);
  protected readonly color = signal('#eda100');
  protected readonly template = signal<BusinessTemplate>('comida');
  protected readonly brandsText = signal('');
  protected readonly submitted = signal(false);
  protected readonly editing = signal<BrandEdit | null>(null);
  private filledFor: string | null = null;

  protected readonly isNew = computed(() => !this.id() || this.id() === 'novo');
  protected readonly business = computed(() => (this.isNew() ? null : (this.state.allBusinesses().find((b) => b.id === this.id()) ?? null)));
  protected readonly notFound = computed(() => !this.isNew() && this.state.ready() && !this.business());
  protected readonly activeBrands = computed(() => (this.business()?.brands ?? []).filter((b) => !b.archived));
  protected readonly archivedBrands = computed(() => (this.business()?.brands ?? []).filter((b) => b.archived));
  protected readonly templateLabel = computed(() => {
    const b = this.business();
    const t = BUSINESS_TEMPLATES[b?.template ?? this.template()];
    const brands = b ? this.activeBrands().length : this.parsedBrands().length;
    return `${t.label}${brands ? ` · ${brands} ${brands === 1 ? 'marca' : 'marcas'}` : ''}`;
  });
  private readonly parsedBrands = computed(() =>
    this.brandsText()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

  constructor() {
    effect(() => {
      const b = this.business();
      if (!b || this.filledFor === b.id) return;
      this.filledFor = b.id;
      this.name.set(b.name);
      this.icon.set(b.icon);
      this.color.set(b.color);
    });
  }

  protected pickTemplate(t: BusinessTemplate) {
    this.template.set(t);
    // Ícone acompanha o modelo enquanto o usuário não escolheu outro.
    if (this.icon() === '💼' || Object.values(BUSINESS_TEMPLATES).some((x) => x.icon === this.icon())) {
      this.icon.set(BUSINESS_TEMPLATES[t].icon);
    }
  }

  protected save() {
    this.submitted.set(true);
    if (!this.name().trim()) return;
    const b = this.business();
    if (b) {
      this.state.updateBusiness(b.id, { name: this.name(), icon: this.icon(), color: this.color() });
      this.toast.show('Negócio salvo');
      return;
    }
    const id = this.state.createBusiness({
      name: this.name(),
      icon: this.icon(),
      color: this.color(),
      template: this.template(),
      brands: this.parsedBrands(),
    });
    this.state.setSpace(id);
    this.toast.show(`Negócio "${this.name().trim()}" criado. Você já está nele.`);
    this.router.navigateByUrl('/');
  }

  protected back() {
    this.router.navigateByUrl(this.state.hasBusiness() ? '/ajustes/negocios' : '/ajustes');
  }

  // ---------- Marcas ----------
  protected newBrand() {
    const used = new Set(this.activeBrands().map((b) => b.color));
    this.editing.set({ id: null, name: '', color: BRAND_COLORS.find((c) => !used.has(c)) ?? BRAND_COLORS[0] });
  }

  protected editBrand(b: Brand) {
    this.editing.set({ id: b.id, name: b.name, color: b.color });
  }

  protected setBrand(patch: Partial<BrandEdit>) {
    const ed = this.editing();
    if (ed) this.editing.set({ ...ed, ...patch });
  }

  protected saveBrand() {
    const ed = this.editing();
    const b = this.business();
    if (!ed || !b) return;
    if (!ed.name.trim()) {
      this.toast.show('Dê um nome para a marca.', 'erro');
      return;
    }
    this.state.saveBrand(b.id, { id: ed.id ?? undefined, name: ed.name, color: ed.color });
    this.toast.show(ed.id ? 'Marca salva' : `Marca ${ed.name.trim()} criada`);
    this.editing.set(null);
  }

  protected archiveBrand(br: Brand) {
    const b = this.business();
    if (!b || !confirm(`Arquivar a marca "${br.name}"? Os lançamentos dela continuam guardados.`)) return;
    this.state.setBrandArchived(b.id, br.id, true);
    this.toast.show('Marca arquivada');
  }

  protected restoreBrand(br: Brand) {
    const b = this.business();
    if (b) this.state.setBrandArchived(b.id, br.id, false);
  }

  // ---------- Negócio ----------
  protected archive() {
    const b = this.business();
    if (!b || !confirm(`Arquivar "${b.name}"? Ele some do seletor, mas nada é apagado.`)) return;
    this.state.archiveBusiness(b.id);
    this.toast.show('Negócio arquivado');
    this.router.navigateByUrl('/ajustes/negocios');
  }

  protected restore() {
    const b = this.business();
    if (!b) return;
    this.state.restoreBusiness(b.id);
    this.toast.show('Negócio restaurado');
  }
}
