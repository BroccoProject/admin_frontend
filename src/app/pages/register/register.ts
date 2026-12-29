import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { errorText } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { UI } from '../../ui/ui';

@Component({ selector: 'app-register', imports: [FormsModule, RouterLink, UI], templateUrl: './register.html' })
export class RegisterPage {
  private readonly auth = inject(AuthService);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly repeat = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly done = signal('');

  protected async register(): Promise<void> {
    if (this.password().length < 8) return this.error.set('The password needs at least 8 characters');
    if (this.password() !== this.repeat()) return this.error.set('The two passwords are different');
    this.loading.set(true);
    this.error.set('');
    try {
      this.done.set(await this.auth.register(this.email(), this.password()));
    } catch (error) {
      this.error.set(errorText(error) || 'The account could not be created');
    } finally {
      this.loading.set(false);
    }
  }
}
