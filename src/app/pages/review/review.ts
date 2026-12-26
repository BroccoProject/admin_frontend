import { Component, computed, DestroyRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { amountText, RecipeDetail } from '../../models/recipe';
import { QueueItem, ReviewItem } from '../../models/runs';
import { Api } from '../../services/api';
import { Lists } from '../../services/panel';
import { ToastService } from '../../services/toast.service';
import { StateBadge } from '../../ui/state';
import { Confirm, UI } from '../../ui/ui';
import { PanelSettings } from '../connections/connections';

type Tab = 'cards' | 'ingredients' | 'checks' | 'photo';

@Component({ selector: 'app-review', imports: [FormsModule, RouterLink, UI, StateBadge], templateUrl: './review.html', styleUrl: './review.scss' })
export class ReviewPage implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly lists = inject(Lists);
  private readonly confirm = viewChild.required(Confirm);

  readonly item = input<string>();

  protected readonly queue = signal<QueueItem[] | null>(null);
  protected readonly show = signal<'all' | 'ready' | 'check'>('all');
  protected readonly photos = signal(false);
  protected readonly batch = signal(false);
  protected readonly selected = signal<string[]>([]);
  protected readonly detail = signal<ReviewItem | null>(null);
  protected readonly tab = signal<Tab>('cards');
  protected readonly busy = signal(false);
  protected readonly wish = signal('');
  protected readonly words = signal('');
  protected readonly amount = amountText;
  protected readonly tabs: [Tab, string][] = [['cards', 'Cards'], ['ingredients', 'Ingredients'], ['checks', 'Checks'], ['photo', 'Thumbnail']];

  protected readonly rows = computed(() => (this.queue() ?? []).filter((q) => this.show() === 'all' || q.state === this.show()));
  protected readonly ready = computed(() => (this.queue() ?? []).filter((q) => q.state === 'ready').length);
  protected readonly open = computed(() => this.detail()?.problems.filter((p) => !p.solved) ?? []);
  protected readonly failed = computed(() => this.detail()?.recipe.checks.filter((c) => !c.ok) ?? []);
  protected readonly unconfirmed = computed(() => this.detail()?.ingredients.filter((i) => !i.confirmed) ?? []);
  protected readonly ids = computed(() => this.unconfirmed().map((i) => i.id));

  constructor() {
    const timer = setInterval(() => this.load(), 10_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async ngOnInit(): Promise<void> {
    this.lists.load();
    const [settings] = await Promise.all([this.api.get<PanelSettings>('/settings'), this.load()]);
    this.batch.set(settings.batch_publishing);
    const first = this.queue()!.find((q) => q.id === this.item()) ?? this.queue()![0];
    if (first) await this.choose(first.id);
  }

  private async load(): Promise<void> {
    this.queue.set(await this.api.get<QueueItem[]>('/imports/review'));
  }

  protected async choose(id: string): Promise<void> {
    this.photos.set(false);
    if (this.detail()?.id === id) return;
    this.wish.set('');
    this.set(await this.api.get<ReviewItem>(`/imports/review/${id}`));
    this.words.set(this.detail()!.recipe.data.title);
  }

  private set(detail: ReviewItem): void {
    this.detail.set(detail);
    const problems = detail.problems.filter((p) => !p.solved).length + detail.recipe.checks.filter((c) => !c.ok).length;
    const { title, image_url } = detail.recipe.data;
    this.queue.update((list) => list!.map((q) => (q.id === detail.id ? { ...q, title, image_url, problems, state: problems ? 'check' : 'ready' } : q)));
  }

  /** Runs one change after the other, so a double click cannot do something twice. */
  protected async act(change: () => Promise<unknown>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await change();
    } finally {
      this.busy.set(false);
    }
  }

  protected solve(key: string): Promise<void> {
    return this.act(async () => this.set(await this.api.post(`/imports/review/${this.detail()!.id}/solve`, { key })));
  }

  protected confirmIngredients(ids: string[]): Promise<void> {
    return this.act(async () => {
      await this.api.post('/ingredients/confirm', { ids });
      this.set(await this.api.get(`/imports/review/${this.detail()!.id}`));
      await this.load();
    });
  }

  protected choosePhoto(number: number): Promise<void> {
    return this.act(async () => this.set(await this.api.post(`/imports/review/${this.detail()!.id}/photo`, { number })));
  }

  protected findPhotos(): Promise<void> {
    return this.act(async () => this.set(await this.api.post(`/imports/review/${this.detail()!.id}/find-photos`, { words: this.words() })));
  }

  protected upload(field: HTMLInputElement): Promise<void> {
    return this.act(async () => {
      const form = new FormData();
      form.append('file', field.files![0]);
      field.value = '';
      const { url } = await this.api.post<{ url: string }>('/photos', form);
      const { recipe, id } = this.detail()!;
      await this.api.put<RecipeDetail>(`/recipes/${recipe.id}`, { ...recipe.data, image_url: url, image_credit: null, image_license: null, image_source_url: null });
      this.set(await this.api.get(`/imports/review/${id}`));
    });
  }

  private async next(gone: string[]): Promise<void> {
    const rows = this.rows();
    const place = rows.findIndex((q) => gone.includes(q.id));
    const following = [...rows.slice(place), ...rows].find((q) => !gone.includes(q.id));
    this.detail.set(null);
    this.selected.update((ids) => ids.filter((id) => !gone.includes(id)));
    await this.load();
    if (following && this.queue()!.some((q) => q.id === following.id)) await this.choose(following.id);
  }

  protected publish(ids: string[]): Promise<void> {
    return this.act(async () => {
      const { published } = await this.api.post<{ published: number }>('/imports/review/publish', { ids });
      this.toast.show(published === 1 ? 'Published' : `Published ${published} recipes`);
      await this.next(ids);
    });
  }

  protected discard(): Promise<void> {
    return this.act(async () => {
      const { id, recipe } = this.detail()!;
      if (!(await this.confirm().ask(`Discard ${recipe.data.title}?`, 'Discard', 'The draft is deleted. You can add the dish again later.'))) return;
      await this.api.post(`/imports/review/${id}/discard`);
      await this.next([id]);
    });
  }

  /** AI corrects all open problems in the text of the cards at once. */
  protected fix(): Promise<void> {
    return this.writeAgain('fix');
  }

  protected change(): Promise<void> {
    return this.writeAgain('change', { wish: this.wish() });
  }

  private writeAgain(how: 'fix' | 'change', body = {}): Promise<void> {
    return this.act(async () => {
      const id = this.detail()!.id;
      if (this.detail()!.cards.some((c) => c.changed) &&
        !(await this.confirm().ask('Write the cards again?', 'Write again', 'You edited some cards by hand. AI replaces them. The old version stays in the history of the recipe.'))) return;
      await this.api.post(`/imports/review/${id}/${how}`, body);
      this.toast.show('AI writes the cards again. The recipe comes back here in about a minute.');
      await this.next([id]);
    });
  }

  protected select(id: string): void {
    this.selected.update((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }
}
