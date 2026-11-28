import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from './data/auth.service';
import { readLocalBackup } from './data/backup';
import { FinanceStateService } from './data/finance-state.service';
import { ToastService } from './toast.service';

const FLAG = 'contai.migrated.';

/**
 * Quem usou o app antes da nuvem tem os dados guardados no aparelho.
 * Depois do login, oferece enviar esses dados para a conta.
 */
@Injectable({ providedIn: 'root' })
export class MigrationService {
  private auth = inject(AuthService);
  private state = inject(FinanceStateService);
  private toast = inject(ToastService);
  private tick = signal(0);
  private dismissed = signal(false);

  readonly pending = computed(() => {
    this.tick();
    const user = this.auth.user();
    if (this.auth.mode !== 'cloud' || !user || !this.state.ready() || this.dismissed()) return null;
    try {
      if (localStorage.getItem(FLAG + user.uid)) return null;
      return readLocalBackup(localStorage);
    } catch {
      return null;
    }
  });

  send() {
    const backup = this.pending();
    const user = this.auth.user();
    if (!backup || !user) return;
    this.state.importBackup(backup);
    try {
      localStorage.setItem(FLAG + user.uid, new Date().toISOString());
    } catch {
      /* sem armazenamento: o aviso pode voltar, mas importar de novo não duplica */
    }
    this.tick.update((n) => n + 1);
    this.toast.show('Pronto! Os dados deste aparelho foram para a sua conta.');
  }

  /** Esconde só por agora; o aviso volta na próxima vez que o app abrir. */
  later() {
    this.dismissed.set(true);
  }
}
