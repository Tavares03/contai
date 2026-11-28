import { inject, Injectable, signal } from '@angular/core';
import { SwUpdate, type VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/**
 * Mantém o app instalado (tela de início) sempre na versão mais nova.
 * - Ao abrir o app, se houver versão nova, recarrega sozinho em seguida.
 * - Com o app aberto há mais tempo, mostra um aviso para atualizar com um toque
 *   (para não perder um gasto que esteja sendo digitado).
 */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private sw = inject(SwUpdate, { optional: true });
  private startedAt = Date.now();
  readonly ready = signal(false);

  constructor() {
    const sw = this.sw;
    if (!sw?.isEnabled) return;

    sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => {
        if (Date.now() - this.startedAt < 15_000) this.apply();
        else this.ready.set(true);
      });
    sw.unrecoverable.subscribe(() => location.reload());

    const check = () => sw.checkForUpdate().catch(() => undefined);
    // No iPhone o app instalado volta do segundo plano sem recarregar: confere ao voltar.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    setInterval(check, 30 * 60 * 1000);
  }

  async apply() {
    try {
      await this.sw?.activateUpdate();
    } finally {
      location.reload();
    }
  }
}
