import { Component, computed, inject, signal } from '@angular/core';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({ selector: 'app-auth-pending', templateUrl: './auth-pending.html' })
export class AuthPendingPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly status = computed(() => this.auth.currentUser()?.access_status ?? 'not_registered');
  protected readonly busy = signal(false);

  /** The server knows from the session who asks. */
  protected request(): Promise<void> {
    return this.act('/access-requests', 'Your request was sent');
  }

  protected sendLink(): Promise<void> {
    return this.act('/auth/send-confirmation', 'We sent you a new link');
  }

  private async act(path: string, done: string): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.post(path);
      this.toast.show(done);
      await this.auth.loadUser();
    } finally {
      this.busy.set(false);
    }
  }
}
