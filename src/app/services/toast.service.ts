import { Injectable, signal } from '@angular/core';

export interface Toast {
  text: string;
  kind: 'success' | 'error';
  undo?: () => void;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly current = signal<Toast | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  show(text: string, kind: Toast['kind'] = 'success', undo?: () => void): void {
    clearTimeout(this.timer);
    this.current.set({ text, kind, undo });
    this.timer = setTimeout(() => this.hide(), kind === 'error' ? 8000 : 5000);
  }

  hide(): void {
    this.current.set(null);
  }
}
