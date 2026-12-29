import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { Component, computed, effect, HostListener, inject, input, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RecipeRow } from '../../models/recipe';
import { Dish, RoadmapCheck, RoadmapData, RoadmapDetail, Stage } from '../../models/roadmap';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { ToastService } from '../../services/toast.service';
import { Confirm, UI } from '../../ui/ui';

const LIBRARY = 'library';
const MAX_DISHES = 3;

@Component({
  selector: 'app-roadmap-edit',
  imports: [DragDropModule, FormsModule, RouterLink, UI],
  templateUrl: './roadmap-edit.html',
  styleUrl: './roadmap-edit.scss',
})
export class RoadmapEditPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly confirm = viewChild.required(Confirm);

  readonly id = input.required<string>();

  protected readonly detail = signal<RoadmapDetail | null>(null);
  protected readonly data = signal<RoadmapData | null>(null);
  protected readonly checks = signal<RoadmapCheck[]>([]);
  protected readonly locked = signal<string[]>([]);
  /** Dishes that AI would add, but that are not published yet. */
  protected readonly missing = signal<string[]>(history.state?.missing ?? []);
  protected readonly wish = signal('');
  protected readonly busy = signal(false);

  protected readonly search = signal('');
  protected readonly option = signal('');
  protected readonly library = signal<RecipeRow[]>([]);
  protected readonly found = signal(0);
  private readonly dishes = signal(new Map<string, Dish>());

  protected readonly full = MAX_DISHES;
  protected readonly dirty = computed(() => JSON.stringify(this.data()) !== JSON.stringify(this.detail()?.data ?? null));
  protected readonly used = computed(() => new Set(this.data()?.stages.flatMap((s) => s.dishes)));
  protected readonly stages = computed(() => (this.data()?.stages ?? []).map((s) => ({ ...s, rows: s.dishes.map((id) => this.dishes().get(id)!) })));
  protected readonly passed = computed(() => this.checks().filter((c) => c.ok).length);
  protected readonly blocked = computed(() => this.checks().some((c) => c.needed && !c.ok));
  protected readonly room = computed(() => this.data()?.stages.findIndex((s) => s.dishes.length < MAX_DISHES) ?? -1);

  constructor() {
    // The server owns the rules, so it also checks changes that are not saved yet.
    effect((cleanup) => {
      const data = this.data();
      if (!data || !data.title.trim() || data === untracked(this.detail)?.data) return;
      let current = true;
      const timer = setTimeout(async () => {
        const checks = await this.api.post<RoadmapCheck[]>(`/roadmaps/${this.id()}/check`, data);
        if (current) this.checks.set(checks);
      }, 250);
      cleanup(() => { current = false; clearTimeout(timer); });
    });
    effect((cleanup) => {
      const query = { search: this.search().trim(), option: this.option(), page_size: 60 };
      let current = true;
      const timer = setTimeout(async () => {
        const { items, total } = await this.api.get<{ items: RecipeRow[]; total: number }>('/recipes', query);
        if (!current) return;
        this.know(items);
        this.library.set(items);
        this.found.set(total);
      }, untracked(this.library).length ? 200 : 0);
      cleanup(() => { current = false; clearTimeout(timer); });
    });
  }

  async ngOnInit(): Promise<void> {
    this.lists.load();
    this.show(await this.api.get<RoadmapDetail>(`/roadmaps/${this.id()}`));
  }

  private know(dishes: Dish[]): void {
    this.dishes.update((map) => new Map([...map, ...dishes.map((d) => [d.id, d] as const)]));
  }

  private show(detail: RoadmapDetail): void {
    this.know(detail.dishes);
    this.detail.set(detail);
    this.data.set(detail.data);
    this.checks.set(detail.checks);
  }

  protected set(changes: Partial<RoadmapData>): void {
    this.data.update((data) => ({ ...data!, ...changes }));
  }

  private setStages(change: (stages: Stage[]) => void): void {
    const stages = structuredClone(this.data()!.stages);
    change(stages);
    this.set({ stages });
  }

  protected rename(index: number, name: string): void {
    this.setStages((stages) => (stages[index].name = name));
  }

  protected add(id: string): void {
    this.setStages((stages) => stages[this.room()].dishes.push(id));
  }

  protected remove(id: string): void {
    const before = this.data()!;
    this.setStages((stages) => stages.forEach((s) => (s.dishes = s.dishes.filter((d) => d !== id))));
    this.toast.show(`${this.dishes().get(id)!.title} removed`, 'success', () => this.data.set(before));
  }

  protected move(id: string, from: number, to: number): void {
    this.setStages((stages) => {
      stages[from].dishes = stages[from].dishes.filter((d) => d !== id);
      stages[to].dishes.push(id);
    });
  }

  protected addStage(): void {
    this.setStages((stages) => stages.push({ name: '', dishes: [] }));
  }

  protected removeStage(index: number): void {
    const before = this.data()!;
    this.setStages((stages) => stages.splice(index, 1));
    this.toast.show('Stage removed', 'success', () => this.data.set(before));
  }

  protected toggleLock(id: string): void {
    this.locked.update((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  /** May this dish be dropped here? A full stage only takes its own dishes. */
  protected readonly accepts = (drag: { data: string; dropContainer: { data: unknown } }, list: { data: number | typeof LIBRARY }): boolean => {
    if (list.data === LIBRARY) return false;
    const stage = this.data()!.stages[list.data];
    return stage.dishes.includes(drag.data) || (stage.dishes.length < MAX_DISHES && (drag.dropContainer.data !== LIBRARY || !this.used().has(drag.data)));
  };

  protected drop(event: CdkDragDrop<number, number | typeof LIBRARY, string>): void {
    const [from, to, id] = [event.previousContainer.data, event.container.data, event.item.data];
    this.setStages((stages) => {
      if (from !== LIBRARY) stages[from].dishes = stages[from].dishes.filter((d) => d !== id);
      stages[to].dishes.splice(event.currentIndex, 0, id);
    });
  }

  protected async improve(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const before = this.data()!;
    try {
      const better = await this.api.post<{ stages: Stage[]; dishes: Dish[]; missing: string[] }>(
        `/roadmaps/${this.id()}/improve`, { data: before, locked: this.locked(), wish: this.wish() });
      if (this.data() !== before) return this.toast.show('You changed the roadmap in the meantime, so the result of AI was not used.', 'error');
      this.know(better.dishes);
      this.missing.set(better.missing);
      this.set({ stages: better.stages });
      this.toast.show(this.dirty() ? 'AI changed the dishes. Nothing is saved yet.' : 'AI found nothing better', 'success', this.dirty() ? () => this.data.set(before) : undefined);
    } finally {
      this.busy.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (!this.dirty() || !this.data()!.title.trim()) return;
    this.show(await this.api.put<RoadmapDetail>(`/roadmaps/${this.id()}`, this.data()));
    this.toast.show('Saved');
  }

  protected async publish(yes: boolean): Promise<void> {
    if (this.dirty()) await this.save();
    this.show(await this.api.post<RoadmapDetail>(`/roadmaps/${this.id()}/${yes ? 'publish' : 'unpublish'}`));
    this.toast.show(yes ? 'Published' : 'Not published any more');
  }

  protected async delete(): Promise<void> {
    const title = this.detail()!.data.title;
    if (!(await this.confirm().ask(`Delete ${title}?`, 'Delete', 'The recipes stay. The roadmap cannot be brought back.'))) return;
    await this.api.delete(`/roadmaps/${this.id()}`);
    this.data.set(null);
    this.toast.show(`Deleted ${title}`);
    this.router.navigate(['/roadmaps']);
  }

  canLeave(): boolean | Promise<boolean> {
    return !this.data() || !this.dirty() || this.confirm().ask('Leave without saving?', 'Leave', 'Your changes to this roadmap are lost.');
  }

  @HostListener('window:beforeunload', ['$event'])
  protected warn(event: Event): void {
    if (this.data() && this.dirty()) event.preventDefault();
  }

  @HostListener('window:keydown', ['$event'])
  protected shortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 's') {
      event.preventDefault();
      this.save();
    }
  }
}
