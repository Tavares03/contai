import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EMOJI_CHOICES, SWATCHES } from '../../core/data/defaults';
import { FinanceStateService } from '../../core/data/finance-state.service';
import type { Category } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { PageHead } from '../../ui/page-head';

@Component({
  selector: 'app-categories',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon],
  template: `
    <div class="page narrow">
      <app-page-head title="Categorias" [back]="true" />

      @if (editingId()) {
        <form class="panel form" (submit)="$event.preventDefault(); save()" novalidate>
          <h2>{{ editingId() === 'new' ? 'Nova categoria' : 'Editar categoria' }}</h2>
          <div class="field">
            <label for="cat-name">Nome</label>
            <input id="cat-name" class="input" maxlength="24" [value]="name()" (input)="name.set($any($event.target).value)" placeholder="Ex.: Pets, Academia" />
            @if (submitted() && !name().trim()) {
              <span class="err">Dê um nome para a categoria.</span>
            }
          </div>
          <fieldset class="field" style="border: 0; padding: 0; margin: 0 0 16px">
            <legend class="label" style="margin-bottom: 8px">Ícone</legend>
            <div class="emojis">
              @for (e of emojis; track e) {
                <button type="button" [attr.aria-pressed]="icon() === e" (click)="icon.set(e)">{{ e }}</button>
              }
            </div>
          </fieldset>
          <fieldset class="field" style="border: 0; padding: 0; margin: 0 0 16px">
            <legend class="label" style="margin-bottom: 8px">Cor nos gráficos</legend>
            <div class="swatches">
              @for (s of swatches; track s) {
                <button type="button" [style.background]="theme.paint(s)" [attr.aria-pressed]="color() === s" [attr.aria-label]="'Cor ' + s" (click)="color.set(s)"></button>
              }
            </div>
          </fieldset>
          <div class="form-actions">
            <button type="submit" class="btn btn-dark">Salvar</button>
            <button type="button" class="btn btn-ghost" (click)="editingId.set(null)">Cancelar</button>
          </div>
          @if (editingId() !== 'new') {
            <button type="button" class="btn btn-danger btn-block" (click)="remove()"><app-icon name="archive" [size]="18" /> Remover categoria</button>
          }
        </form>
      } @else {
        <div class="add-row">
          <button type="button" class="btn btn-primary" (click)="openNew()"><app-icon name="plus" [size]="18" /> Nova categoria</button>
        </div>
      }

      <ul class="rows section">
        @for (c of state.activeCategories(); track c.id; let first = $first; let last = $last) {
          <li class="row">
            <span class="cat-dot" [style.background]="tint(theme.paint(c.color), 22)" aria-hidden="true">{{ c.icon }}</span>
            <span class="lb-info"><strong>{{ c.name }}</strong></span>
            <button type="button" class="icon-btn" [disabled]="first" (click)="state.moveCategory(c.id, -1)" [attr.aria-label]="'Subir ' + c.name"><app-icon name="chevron-up" [size]="18" /></button>
            <button type="button" class="icon-btn" [disabled]="last" (click)="state.moveCategory(c.id, 1)" [attr.aria-label]="'Descer ' + c.name"><app-icon name="chevron-down" [size]="18" /></button>
            <button type="button" class="icon-btn" (click)="openEdit(c)" [attr.aria-label]="'Editar ' + c.name"><app-icon name="edit" [size]="18" /></button>
          </li>
        }
      </ul>

      @if (archivedList().length) {
        <section class="section archived">
          <div class="section-title"><h2>Arquivadas</h2></div>
          <ul class="rows">
            @for (c of archivedList(); track c.id) {
              <li class="row">
                <span class="cat-dot" [style.background]="tint(theme.paint(c.color), 22)" aria-hidden="true">{{ c.icon }}</span>
                <span class="lb-info"><strong>{{ c.name }}</strong><span>Continua nos relatórios antigos.</span></span>
                <button type="button" class="btn btn-ghost" (click)="restore(c)"><app-icon name="restore" [size]="18" /> Reativar</button>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styleUrl: './settings-shared.scss',
})
export class CategoriesPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  protected readonly tint = tint;
  protected readonly emojis = EMOJI_CHOICES;
  protected readonly swatches = SWATCHES;

  protected readonly editingId = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly icon = signal(EMOJI_CHOICES[0]);
  protected readonly color = signal(SWATCHES[0]);
  protected readonly submitted = signal(false);
  protected readonly archivedList = computed(() => this.state.categories().filter((c) => c.archived));

  protected openNew() {
    this.editingId.set('new');
    this.name.set('');
    this.icon.set('📦');
    this.color.set(SWATCHES[this.state.activeCategories().length % SWATCHES.length]);
    this.submitted.set(false);
  }

  protected openEdit(c: Category) {
    this.editingId.set(c.id);
    this.name.set(c.name);
    this.icon.set(c.icon);
    this.color.set(c.color);
    this.submitted.set(false);
  }

  protected save() {
    this.submitted.set(true);
    if (!this.name().trim()) return;
    const id = this.editingId();
    const existing = this.state.categories().find((c) => c.id === id);
    this.state.saveCategory({
      id: existing?.id,
      order: existing?.order,
      name: this.name(),
      icon: this.icon(),
      color: this.color(),
    });
    this.toast.show(existing ? 'Categoria atualizada' : 'Categoria criada');
    this.editingId.set(null);
  }

  protected remove() {
    const c = this.state.categories().find((x) => x.id === this.editingId());
    if (!c || !confirm(`Remover a categoria "${c.name}"?`)) return;
    const r = this.state.removeCategory(c.id);
    this.toast.show(r === 'arquivado' ? 'Categoria arquivada: os gastos antigos continuam nela' : 'Categoria removida');
    this.editingId.set(null);
  }

  protected restore(c: Category) {
    this.state.restoreCategory(c.id);
    this.toast.show('Categoria reativada');
  }
}
