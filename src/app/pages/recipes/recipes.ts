import { Component, computed, effect, ElementRef, inject, input, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RecipeRow } from '../../models/recipe';
import { Api } from '../../services/api';
import { Lists } from '../../services/panel';
import { SortHeader, UI } from '../../ui/ui';

const PAGE_SIZE = 50;

@Component({ selector: 'app-recipes', imports: [FormsModule, RouterLink, UI, SortHeader], templateUrl: './recipes.html' })
export class RecipesPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly lists = inject(Lists);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Filters from the address, so links from the dashboard work. */
  readonly option = input<string>();
  readonly status = input<string>();

  protected readonly filters = { search: signal(''), option: signal(''), status: signal('') };
  protected readonly page = signal(1);
  protected readonly rows = signal<RecipeRow[] | null>(null);
  protected readonly total = signal(0);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  protected readonly title = signal('');

  /** The server sorts, because it knows all pages. */
  protected readonly sorting = {
    column: signal('title'), down: signal(false),
    toggle: (column: string) => {
      this.sorting.down.set(this.sorting.column() === column && !this.sorting.down());
      this.sorting.column.set(column);
      this.page.set(1);
    },
  };

  constructor() {
    let timer: ReturnType<typeof setTimeout>;
    effect((cleanup) => {
      const query = {
        search: this.filters.search().trim(), option: this.filters.option(), status: this.filters.status(),
        sort: this.sorting.column(), down: this.sorting.down(), page: this.page(), page_size: PAGE_SIZE,
      };
      let current = true;
      // A short wait, so typing does not send a request for every letter.
      timer = setTimeout(async () => {
        const result = await this.api.get<{ items: RecipeRow[]; total: number }>('/recipes', query);
        if (!current) return;
        this.rows.set(result.items);
        this.total.set(result.total);
      }, untracked(this.rows) ? 200 : 0);
      cleanup(() => { current = false; clearTimeout(timer); });
    });
  }

  ngOnInit(): void {
    this.filters.option.set(this.option() ?? '');
    this.filters.status.set(this.status() ?? '');
    this.lists.load();
  }

  protected filter(name: 'search' | 'option' | 'status', value: string): void {
    this.filters[name].set(value);
    this.page.set(1);
  }

  protected options(row: RecipeRow): string {
    return this.lists.join(row.options.filter((key) => key !== 'under_30' || !row.options.includes('under_20')), '-');
  }

  protected newRecipe(): void {
    this.title.set('');
    this.dialog().nativeElement.showModal();
  }

  protected async create(): Promise<void> {
    const { id } = await this.api.post<{ id: string }>('/recipes', { title: this.title() });
    this.dialog().nativeElement.close();
    this.router.navigate(['/recipes', id]);
  }
}
