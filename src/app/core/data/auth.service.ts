import { Injectable, signal } from '@angular/core';
import { firebaseConfig } from '../../../environments/firebase.config';
import type { AppUser } from './cloud';
import type { Store } from './store';

type CloudModule = typeof import('./cloud');

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly mode: 'local' | 'cloud' = firebaseConfig ? 'cloud' : 'local';
  /** undefined = ainda verificando; null = sem login. */
  readonly user = signal<AppUser | null | undefined>(this.mode === 'local' ? null : undefined);
  private cloudModule: Promise<CloudModule> | null = null;

  constructor() {
    if (this.mode === 'cloud') {
      this.cloud()
        .then((c) => c.onUser((u) => this.user.set(u)))
        .catch((err) => {
          console.error(err);
          this.user.set(null);
        });
    }
  }

  private cloud(): Promise<CloudModule> {
    this.cloudModule ??= import('./cloud').then((m) => {
      m.init(firebaseConfig!);
      return m;
    });
    return this.cloudModule;
  }

  async cloudStore(uid: string): Promise<Store> {
    return (await this.cloud()).createStore(uid);
  }

  private async run(fn: (c: CloudModule) => Promise<void>) {
    const c = await this.cloud();
    try {
      await fn(c);
    } catch (err) {
      throw new Error(c.authErrorMessage(err));
    }
  }

  signInGoogle() {
    return this.run((c) => c.signInGoogle());
  }
  signInEmail(email: string, password: string) {
    return this.run((c) => c.signInEmail(email, password));
  }
  signUpEmail(email: string, password: string) {
    return this.run((c) => c.signUpEmail(email, password));
  }
  resetPassword(email: string) {
    return this.run((c) => c.resetPassword(email));
  }
  signOut() {
    return this.run((c) => c.signOut());
  }
}
