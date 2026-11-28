import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/data/auth.service';
import { Icon } from '../../ui/icon';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="login">
      <section class="hero">
        <span class="stick" aria-hidden="true"></span>
        <h1>Manteiga</h1>
        <p>Seus gastos, rendas e cartões guardados com segurança na sua conta.</p>
      </section>

      <div class="box">
        <button type="button" class="btn btn-dark btn-block" [disabled]="busy()" (click)="google()">
          <span class="g" aria-hidden="true">G</span> Entrar com Google
        </button>

        <p class="or"><span>ou com e-mail</span></p>

        <form (submit)="$event.preventDefault(); submit()" novalidate>
          <div class="field">
            <label for="email">E-mail</label>
            <input id="email" class="input" type="email" autocomplete="email" inputmode="email" [value]="email()" (input)="email.set($any($event.target).value)" />
          </div>
          <div class="field">
            <label for="pw">Senha</label>
            <input id="pw" class="input" type="password" [attr.autocomplete]="mode() === 'entrar' ? 'current-password' : 'new-password'" [value]="password()" (input)="password.set($any($event.target).value)" />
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

        <div class="links">
          <button type="button" (click)="toggle()">
            {{ mode() === 'entrar' ? 'Não tem conta? Criar conta' : 'Já tem conta? Entrar' }}
          </button>
          @if (mode() === 'entrar') {
            <button type="button" (click)="reset()">Esqueci a senha</button>
          }
        </div>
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
    .stick {
      display: block;
      width: 64px;
      height: 40px;
      border-radius: 10px;
      background: linear-gradient(180deg, #fff6d1 0 60%, var(--butter-deep) 60%);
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
  private auth = inject(AuthService);
  private router = inject(Router);
  protected readonly mode = signal<'entrar' | 'criar'>('entrar');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);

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

  protected toggle() {
    this.mode.update((m) => (m === 'entrar' ? 'criar' : 'entrar'));
    this.error.set(null);
    this.info.set(null);
  }
}
