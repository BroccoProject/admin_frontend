import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../services/api';
import { Lists } from '../../services/panel';
import { SortHeader, Sorting, UI } from '../../ui/ui';
import { PanelSettings } from '../connections/connections';

interface Overview {
  published: number;
  drafts: number;
  unconfirmed: number;
  options: Record<string, number>;
}
interface Coverage {
  key: string;
  name: string;
  count: number;
}

@Component({ selector: 'app-dashboard', imports: [RouterLink, UI, SortHeader], templateUrl: './dashboard.html' })
export class DashboardPage implements OnInit {
  private readonly api = inject(Api);
  private readonly lists = inject(Lists);

  protected readonly overview = signal<Overview | null>(null);
  protected readonly target = signal(15);
  protected readonly sorting = new Sorting<Coverage>({ name: (row) => row.name, count: (row) => row.count }, 'count');
  protected readonly coverage = computed(() =>
    this.sorting.apply(Object.entries(this.overview()?.options ?? {}).map(([key, count]) => ({ key, count, name: this.lists.name(key) }))));
  protected readonly low = computed(() => this.coverage().filter((row) => row.count < this.target()).length);

  async ngOnInit(): Promise<void> {
    const [overview, settings] = await Promise.all([
      this.api.get<Overview>('/overview'), this.api.get<PanelSettings>('/settings'), this.lists.load(),
    ]);
    this.target.set(settings.target_per_option);
    this.overview.set(overview);
  }
}
