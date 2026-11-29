import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { shortDate, todayISO } from '../../core/dates';
import {
  decodeStatement,
  detectCsvMapping,
  looksLikeOfx,
  looksLikePdf,
  parseCsv,
  parseOfx,
  rowsFromCsv,
  type CsvMapping,
  type CsvTable,
  type RawTx,
  type StatementKind,
} from '../../core/import/parse';
import { buildPlan, guessExpensesPositive, planToEntries, type ImportRow, type ImportSource } from '../../core/import/plan';
import { formatBRL } from '../../core/money';
import { PENDING_CATEGORY_ID } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { byId, categoryFrom, METHOD_LABEL } from '../../core/view';
import { Icon } from '../../ui/icon';
import { BrlPipe } from '../../ui/money.pipe';
import { PageHead } from '../../ui/page-head';

const MAX_BYTES = 5 * 1024 * 1024;

interface Loaded {
  fileName: string;
  format: 'ofx' | 'csv';
  /** OFX: o próprio arquivo diz se é cartão ou conta. */
  ofxKind: StatementKind | null;
  ofxRows: RawTx[];
  table: CsvTable | null;
}

type PlanRow = ImportRow & { remember: boolean };
type Group = { id: string; title: string; hint: string; rows: PlanRow[]; open: boolean };

@Component({
  selector: 'app-import',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon, BrlPipe, RouterLink],
  templateUrl: './import.html',
  styleUrl: './import.scss',
})
export class ImportPage {
  protected state = inject(FinanceStateService);
  protected theme = inject(ThemeService);
  private toast = inject(ToastService);
  private router = inject(Router);
  protected readonly shortDate = shortDate;
  protected readonly words = this.state.words;
  protected readonly biz = this.state.isBusiness;
  protected readonly pendingId = PENDING_CATEGORY_ID;

  protected readonly loaded = signal<Loaded | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly reading = signal(false);
  /** Origem escolhida: id do cartão de crédito, ou 'conta'. */
  protected readonly sourceChoice = signal<string | null>(null);
  protected readonly debitCardId = signal<string | null>(null);
  protected readonly mapping = signal<CsvMapping | null>(null);
  protected readonly showMapping = signal(false);
  protected readonly flip = signal(false);
  /** Mudanças do usuário por linha. */
  protected readonly edits = signal<
    Record<string, { include?: boolean; categoryId?: string; remember?: boolean; brandId?: string | null }>
  >({});
  /** Marca do arquivo inteiro (negócio com marcas); null = Geral. */
  protected readonly fileBrand = signal<string | null>(this.state.defaultBrandId());
  protected readonly openGroups = signal<Record<string, boolean>>({});

  protected readonly creditCards = computed(() => this.state.activeCards().filter((c) => c.hasCredit));
  protected readonly debitCards = computed(() => this.state.activeCards().filter((c) => c.hasDebit));
  private readonly cats = computed(() => byId(this.state.categories()));

  protected readonly source = computed<ImportSource | null>(() => {
    const choice = this.sourceChoice();
    if (!choice) return null;
    const brandId = this.state.brands().length ? this.fileBrand() : null;
    if (choice === 'conta') return { kind: 'conta', cardId: this.debitCardId(), brandId };
    return { kind: 'cartao', cardId: choice, brandId };
  });

  protected readonly csvPreview = computed(() => {
    const t = this.loaded()?.table;
    if (!t) return null;
    const m = this.mapping();
    const start = m ? m.headerRow + 1 : 0;
    const header = m && m.headerRow >= 0 ? t.rows[m.headerRow] : null;
    const cols = Math.max(...t.rows.slice(0, 20).map((r) => r.length));
    return {
      cols: Array.from({ length: cols }, (_, i) => ({ index: i, label: header?.[i] || `Coluna ${i + 1}` })),
      rows: t.rows.slice(start, start + 4),
    };
  });

  protected readonly raw = computed<{ rows: RawTx[]; skipped: number }>(() => {
    const l = this.loaded();
    if (!l) return { rows: [], skipped: 0 };
    if (l.format === 'ofx') return { rows: l.ofxRows, skipped: 0 };
    const m = this.mapping();
    return m && l.table ? rowsFromCsv(l.table, m, todayISO()) : { rows: [], skipped: 0 };
  });

  protected readonly autoPositive = computed(() => guessExpensesPositive(this.raw().rows));

  private readonly basePlan = computed<ImportRow[]>(() => {
    const src = this.source();
    const raw = this.raw().rows;
    if (!src || !raw.length) return [];
    return buildPlan(raw, {
      source: src,
      space: this.state.space(),
      expenses: this.state.expenses(),
      incomes: this.state.incomes(),
      rules: this.state.rules(),
      categories: this.state.categories(),
      brands: this.state.brands(),
      expensesPositive: this.flip() ? !this.autoPositive() : this.autoPositive(),
    });
  });

