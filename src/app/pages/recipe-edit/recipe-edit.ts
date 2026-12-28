import { DatePipe } from '@angular/common';
import { Component, computed, ElementRef, HostListener, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { amountText, Ingredient, RecipeData, RecipeDetail, StepLine, Technique, UNITS } from '../../models/recipe';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { RecipeSaver } from '../../services/recipe-saver';
import { ToastService } from '../../services/toast.service';
import { PhoneCard } from '../../ui/phone-card';
import { Confirm, UI } from '../../ui/ui';
import { Videos } from '../../ui/videos';

interface Version {
  id: string;
  created_at: string;
  created_by: string;
  why: string;
  title: string;
  steps: number;
  ingredients: number;
}

@Component({
  selector: 'app-recipe-edit',
  imports: [DatePipe, FormsModule, RouterLink, UI, PhoneCard, Videos],
  templateUrl: './recipe-edit.html',
  styleUrl: './recipe-edit.scss',
})
export class RecipeEditPage implements OnInit {
  private readonly api = inject(Api);
  private readonly saver = inject(RecipeSaver);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly confirm = viewChild.required(Confirm);
  private readonly history = viewChild.required<ElementRef<HTMLDialogElement>>('history');

  readonly id = input.required<string>();

  protected readonly detail = signal<RecipeDetail | null>(null);
  protected readonly data = signal<RecipeData | null>(null);
  protected readonly ingredients = signal<Ingredient[]>([]);
  protected readonly techniques = signal<Technique[]>([]);
  protected readonly versions = signal<Version[]>([]);
  protected readonly current = signal(0);
  protected readonly saving = signal(false);
  protected readonly units = UNITS;

  protected readonly names = computed(() => new Map(this.ingredients().map((i) => [i.id, i.name])));
  protected readonly technique = computed(() => this.techniques().find((t) => t.id === this.step()?.technique_id)?.name);
  protected readonly step = computed(() => this.data()?.steps[this.current()]);
  protected readonly dirty = computed(() => JSON.stringify(this.data()) !== JSON.stringify(this.detail()?.data ?? null));
  protected readonly failed = computed(() => this.detail()?.checks.filter((c) => !c.ok).length ?? 0);

  async ngOnInit(): Promise<void> {
    const [detail, ingredients, techniques] = await Promise.all([
      this.api.get<RecipeDetail>(`/recipes/${this.id()}`), this.api.get<Ingredient[]>('/ingredients'),
      this.api.get<Technique[]>('/techniques'), this.lists.load(),
    ]);
    this.ingredients.set(ingredients);
    this.techniques.set(techniques);
    this.show(detail);
  }

  private show(detail: RecipeDetail): void {
    this.detail.set(detail);
    this.data.set(structuredClone(detail.data));
    this.current.update((i) => Math.max(0, Math.min(i, detail.data.steps.length - 1)));
  }

  /** Every change makes a new object, so the preview and "unsaved" follow by themselves. */
  protected set<K extends keyof RecipeData>(key: K, value: RecipeData[K]): void {
    this.data.update((data) => ({ ...data!, [key]: value }));
  }

  protected setText(key: 'description' | 'image_credit' | 'image_license' | 'image_source_url' | 'source_url', value: string): void {
    this.set(key, value || null);
  }

  protected toggle(key: 'methods' | 'occasions' | 'skills', value: string): void {
    const list = this.data()![key];
    if (key === 'skills') return this.set(key, list.includes(value) ? list.filter((k) => k !== value) : [...list, value]);
    // In the order of the server's list, so ticking a box twice leaves no change.
    const order = this.lists.all()[key].map((o) => o.key);
    this.set(key, order.filter((k) => (k === value ? !list.includes(k) : list.includes(k))));
  }

  protected setLine(key: 'ingredients' | 'steps', index: number, changes: object): void {
    const list = this.data()![key] as object[];
    this.set(key, list.map((line, i) => (i === index ? { ...line, ...changes } : line)) as never);
  }

  protected move(key: 'ingredients' | 'steps', index: number, by: number): void {
    const list = [...(this.data()![key] as object[])];
    [list[index], list[index + by]] = [list[index + by], list[index]];
    this.set(key, list as never);
    if (key === 'steps') this.current.set(index + by);
  }

  protected removeStep(index: number): void {
    const before = this.data()!.steps;
    this.set('steps', before.filter((_, i) => i !== index));
    this.current.update((i) => Math.max(0, Math.min(i, before.length - 2)));
    this.toast.show('Step removed', 'success', () => this.set('steps', before));
  }

  protected addStep(): void {
    const step: StepLine = {
      id: null, title: '', instruction: '', done_when: null, duration_seconds: null, technique_id: null, image_url: null, image_is_ai: false, ingredients: [],
    };
    this.set('steps', [...this.data()!.steps, step]);
    this.current.set(this.data()!.steps.length - 1);
  }

  protected minutes(step: StepLine): number | null {
    return step.duration_seconds ? Math.round((step.duration_seconds / 60) * 100) / 100 : null;
  }

  protected setMinutes(index: number, minutes: number | null): void {
    this.setLine('steps', index, { duration_seconds: minutes ? Math.round(minutes * 60) : null });
  }

  protected uses(step: StepLine, id: string): boolean {
    return step.ingredients.some((i) => i.ingredient_id === id);
  }

  protected part(step: StepLine, id: string): string {
    const use = step.ingredients.find((i) => i.ingredient_id === id);
    return use ? amountText(use.amount, use.unit) : '';
  }

  /** The first step with an ingredient needs all of it, until somebody says something else. */
  protected toggleUse(index: number, id: string): void {
    const { steps, ingredients } = this.data()!;
    const step = steps[index];
    const taken = steps.some((s) => s.ingredients.some((i) => i.ingredient_id === id && i.amount !== null));
    const line = taken ? undefined : ingredients.find((l) => l.ingredient_id === id);
    this.setLine('steps', index, {
      ingredients: this.uses(step, id) ? step.ingredients.filter((i) => i.ingredient_id !== id)
        : [...step.ingredients, { ingredient_id: id, amount: line?.amount ?? null, unit: line?.amount ? line.unit : null }],
    });
  }

  protected setPart(index: number, id: string, change: Partial<StepLine['ingredients'][number]>): void {
    const { steps, ingredients } = this.data()!;
    const unit = ingredients.find((l) => l.ingredient_id === id)?.unit ?? 'g';
    this.setLine('steps', index, { ingredients: steps[index].ingredients.map((i) => (i.ingredient_id === id ? { ...i, unit: i.unit ?? unit, ...change } : i)) });
  }

  protected addIngredient(field: HTMLInputElement): void {
    const text = field.value.trim().toLowerCase();
    if (!text) return;
    const found = this.ingredients().find((i) => i.name.toLowerCase() === text || i.aliases.includes(text));
    if (!found) return this.toast.show(`'${text}' is not in the ingredient list. Add it under Ingredients first.`, 'error');
    if (this.data()!.ingredients.some((l) => l.ingredient_id === found.id)) return this.toast.show(`${found.name} is already on the list`);
    this.set('ingredients', [...this.data()!.ingredients, { ingredient_id: found.id, amount: null, unit: 'g', prep_note: null }]);
    field.value = '';
  }

  protected removeIngredient(index: number): void {
    const before = this.data()!;
    const { ingredient_id } = before.ingredients[index];
    this.data.set({
      ...before,
      ingredients: before.ingredients.filter((_, i) => i !== index),
      steps: before.steps.map((s) => ({ ...s, ingredients: s.ingredients.filter((i) => i.ingredient_id !== ingredient_id) })),
    });
    this.toast.show(`${this.names().get(ingredient_id)} removed`, 'success', () => this.data.set(before));
  }

  protected async upload(field: HTMLInputElement, step?: number): Promise<void> {
    const file = field.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    field.value = '';
    const { url } = await this.api.post<{ url: string }>('/photos', form);
    if (step !== undefined) return this.setLine('steps', step, { image_url: url, image_is_ai: false });
    // Your own photo needs no credit.
    this.data.update((data) => ({ ...data!, image_url: url, image_credit: null, image_license: null, image_source_url: null }));
  }

  protected async save(): Promise<void> {
    if (this.saving() || !this.dirty()) return;
    this.saving.set(true);
    try {
      const saved = await this.saver.save(this.detail()!, this.data()!, this.confirm());
      if (saved) this.show(saved);
    } finally {
      this.saving.set(false);
    }
  }

  protected async publish(yes: boolean): Promise<void> {
    if (this.dirty()) await this.save();
    if (this.dirty()) return; // Not saved, so people would see something else than this page.
    this.show(await this.api.post<RecipeDetail>(`/recipes/${this.id()}/${yes ? 'publish' : 'unpublish'}`));
    this.toast.show(yes ? 'Published' : 'Not published any more');
  }

  protected async remove(): Promise<void> {
    const title = this.detail()!.data.title;
    if (!(await this.confirm().ask(`Delete ${title}?`, 'Delete', 'This also deletes its earlier versions and cannot be undone.'))) return;
    await this.api.delete(`/recipes/${this.id()}`);
    this.detail.set(null);
    this.data.set(null);
    this.toast.show(`Deleted ${title}`);
    this.router.navigate(['/recipes']);
  }

  protected async openHistory(): Promise<void> {
    this.versions.set(await this.api.get<Version[]>(`/recipes/${this.id()}/versions`));
    this.history().nativeElement.showModal();
  }

  protected async restore(version: Version): Promise<void> {
    this.show(await this.api.post<RecipeDetail>(`/recipes/${this.id()}/versions/${version.id}/restore`));
    this.history().nativeElement.close();
    this.toast.show('Restored. The version before it is still in the history.');
  }

  canLeave(): boolean | Promise<boolean> {
    return !this.data() || !this.dirty() || this.confirm().ask('Leave without saving?', 'Leave', 'Your changes to this recipe are lost.');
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
