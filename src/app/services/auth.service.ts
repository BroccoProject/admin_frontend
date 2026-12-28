import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, UrlTree } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthUser } from '../models/auth.model';
import { environment } from '../../environments/environment';

const WANTED = 'brocco-wanted-page';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly user = signal<AuthUser | null>(null);

  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly isEditor = computed(() => 
    this.user()?.role === 'admin' || this.user()?.role === 'editor'
  );
  readonly isViewer = computed(() => this.user()?.role === 'viewer');

  private readonly apiUrl = environment.apiUrl;

  async loadUser(): Promise<AuthUser | null> {
    try {
      const user = await firstValueFrom(
        this.http.get<AuthUser>(`${this.apiUrl}/auth/me`)
      );
      this.user.set(user);
      return user;
    } catch (error) {
      this.user.set(null);
      return null;
    }
  }

  /** Remembers the page that somebody wanted, also when Google or GitHub signs them in. */
  askToSignIn(url: string): UrlTree {
    sessionStorage.setItem(WANTED, url);
    return this.router.createUrlTree(['/login']);
  }

  /** The page that somebody wanted before signing in. Only the first call gets it. */
  takeWanted(): string | null {
    const url = sessionStorage.getItem(WANTED);
    sessionStorage.removeItem(WANTED);
    return url;
  }

  signInWith(service: 'google' | 'github'): void {
    window.location.href = `${this.apiUrl}/auth/${service}`;
  }

  async signIn(email: string, password: string): Promise<void> {
    await firstValueFrom(this.http.post(`${this.apiUrl}/auth/login`, { email, password }));
    await this.loadUser();
    this.router.navigateByUrl(this.takeWanted() ?? '/');
  }

  async register(email: string, password: string): Promise<string> {
    const response = await firstValueFrom(
      this.http.post<{ detail: string }>(`${this.apiUrl}/auth/register`, { email, password })
    );
    return response.detail;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.delete(`${this.apiUrl}/auth/session`)
      );
    } catch (error) {
      console.error('Logout error', error);
    } finally {
      this.user.set(null);
      this.router.navigate(['/login']);
    }
  }
}
