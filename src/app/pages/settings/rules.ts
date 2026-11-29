import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { normalizeKey } from '../../core/import/categorize';
import type { CategoryRule } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { byId, categoryFrom, tint } from '../../core/view';
import { Icon } from '../../ui/icon';
import { PageHead } from '../../ui/page-head';

type Mode = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; id: string };

/** Nomes do extrato que o app já sabe categorizar. */
@Component({
  selector: 'app-rules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, RouterLink],
  styleUrl: './settings-shared.scss',
  template: `
    <div class="page narrow">
      <app-page-head title="Nomes do extrato" [back]="true" />

      <p class="intro">
        Quando um nome estranho do extrato (como <strong>PG *GUILHERME</strong> de um estacionamento) é lembrado, as próximas
        importações já entram na categoria certa, com o nome que você escolher. Números e códigos que mudam a cada compra são
        ignorados.
      </p>

      @if (mode().kind !== 'closed') {
        <form class="panel form" (submit)="$event.preventDefault(); save()" novalidate>
          <h2>{{ mode().kind === 'new' ? 'Lembrar um nome' : 'Editar nome lembrado' }}</h2>
          <div class="field">
            <label for="r-key">Como aparece no extrato</label>
            <input
              id="r-key"
              class="input"
              maxlength="80"
              placeholder="Ex.: PG *GUILHERME"
              [value]="key()"
              (input)="key.set($any($event.target).value)"
              [readOnly]="mode().kind === 'edit'"
            />
            @if (mode().kind === 'new' && key().trim()) {
              <span class="hint">O app procura por: <strong>{{ normalized() || '—' }}</strong></span>
            }
            @if (submitted() && !normalized()) {
              <span class="err">Digite o texto do extrato (com pelo menos uma palavra).</span>
            }
          </div>
          <div class="field">
            <label for="r-cat">Categoria</label>
            <select id="r-cat" class="input" (change)="categoryId.set($any($event.target).value)">
              <option value="" [selected]="!categoryId()">Escolha…</option>
              @for (c of state.activeCategories(); track c.id) {
                <option [value]="c.id" [selected]="c.id === categoryId()">{{ c.icon }} {{ c.name }}</option>
              }
            </select>
            @if (submitted() && !categoryId()) {
              <span class="err">Escolha a categoria.</span>
            }
          </div>
          @if (state.brands().length) {
            <div class="field">
              <label for="r-brand">Marca (opcional)</label>
              <select id="r-brand" class="input" (change)="brandId.set($any($event.target).value || null)">
                <option value="" [selected]="!brandId()">A marca do arquivo importado</option>
                @for (b of state.brands(); track b.id) {
                  <option [value]="b.id" [selected]="b.id === brandId()">{{ b.name }}</option>
                }
              </select>
            </div>
          }

          <div class="field">
            <label for="r-name">Nome no app (opcional)</label>
            <input
              id="r-name"
              class="input"
              maxlength="60"
              placeholder="Ex.: Estacionamento"
              [value]="name()"
              (input)="name.set($any($event.target).value)"
            />
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-dark">Salvar</button>
            <button type="button" class="btn btn-ghost" (click)="close()">Cancelar</button>
          </div>
          @if (mode().kind === 'edit') {
            <button type="button" class="btn btn-danger btn-block" (click)="remove()">
              <app-icon name="trash" [size]="18" /> Esquecer este nome
            </button>
          }
        </form>
      } @else {
        <div class="add-row">
          <button type="button" class="btn btn-primary" (click)="openNew()"><app-icon name="plus" [size]="18" /> Lembrar um nome</button>
          <a class="btn btn-ghost" routerLink="/importar"><app-icon name="file-up" [size]="18" /> Importar extrato</a>
        </div>
      }

      <section class="section">
        @if (state.rules().length) {
          <ul class="rows">
            @for (r of state.rules(); track r.id) {
              <li>
                <button type="button" class="row list-btn" (click)="openEdit(r)">
                  <span class="cat-dot" [style.background]="tint(theme.paint(cat(r.categoryId).color), 22)" aria-hidden="true">{{ cat(r.categoryId).icon }}</span>
                  <span class="lb-info">
                    <strong class="key">{{ r.key }}</strong>
                    <span>{{ r.name ? r.name + ' · ' : '' }}{{ cat(r.categoryId).name }}{{ brandName(r.brandId) }}</span>
                  </span>
                  <app-icon name="chevron-right" [size]="18" />
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="muted">
            Nenhum nome lembrado ainda. Ao categorizar um gasto pendente do extrato, o app pergunta se deve lembrar o nome.
          </p>
        }
      </section>
    </div>
  `,
  styles: `
    .key {
      font-family: ui-monospace, 'SF Mono', Menlo, monospace;
      font-size: 0.88rem;
      word-break: break-word;
    }
  `,
})
export class RulesPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  protected readonly tint = tint;

  protected readonly mode = signal<Mode>({ kind: 'closed' });
  protected readonly key = signal('');
  protected readonly categoryId = signal('');
  protected readonly name = signal('');
  protected readonly submitted = signal(false);
  protected readonly brandId = signal<string | null>(null);

  protected brandName(id?: string | null): string {
    if (!id) return '';
    const b = this.state.currentBusiness()?.brands.find((x) => x.id === id);
    return b ? ` · ${b.name}` : '';
  }
  protected readonly normalized = computed(() => {
    const m = this.mode();
    return m.kind === 'edit' ? this.key() : normalizeKey(this.key());
  });

  private readonly cats = computed(() => byId(this.state.categories()));
  protected cat(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected openNew() {
    this.mode.set({ kind: 'new' });
    this.key.set('');
    this.categoryId.set('');
    this.name.set('');
    this.brandId.set(null);
    this.submitted.set(false);
  }

  protected openEdit(r: CategoryRule) {
    this.mode.set({ kind: 'edit', id: r.id });
    this.key.set(r.key);
    this.categoryId.set(r.categoryId);
    this.name.set(r.name ?? '');
    this.brandId.set(r.brandId ?? null);
    this.submitted.set(false);
  }

  protected close() {
    this.mode.set({ kind: 'closed' });
  }

  protected save() {
    this.submitted.set(true);
    if (!this.normalized() || !this.categoryId()) return;
    const m = this.mode();
    const n = this.state.saveRule(
      this.normalized(),
      this.categoryId(),
      this.name(),
      m.kind === 'edit' ? m.id : undefined,
      this.brandId(),
    );
    this.toast.show(n ? `Nome salvo · ${n} pendente${n === 1 ? '' : 's'} já organizado${n === 1 ? '' : 's'}` : 'Nome salvo');
    this.close();
  }

  protected remove() {
    const m = this.mode();
    if (m.kind !== 'edit') return;
    if (!confirm('Esquecer este nome? Os gastos já lançados não mudam.')) return;
    this.state.deleteRule(m.id);
    this.toast.show('Nome esquecido');
    this.close();
  }
}
