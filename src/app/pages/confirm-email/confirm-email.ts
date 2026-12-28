import { Component, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, ApiError } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

/** The link in the mail opens this page. It only works for the account that asked for the mail. */
@Component({
  selector: 'app-confirm-email',
  imports: [RouterLink],
  template: `
    <div class="gate"><div class="box">
      @if (problem()) {
        <h1>Your address is not confirmed</h1><p role="alert">{{ problem() }}</p>
        <div class="stack" style="margin-top: 16px"><a class="btn primary" routerLink="/auth/pending">Back</a></div>
      } @else { <h1>Confirming your address</h1> }
    </div></div>`,
})
export class ConfirmEmailPage implements OnInit {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly token = input<string>('');
  protected readonly problem = signal('');

  async ngOnInit(): Promise<void> {
    try {
      await this.api.post('/auth/confirm-email', { token: this.token() }, [422]);
    } catch (error) {
      return this.problem.set((error as ApiError).message);
    }
    await this.auth.loadUser();
    this.toast.show('Your email address is confirmed');
    this.router.navigate([this.auth.isViewer() ? '/auth/pending' : '/']);
  }
}
