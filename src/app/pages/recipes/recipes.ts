import { Component, computed, effect, ElementRef, inject, input, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RecipeRow } from '../../models/recipe';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { ToastService } from '../../services/toast.service';
import { Confirm, SortHeader, UI } from '../../ui/ui';

const PAGE_SIZE = 50;

@Component({ selector: 'app-recipes', imports: [FormsModule, RouterLink, UI, SortHeader], templateUrl: './recipes.html' })
export class RecipesPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly confirm = viewChild.required(Confirm);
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

  /** Stays while people search or turn the page, so dishes from several searches can be deleted together. */
  protected readonly empty: ReadonlyMap<string, RecipeRow> = new Map();
  protected readonly chosen = signal(this.empty);
  protected readonly deleting = signal(false);
  protected readonly all = computed(() => !!this.rows()?.length && this.rows()!.every((row) => this.chosen().has(row.id)));
  protected readonly some = computed(() => !this.all() && !!this.rows()?.some((row) => this.chosen().has(row.id)));
  private readonly reload = signal(0);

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
      this.reload();
      const query = {
        search: this.filters.search().trim(), option: this.filters.option(), status: this.filters.status(),
        sort: this.sorting.column(), down: this.sorting.down(), page: this.page(), page_size: PAGE_SIZE,
      };
      let current = true;
      // A short wait, so typing does not send a request for every letter.
      timer = setTimeout(async () => {
        const result = await this.api.get<{ items: RecipeRow[]; total: number }>('/recipes', query);
        if (!current) return;
        // The last page can be gone after deleting.
        if (!result.items.length && this.page() > 1) return this.page.set(Math.max(1, Math.ceil(result.total / PAGE_SIZE)));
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

  protected choose(row: RecipeRow): void {
    const chosen = new Map(this.chosen());
    if (!chosen.delete(row.id)) chosen.set(row.id, row);
    this.chosen.set(chosen);
  }

  protected chooseAll(): void {
    const chosen = new Map(this.chosen());
    const all = this.all();
    for (const row of this.rows()!) if (all) chosen.delete(row.id); else chosen.set(row.id, row);
    this.chosen.set(chosen);
  }

  protected async deleteChosen(): Promise<void> {
    const rows = [...this.chosen().values()];
    const published = rows.filter((row) => row.status === 'published').length;
    const names = rows.slice(0, 10).map((row) => row.title).join(', ') + (rows.length > 10 ? ` and ${rows.length - 10} more` : '');
    const text = `${names}. ${published ? `${published} of them ${published === 1 ? 'is' : 'are'} published. ` : ''}This also deletes earlier versions and cannot be undone.`;
    if (!(await this.confirm().ask(rows.length === 1 ? `Delete ${rows[0].title}?` : `Delete ${rows.length} recipes?`, 'Delete', text))) return;
    this.deleting.set(true);
    try {
      const { deleted, kept } = await this.api.post<{ deleted: number; kept: { title: string; roadmaps: string[] }[] }>('/recipes/delete', { ids: rows.map((row) => row.id) });
      this.chosen.set(this.empty);
      this.reload.update((n) => n + 1);
      const done = `Deleted ${deleted} ${deleted === 1 ? 'recipe' : 'recipes'}`;
      if (kept.length) this.toast.show(`${done}. Still on a roadmap, so not deleted: ${kept.map((k) => `${k.title} (${k.roadmaps.join(', ')})`).join(', ')}`, 'error');
      else this.toast.show(done);
    } finally { this.deleting.set(false); }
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
