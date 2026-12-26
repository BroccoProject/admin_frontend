import { Component, computed, inject, signal } from '@angular/core';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';

@Component({ selector: 'app-auth-pending', templateUrl: './auth-pending.html' })
export class AuthPendingPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(Api);
  protected readonly status = computed(() => this.auth.currentUser()?.access_status ?? 'not_registered');
  protected readonly busy = signal(false);

  protected async request(): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.post('/access-requests', { email: this.auth.currentUser()?.email, message: '' });
      await this.auth.loadUser();
    } finally {
      this.busy.set(false);
    }
  }
}
