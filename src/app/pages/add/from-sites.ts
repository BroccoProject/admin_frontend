import { Component, computed, DestroyRef, inject, OnInit, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dish, DishList, SiteList } from '../../models/sites';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { Confirm, UI } from '../../ui/ui';

/** Dishes that several recipe sites have, with a balanced mix already ticked. */
@Component({ selector: 'app-from-sites', imports: [FormsModule, UI], templateUrl: './from-sites.html', styleUrl: './add.scss' })
export class FromSites implements OnInit {
  private readonly api = inject(Api);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly confirm = viewChild.required(Confirm);
  /** The new run. */
  readonly started = output<string>();

  protected readonly list = signal<SiteList | null>(null);
  protected readonly found = signal<DishList | null>(null);
  protected readonly count = signal(20);
  /** Sites that must not be the base of these recipes. */
  protected readonly without = signal<string[]>([]);
  protected readonly picked = signal<string[]>([]);
  protected readonly view = signal<'picked' | 'all'>('picked');
  protected readonly search = signal('');
  protected readonly busy = signal(false);
  protected site = '';

  protected readonly usable = computed(() => this.list()?.sites.filter((s) => s.status === 'ready') ?? []);
  protected readonly reading = computed(() => {
    const list = this.list();
    return !!list && (list.sites.some((s) => s.status === 'waiting') || list.looked_at < list.to_look_at);
  });
  protected readonly rows = computed(() => {
    const words = this.search().trim().toLowerCase();
    // What was offered stays in the list when it is unticked, so a wrong click can be undone.
    return (this.found()?.dishes ?? []).filter((d) =>
      (this.view() === 'all' || d.chosen || this.picked().includes(d.name)) && (!words || d.name.toLowerCase().includes(words)));
  });
  /** How many recipes every option would have after this run. */
  protected readonly gaps = computed(() => {
    const found = this.found();
    if (!found) return [];
    const picked = found.dishes.filter((d) => this.picked().includes(d.name));
    return found.options.map((key) => {
      const added = picked.filter((d) => d.options.includes(key)).length;
      return { key, added, total: found.have[key] + added };
    });
  });

  constructor() {
    const timer = setInterval(() => this.reading() && this.refresh(), 4000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async ngOnInit(): Promise<void> {
    await this.load();
    await this.find();
  }

  private async load(): Promise<void> {
    this.list.set(await this.api.get<SiteList>('/sites'));
  }

  private async refresh(): Promise<void> {
    const before = this.list()!.looked_at;
    await this.load();
    // While pages are read there are more and more dishes. The list only changes until somebody works with it.
    if (this.list()!.looked_at !== before && !this.touched) await this.find();
  }

  private touched = false;

  protected async find(): Promise<void> {
    const chosen = this.without().length ? this.usable().map((s) => s.name).filter((name) => !this.without().includes(name)) : [];
    const count = Math.min(5000, Math.max(1, Math.round(this.count()) || 20));
    this.count.set(count);
    if (this.without().length && !chosen.length) {
      this.found.set(null);
      this.picked.set([]);
      return;
    }
    const found = await this.api.get<DishList>(`/sites/dishes?${new URLSearchParams([['count', String(count)], ...chosen.map((name) => ['site', name])])}`);
    this.found.set(found);
    this.picked.set(found.dishes.filter((d) => d.chosen).map((d) => d.name));
    this.touched = false;
  }

  protected toggle(dish: Dish): void {
    this.touched = true;
    this.picked.update((names) => (names.includes(dish.name) ? names.filter((n) => n !== dish.name) : [...names, dish.name]));
  }

  protected async use(site: string): Promise<void> {
    this.without.update((names) => (names.includes(site) ? names.filter((n) => n !== site) : [...names, site]));
    await this.find();
  }

  protected async only(site: string): Promise<void> {
    this.without.set(this.usable().map((s) => s.name).filter((name) => name !== site));
    await this.find();
  }

  protected async all(): Promise<void> {
    this.without.set([]);
    await this.find();
  }

  protected async add(): Promise<void> {
    await this.api.post('/sites', { site: this.site });
    this.site = '';
    await this.load();
  }

  protected async again(site: string): Promise<void> {
    await this.api.post(`/sites/${site}/read`);
    await this.load();
  }

  protected async remove(site: string): Promise<void> {
    if (!(await this.confirm().ask(`Remove ${site}?`, 'Remove', 'Its dishes are no longer offered. Recipes that you already have stay.'))) return;
    await this.api.delete(`/sites/${site}`);
    this.without.update((names) => names.filter((n) => n !== site));
    await this.load();
    await this.find();
  }

  protected async start(): Promise<void> {
    this.busy.set(true);
    try {
      const sites = this.without().length ? this.usable().map((s) => s.name).filter((name) => !this.without().includes(name)) : [];
      const { id } = await this.api.post<{ id: string }>('/imports', { lines: this.picked(), sites });
      this.started.emit(id);
      await this.find();
    } finally {
      this.busy.set(false);
    }
  }
}
