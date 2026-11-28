import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Router, type CanActivateFn } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { AuthService } from './data/auth.service';

/** No modo nuvem, só entra quem fez login. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.mode === 'local') return true;
  return toObservable(auth.user).pipe(
    filter((u) => u !== undefined),
    take(1),
    map((u) => (u ? true : router.createUrlTree(['/entrar']))),
  );
};

/** Tela de login só faz sentido no modo nuvem e sem login. */
export const loginGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.mode === 'local') return router.createUrlTree(['/']);
  return toObservable(auth.user).pipe(
    filter((u) => u !== undefined),
    take(1),
    map((u) => (u ? router.createUrlTree(['/']) : true)),
  );
};