  /** Plano com as escolhas do usuário aplicadas. */
  protected readonly plan = computed<PlanRow[]>(() => {
    const e = this.edits();
    return this.basePlan().map((r) => {
      const x = e[r.uid];
      if (!x) return { ...r, remember: false };
      const categoryId = x.categoryId ?? r.categoryId;
      return {
        ...r,
        include: x.include ?? r.include,
        brandId: x.brandId !== undefined ? x.brandId : r.brandId,
        categoryId,
        categorySource: x.categoryId ? 'manual' : r.categorySource,
        remember: !!x.categoryId && x.categoryId !== PENDING_CATEGORY_ID && !!r.key && (x.remember ?? true),
      };
    });
  });

  protected readonly groups = computed<Group[]>(() => {
    const open = this.openGroups();
    const p = this.plan();
    const list: Group[] = [
      {
        id: 'novo',
        title: 'Novos',
        hint: 'Entram no app. Desmarque o que não quiser.',
        rows: p.filter((r) => r.status === 'novo'),
        open: open['novo'] ?? true,
      },
      {
        id: 'repetido',
        title: 'Parece que você já lançou',
        hint: 'Mesmo valor e data parecida de algo lançado à mão. Ficam de fora (marque se forem outra compra).',
        rows: p.filter((r) => r.status === 'repetido'),
        open: open['repetido'] ?? true,
      },
      {
        id: 'importado',
        title: 'Já estão no app',
        hint: 'Vieram de uma importação anterior.',
        rows: p.filter((r) => r.status === 'importado' || r.status === 'parcela'),
        open: open['importado'] ?? false,
      },
      {
        id: 'ignorado',
        title: 'Ignorados',
        hint: 'Não são gastos (ou já entram por outro caminho). Marque se quiser lançar mesmo assim.',
        rows: p.filter((r) => r.status === 'ignorado'),
        open: open['ignorado'] ?? false,
      },
    ];
    return list.filter((g) => g.rows.length);
  });

  protected readonly toImport = computed(() => this.plan().filter((r) => r.include));
  protected readonly counts = computed(() => {
    const rows = this.toImport();
    return {
      gastos: rows.filter((r) => r.kind === 'gasto').length,
      entradas: rows.filter((r) => r.kind !== 'gasto').length,
      pendentes: rows.filter((r) => r.kind === 'gasto' && r.categoryId === PENDING_CATEGORY_ID).length,
      total: rows.filter((r) => r.kind === 'gasto').reduce((s, r) => s + r.amount, 0),
      lembrar: rows.filter((r) => r.remember).length,
    };
  });

  /** Aviso quando o arquivo é de um tipo e a origem escolhida é de outro. */
  protected readonly kindMismatch = computed(() => {
    const k = this.loaded()?.ofxKind;
    const src = this.source();
    if (!k || !src || k === src.kind) return null;
    return k === 'cartao' ? 'Esse arquivo parece ser a fatura de um cartão.' : 'Esse arquivo parece ser o extrato de uma conta.';
  });

  protected category(id: string) {
    return categoryFrom(this.cats(), id);
  }

  protected kindLabel(r: ImportRow): string {
    if (r.kind === 'venda') return 'Venda';
    if (r.kind === 'renda') return 'Renda avulsa';
    return METHOD_LABEL[r.method];
  }

  protected parcelText(r: ImportRow): string | null {
    if (!r.installment) return null;
    return `Parcela ${r.installment.index}/${r.installment.count} · compra de ${r.installment.count}x de ${formatBRL(r.lineAmount)}`;
  }

