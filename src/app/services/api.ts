import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ToastService } from './toast.service';

/** The message was already shown, so nobody has to handle this error again. */
export class ApiError extends Error {}

export function errorText(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return '';
  if (error.status === 0 || error.status === 504) return 'The server cannot be reached. Is it running?';
  const detail = error.error?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return `${detail[0].loc?.at(-1) ?? 'Value'}: ${detail[0].msg}`;
  return `The server answered with error ${error.status}`;
}

type Params = Record<string, string | number | boolean>;

/** All requests to the server. A failed request shows its message and stops the code that called it. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  get = <T>(path: string, params: Params = {}) => this.send<T>('GET', path, { params });
  post = <T>(path: string, body: unknown = {}) => this.send<T>('POST', path, { body });
  put = <T>(path: string, body: unknown) => this.send<T>('PUT', path, { body });
  patch = <T>(path: string, body: unknown) => this.send<T>('PATCH', path, { body });
  delete = <T>(path: string) => this.send<T>('DELETE', path, {});

  private async send<T>(method: string, path: string, options: { body?: unknown; params?: Params }): Promise<T> {
    try {
      return await firstValueFrom(this.http.request<T>(method, environment.apiUrl + path, options));
    } catch (error) {
      const text = errorText(error);
      if (text) this.toast.show(text, 'error');
      throw new ApiError(text);
    }
  }
}

/** Keeps errors that were already shown out of the browser console. */
export class PanelErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    const cause = (error as { rejection?: unknown })?.rejection ?? error;
    if (!(cause instanceof ApiError)) super.handleError(error);
  }
}
