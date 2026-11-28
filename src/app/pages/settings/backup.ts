import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/data/auth.service';
import { parseBackupText } from '../../core/data/backup';
import { FinanceStateService } from '../../core/data/finance-state.service';
import { todayISO } from '../../core/dates';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { PageHead } from '../../ui/page-head';

const LAST_EXPORT = 'manteiga.lastExport';

@Component({
  selector: 'app-backup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHead, Icon],
  template: `
    <div class="page narrow">
      <app-page-head title="Backup" [back]="true" />

      @if (auth.mode === 'local') {
        <div class="panel warn">
          <app-icon name="cloud-off" />
          <p>
            <strong>Seus dados estão só neste aparelho.</strong> Se o celular for perdido, trocado ou o navegador for limpo,
            eles se perdem. Baixe um backup de vez em quando ou configure a nuvem (Firebase) — o passo a passo está no
            README do projeto.
          </p>
        </div>
      } @else {
        <div class="panel ok">
          <app-icon name="shield" />
          <p>
            <strong>Seus dados ficam na nuvem</strong> e sincronizam sozinhos. O backup é uma cópia extra, guardada onde
            você quiser.
          </p>
        </div>
      }

      <section class="section">
        <div class="section-title"><h2>Baixar backup</h2></div>
        <p class="intro">Um arquivo .json com todos os gastos, rendas, cartões, categorias e metas.</p>
        <button type="button" class="btn btn-dark btn-block" (click)="download()">
          <app-icon name="download" [size]="20" /> Baixar backup agora
        </button>
        @if (lastExport()) {
          <p class="muted small">Último backup baixado neste aparelho: {{ lastExport() }}</p>
        }
      </section>

      <section class="section">
        <div class="section-title"><h2>Importar backup</h2></div>
        <p class="intro">
          Os itens do arquivo são adicionados aos que você já tem. Itens iguais (mesmo gasto, mesma renda) são
          atualizados, não duplicados.
        </p>
        <label class="btn btn-ghost btn-block file">
          <app-icon name="upload" [size]="20" /> Escolher arquivo de backup
          <input type="file" accept="application/json,.json" (change)="pick($event)" />
        </label>
        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }
      </section>
    </div>
  `,
  styleUrl: './settings-shared.scss',
  styles: `
    .warn,
    .ok {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      font-size: 0.92rem;
    }
    .warn {
      background: var(--warn-bg);
      border-color: transparent;
      color: var(--ink);
    }
    .ok {
      background: var(--pos-bg);
      border-color: transparent;
    }
    .small {
      font-size: 0.85rem;
      margin-top: 8px;
    }
    .file {
      position: relative;
      input {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
      }
    }
    .err {
      margin-top: 10px;
    }
  `,
})
export class BackupPage {
  protected auth = inject(AuthService);
  private state = inject(FinanceStateService);
  private toast = inject(ToastService);
  protected readonly error = signal<string | null>(null);
  protected readonly lastExport = signal<string | null>(this.readLast());

  private readLast(): string | null {
    try {
      return localStorage.getItem(LAST_EXPORT);
    } catch {
      return null;
    }
  }

  protected download() {
    const data = this.state.exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manteiga-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    const when = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    try {
      localStorage.setItem(LAST_EXPORT, when);
    } catch {
      /* ignora */
    }
    this.lastExport.set(when);
    this.toast.show('Backup baixado');
  }

  protected async pick(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.error.set(null);
    if (!file) return;
    try {
      const backup = parseBackupText(await file.text());
      const d = backup.data;
      const ok = confirm(
        `Importar ${d.expenses.length} gastos, ${d.incomes.length} rendas, ${d.cards.length} cartões e ${d.categories.length} categorias?`,
      );
      if (!ok) return;
      const n = this.state.importBackup(backup);
      this.toast.show(`Backup importado (${n} itens)`);
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }
}
