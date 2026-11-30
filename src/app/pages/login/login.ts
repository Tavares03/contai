import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/data/auth.service';
import { Icon } from '../../ui/icon';
import { Mascot } from '../../ui/mascot/mascot';
import { DEFAULT_LOOK, type MascotLook } from '../../core/models';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, Mascot],
  template: `
    <div class="login">
      <section class="hero">
        <app-mascot class="login-mascot" emotion="confiante" [look]="look" />
        <h1>Contaí</h1>
        <p>Seus gastos, rendas e cartões guardados com segurança na sua conta.</p>
      </section>

      <div class="box">
        <div class="segmented tabs" role="group" aria-label="Entrar ou criar conta">
          <button
            type="button"
            [attr.aria-pressed]="mode() === 'entrar'"
            (click)="setMode('entrar')"
          >
            Entrar
          </button>
          <button type="button" [attr.aria-pressed]="mode() === 'criar'" (click)="setMode('criar')">
            Criar conta
          </button>
        </div>

        <form (submit)="$event.preventDefault(); submit()" novalidate>
          <div class="field">
            <label for="email">E-mail</label>
            <input
              id="email"
              class="input"
              type="email"
              autocomplete="email"
              inputmode="email"
              [value]="email()"
              (input)="email.set($any($event.target).value)"
            />
          </div>
          <div class="field">
            <label for="pw">Senha</label>
            <input
              id="pw"
              class="input"
              type="password"
              [attr.autocomplete]="mode() === 'entrar' ? 'current-password' : 'new-password'"
              [value]="password()"
              (input)="password.set($any($event.target).value)"
            />
            @if (mode() === 'criar') {
              <span class="hint">Pelo menos 6 caracteres.</span>
            }
          </div>
          @if (error()) {
            <p class="err" role="alert"><app-icon name="alert" [size]="16" /> {{ error() }}</p>
          }
          @if (info()) {
            <p class="info" role="status"><app-icon name="mail" [size]="16" /> {{ info() }}</p>
          }
          <button type="submit" class="btn btn-primary btn-block" [disabled]="busy()">
            {{ mode() === 'entrar' ? 'Entrar' : 'Criar conta' }}
          </button>
        </form>

        @if (mode() === 'entrar') {
          <div class="links">
            <button type="button" (click)="reset()">Esqueci a senha</button>
          </div>
        }

        @if (iosApp) {
          <p class="note">No app instalado no iPhone, entre com e-mail e senha.</p>
        } @else {
          <p class="or"><span>ou</span></p>
          <button
            type="button"
            class="btn btn-ghost btn-block"
            [disabled]="busy()"
            (click)="google()"
          >
            <span class="g" aria-hidden="true">G</span> Continuar com Google
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .login {
      min-height: 100vh;
      max-width: 460px;
      margin: 0 auto;
      padding: calc(var(--safe-top) + 24px) 16px calc(var(--safe-bottom) + 24px);
    }
    .login-mascot {
      width: 120px;
      margin: -8px 0 -4px;
    }
    .hero {
      padding: 28px 22px;
      border-radius: var(--radius-xl);
      background: var(--butter);
      color: var(--butter-ink);
      margin-bottom: 24px;
      h1 {
        font-size: 2.4rem;
        margin: 14px 0 6px;
      }
    }
    .g {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--bg);
      color: var(--ink);
      font-weight: 800;
      font-size: 0.85rem;
    }
    .tabs {
      margin-bottom: 16px;
    }
    .note {
      margin-top: 20px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: var(--surface-2);
      color: var(--ink-2);
      font-size: 0.88rem;
      text-align: center;
    }
    .or {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 20px 0;
      color: var(--muted);
      font-size: 0.85rem;
      &::before,
      &::after {
        content: '';
        flex: 1;
        border-top: 1px solid var(--line-strong);
      }
    }
    .err,
    .info {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 12px;
      font-size: 0.9rem;
      font-weight: 600;
    }
    .err {
      color: var(--neg);
    }
    .info {
      color: var(--pos);
    }
    .links {
      display: grid;
      justify-items: center;
      gap: 4px;
      margin-top: 16px;
      button {
        min-height: 44px;
        border: 0;
        background: transparent;
        font-weight: 600;
        color: var(--ink-2);
        text-decoration: underline;
      }
    }
  `,
})
export class LoginPage {
  /** Na entrada ele aparece no estilo: boné virado e corrente. */
  protected readonly look: MascotLook = {
    ...DEFAULT_LOOK,
    items: {
      head: { id: 'bone-tras', color: 'black' },
      eyes: { id: 'sol-retangular' },
      neck: { id: 'corrente-ouro' },
      feet: { id: 'street', color: 'cream' },
    },
  };
  private auth = inject(AuthService);
  private router = inject(Router);
  protected readonly mode = signal<'entrar' | 'criar'>('entrar');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  /** App instalado na tela de início do iPhone: o login com Google por janela não é confiável ali. */
  protected readonly iosApp =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod/.test(navigator.userAgent) &&
    ((navigator as Navigator & { standalone?: boolean }).standalone === true ||
      matchMedia('(display-mode: standalone)').matches);

  private async run(fn: () => Promise<void>, after?: () => void) {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    try {
      await fn();
      if (after) after();
      else this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected google() {
    this.run(() => this.auth.signInGoogle());
  }

  protected submit() {
    const email = this.email().trim();
    if (!email || !this.password()) {
      this.error.set('Preencha e-mail e senha.');
      return;
    }
    this.run(() =>
      this.mode() === 'entrar'
        ? this.auth.signInEmail(email, this.password())
        : this.auth.signUpEmail(email, this.password()),
    );
  }

  protected reset() {
    const email = this.email().trim();
    if (!email) {
      this.error.set('Digite seu e-mail acima para receber o link de nova senha.');
      return;
    }
    this.run(
      () => this.auth.resetPassword(email),
      () => this.info.set('Enviamos um link para criar uma nova senha. Confira seu e-mail.'),
    );
  }

  protected setMode(m: 'entrar' | 'criar') {
    this.mode.set(m);
    this.error.set(null);
    this.info.set(null);
  }
}
