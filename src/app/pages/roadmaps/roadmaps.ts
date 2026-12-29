import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RoadmapRow } from '../../models/roadmap';
import { Api } from '../../services/api';
import { SortHeader, Sorting, UI } from '../../ui/ui';

@Component({ selector: 'app-roadmaps', imports: [FormsModule, RouterLink, UI, SortHeader], templateUrl: './roadmaps.html' })
export class RoadmapsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  protected readonly wish = signal('');
  protected readonly busy = signal(false);
  protected readonly rows = signal<RoadmapRow[] | null>(null);
  protected readonly ideas = signal<{ name: string; dishes: number }[]>([]);
  protected readonly sorting = new Sorting<RoadmapRow>({
    title: (r) => r.title, stages: (r) => r.stages, dishes: (r) => r.dishes, problems: (r) => r.problems, status: (r) => r.status,
  }, 'title');
  protected readonly sorted = computed(() => this.sorting.apply(this.rows() ?? []));

  async ngOnInit(): Promise<void> {
    const [rows, ideas] = await Promise.all([this.api.get<RoadmapRow[]>('/roadmaps'), this.api.get<{ name: string; dishes: number }[]>('/roadmaps/ideas')]);
    this.rows.set(rows);
    this.ideas.set(ideas);
  }

  protected async draft(wish: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.wish.set(wish);
    try {
      const { id, missing } = await this.api.post<{ id: string; missing: string[] }>('/roadmaps/draft', { wish });
      this.router.navigate(['/roadmaps', id], { state: { missing } });
    } finally {
      this.busy.set(false);
    }
  }

  protected async create(): Promise<void> {
    const { id } = await this.api.post<{ id: string }>('/roadmaps', { title: 'New roadmap' });
    this.router.navigate(['/roadmaps', id]);
  }
}