  // ---------- Arquivo ----------
  protected async onFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set(null);
    if (file.size > MAX_BYTES) {
      this.error.set('Esse arquivo é grande demais (mais de 5 MB). Exporte um período menor.');
      return;
    }
    this.reading.set(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      this.load(file.name, bytes);
    } catch {
      this.error.set('Não foi possível ler esse arquivo.');
    } finally {
      this.reading.set(false);
    }
  }

  /** Público para testes. */
  load(fileName: string, bytes: Uint8Array) {
    this.edits.set({});
    this.flip.set(false);
    this.showMapping.set(false);
    if (looksLikePdf(bytes)) {
      this.loaded.set(null);
      this.error.set('PDF ainda não dá para ler. No app do banco, exporte o extrato em OFX ou CSV.');
      return;
    }
    const text = decodeStatement(bytes);
    const today = todayISO();
    if (looksLikeOfx(text)) {
      const ofx = parseOfx(text, today);
      if (!ofx.rows.length) {
        this.loaded.set(null);
        this.error.set('O arquivo OFX não tem lançamentos nesse período.');
        return;
      }
      this.loaded.set({ fileName, format: 'ofx', ofxKind: ofx.kind, ofxRows: ofx.rows, table: null });
      this.mapping.set(null);
      this.preselect(ofx.kind);
      return;
    }
    const table = parseCsv(text);
    if (table.rows.length < 2) {
      this.loaded.set(null);
      this.error.set('Não encontrei lançamentos nesse arquivo. Use o extrato em OFX ou CSV.');
      return;
    }
    const mapping = detectCsvMapping(table, today);
    this.loaded.set({ fileName, format: 'csv', ofxKind: null, ofxRows: [], table });
    this.mapping.set(mapping ?? this.blankMapping(table));
    this.showMapping.set(!mapping);
    this.preselect(null);
  }

  private blankMapping(table: CsvTable): CsvMapping {
    const cols = Math.max(...table.rows.slice(0, 10).map((r) => r.length));
    return { headerRow: 0, date: 0, text: [Math.min(1, cols - 1)], amount: Math.min(2, cols - 1), credit: null, debit: null, id: null };
  }

  private preselect(kind: StatementKind | null) {
    const credit = this.creditCards();
    const current = this.sourceChoice();
    if (kind === 'conta') this.sourceChoice.set('conta');
    else if (kind === 'cartao') {
      if (!current || current === 'conta') this.sourceChoice.set(credit.length === 1 ? credit[0].id : null);
    } else if (!current && !credit.length) this.sourceChoice.set('conta');
  }

  protected reset() {
    this.loaded.set(null);
    this.error.set(null);
    this.edits.set({});
  }

  // ---------- Colunas do CSV ----------
  protected readonly skipOptions = Array.from({ length: 11 }, (_, i) => i);

  protected setColumn(role: 'date' | 'text' | 'amount' | 'skip', value: string) {
    const m = this.mapping();
    if (!m) return;
    const n = parseInt(value, 10);
    // "Pular N linhas": a última pulada é o cabeçalho.
    if (role === 'skip') this.mapping.set({ ...m, headerRow: n - 1 });
    else if (role === 'text') this.mapping.set({ ...m, text: [n] });
    else if (role === 'amount') this.mapping.set({ ...m, amount: n, credit: null, debit: null });
    else this.mapping.set({ ...m, date: n });
    this.edits.set({});
  }

  // ---------- Revisão ----------
  protected setSource(id: string) {
    this.sourceChoice.set(id);
    this.edits.set({});
  }

  protected toggleFlip() {
    this.flip.update((v) => !v);
    this.edits.set({});
  }

  protected toggleGroup(id: string, open: boolean) {
    this.openGroups.update((m) => ({ ...m, [id]: !open }));
  }

  protected setInclude(r: ImportRow, include: boolean) {
    this.edits.update((m) => ({ ...m, [r.uid]: { ...m[r.uid], include } }));
  }

  protected setCategory(r: ImportRow, categoryId: string) {
    this.edits.update((m) => ({ ...m, [r.uid]: { ...m[r.uid], categoryId, include: m[r.uid]?.include ?? true } }));
  }

  protected setRowBrand(r: ImportRow, value: string) {
    this.edits.update((m) => ({ ...m, [r.uid]: { ...m[r.uid], brandId: value || null } }));
  }

  protected setFileBrand(value: string) {
    this.fileBrand.set(value || null);
    this.edits.set({});
  }

  protected brandName(id: string | null): string {
    return id ? (this.state.brands().find((b) => b.id === id)?.name ?? 'Geral') : 'Geral';
  }

  protected setRemember(r: ImportRow, remember: boolean) {
    this.edits.update((m) => ({ ...m, [r.uid]: { ...m[r.uid], remember } }));
  }

  protected setAll(group: Group, include: boolean) {
    this.edits.update((m) => {
      const next = { ...m };
      for (const r of group.rows) next[r.uid] = { ...next[r.uid], include };
      return next;
    });
  }

  protected doImport() {
    const src = this.source();
    if (!src) return;
    const rows = this.plan();
    const { expenses, incomes, linked } = planToEntries(rows, src);
    if (!expenses.length && !incomes.length) {
      this.toast.show('Nada marcado para importar.', 'erro');
      return;
    }
    this.state.importEntries(expenses, incomes, linked);
    // Nomes que o usuário pediu para lembrar.
    // O nome lembrado guarda a marca só quando ela é diferente da marca do arquivo.
    const remembered = new Map<string, { categoryId: string; brandId: string | null }>();
    for (const r of rows) {
      if (!r.include || !r.remember || !r.key) continue;
      const brand = r.brandId && r.brandId !== (src.brandId ?? null) ? r.brandId : null;
      remembered.set(r.key, { categoryId: r.categoryId, brandId: brand });
    }
    for (const [key, v] of remembered) this.state.saveRule(key, v.categoryId, null, undefined, v.brandId);

    const pending = expenses.filter((e) => e.pending).length;
    const parts = [`${expenses.length} ${expenses.length === 1 ? this.words().expense : this.words().expenses}`];
    if (incomes.length) parts.push(`${incomes.length} ${this.biz() ? (incomes.length === 1 ? 'venda' : 'vendas') : incomes.length === 1 ? 'renda' : 'rendas'}`);
    this.toast.show(`Importado: ${parts.join(' e ')}${pending ? ` · ${pending} sem categoria` : ''}`);
    this.router.navigateByUrl(pending ? '/pendentes' : this.biz() && incomes.length && !expenses.length ? '/vendas' : '/gastos');
  }
}
