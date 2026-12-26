import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorText } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { UI } from '../../ui/ui';

@Component({ selector: 'app-login', imports: [FormsModule, RouterLink, UI], templateUrl: './login.html' })
export class LoginPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    if (this.auth.currentUser()) this.router.navigate(['/']);
  }

  protected async signIn(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.signIn(this.email(), this.password());
    } catch (error) {
      this.error.set(errorText(error) || 'Signing in failed');
    } finally {
      this.loading.set(false);
    }
  }
}
