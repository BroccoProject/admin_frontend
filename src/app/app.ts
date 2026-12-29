import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { Theme } from './services/theme';
import { ToastService } from './services/toast.service';
import { UI } from './ui/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UI],
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(Theme);
  protected readonly toast = inject(ToastService);

  /** People without access only see the sign-in pages, so they get no menu. */
  protected readonly inside = computed(() => this.auth.isEditor());

  protected readonly menu = computed(() => [
    { title: '', links: [['/dashboard', 'Dashboard']] },
    { title: 'Recipes', links: [['/add', 'Add recipes'], ['/review', 'Review'], ['/recipes', 'All recipes'], ['/roadmaps', 'Roadmaps']] },
    { title: 'Reference data', links: [['/ingredients', 'Ingredients'], ['/techniques', 'Techniques']] },
    {
      title: 'Settings',
      links: [['/connections', 'Connections and limits'], ...(this.auth.isAdmin() ? [['/team', 'Team']] : [])],
    },
  ]);
}
