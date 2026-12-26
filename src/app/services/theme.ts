import { computed, effect, Injectable, signal } from '@angular/core';

/** Light or dark. Follows the computer until someone presses the button. */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly device = signal(matchMedia('(prefers-color-scheme: dark)').matches);
  private readonly chosen = signal(localStorage.getItem('theme'));
  readonly dark = computed(() => (this.chosen() ? this.chosen() === 'dark' : this.device()));

  constructor() {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => this.device.set(event.matches));
    effect(() => {
      const chosen = this.chosen();
      if (chosen) document.documentElement.dataset['theme'] = chosen;
    });
  }

  toggle(): void {
    const next = this.dark() ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    this.chosen.set(next);
  }
}
