import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** For pages that also people without a role may open. */
export const signedInGuard: CanActivateFn = async (_route, state) => {
  const authService = inject(AuthService);
  return authService.currentUser() || (await authService.loadUser()) ? true : authService.askToSignIn(state.url);
};

export const authGuard: CanActivateFn = async (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Use the cached signal first — avoids redundant HTTP request on every navigation.
  // APP_INITIALIZER already called loadUser() at startup; if the signal is still null
  // after initialization we perform one fresh load (handles hard refresh edge case).
  let user = authService.currentUser();

  if (!user) {
    user = await authService.loadUser();
  }

  if (!user) {
    return authService.askToSignIn(state.url);
  }

  // Google and GitHub always come back to the first page.
  const wanted = authService.takeWanted();
  if (wanted && wanted !== state.url) {
    return router.parseUrl(wanted);
  }

  // People without a role yet can only ask for access.
  if (user.role === 'viewer') {
    return router.createUrlTree(['/auth/pending']);
  }

  return true;
};
