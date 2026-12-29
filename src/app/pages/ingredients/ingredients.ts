import { Component, computed, effect, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ingredient } from '../../models/recipe';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { ToastService } from '../../services/toast.service';
import { Confirm, SortHeader, Sorting, UI } from '../../ui/ui';

interface Food {
  fdc_id: number;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  grams_per_ml: number | null;
}
type Draft = Omit<Ingredient, 'id' | 'recipes'> & { id: string | null };

const EMPTY: Draft = {
  id: null, name: '', confirmed: true, kcal: null, protein_g: null, carbs_g: null, fat_g: null, grams_per_piece: null, grams_per_ml: null,
  aliases: [], allergens: [], food_group: null, contains_meat: false, is_pantry: false, fdc_id: null, matched_to: null,
};
/** Rows on screen at once. The search always looks at all of them. */
const STEP = 100;

@Component({ selector: 'app-ingredients', imports: [FormsModule, UI, SortHeader], templateUrl: './ingredients.html' })
export class IngredientsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly confirmation = viewChild.required(Confirm);

  /** From the address: ?name= shows one ingredient. */
  readonly name = input<string>();

  protected readonly all = signal<Ingredient[]>([]);
  protected readonly search = signal('');
  protected readonly open = signal(false);
  protected readonly limit = signal(STEP);
  protected readonly sorting = new Sorting<Ingredient>({
    name: (i) => i.name, protein: (i) => i.protein_g ?? -1, kcal: (i) => i.kcal ?? -1, recipes: (i) => i.recipes, status: (i) => (i.confirmed ? 1 : 0),
  }, 'name');

  protected readonly found = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.sorting.apply(this.all().filter((i) =>
      (!this.open() || !i.confirmed) && (!text || i.name.includes(text) || i.aliases.some((a) => a.includes(text)))));
  });
  protected readonly unconfirmed = computed(() => this.all().filter((i) => !i.confirmed).length);
  /** Close matches and ingredients without values have to be looked at one by one. */
  protected readonly exact = computed(() => this.found().filter((i) => !i.confirmed && this.complete(i) && !i.matched_to?.startsWith('Closest')));

  protected readonly draft = signal<Draft>(EMPTY);
  protected readonly foods = signal<Food[]>([]);
  protected readonly foodSearch = signal('');

  constructor() {
    effect(() => this.search.set(this.name() ?? ''));
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.load(), this.lists.load()]);
  }

  private async load(): Promise<void> {
    this.all.set(await this.api.get<Ingredient[]>('/ingredients'));
  }

  /** Without its values or its food group an ingredient cannot be confirmed. */
  protected complete(item: Ingredient): boolean {
    return item.kcal !== null && !!item.food_group;
  }

  protected more(): void {
    this.limit.update((n) => n + STEP);
  }

  protected async confirm(list: Ingredient[]): Promise<void> {
    if (list.length > 1 && !(await this.confirmation().ask(`Confirm ${list.length} ingredients?`, 'Confirm all',
      'Their values come from an exact entry of the US food database. Allergens and weights per piece are our own notes, so look through the list first.'))) return;
    await this.api.post('/ingredients/confirm', { ids: list.map((i) => i.id) });
    this.toast.show(list.length > 1 ? `Confirmed ${list.length} ingredients` : `Confirmed ${list[0].name}`);
    await this.load();
  }

  protected async addStartingList(): Promise<void> {
    const { added } = await this.api.post<{ added: number }>('/ingredients/starting-list');
    this.toast.show(added ? `Added or filled ${added} ingredients` : 'Nothing is missing');
    await this.load();
  }

  protected edit(item: Ingredient | null): void {
    this.draft.set(item ? structuredClone(item) : { ...EMPTY, name: this.found().length ? '' : this.search().trim() });
    this.foodSearch.set(this.draft().name);
    this.foods.set([]);
    this.dialog().nativeElement.showModal();
    if (this.draft().name) this.findFood();
  }

  protected set(changes: Partial<Draft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  protected setNumber(field: string, value: number | null): void {
    this.set({ [field]: value });
  }

  protected setAliases(text: string): void {
    this.set({ aliases: text.split(',').map((a) => a.trim()).filter(Boolean) });
  }

  protected toggleAllergen(key: string): void {
    const list = this.draft().allergens;
    this.set({ allergens: list.includes(key) ? list.filter((a) => a !== key) : [...list, key] });
  }

  protected async findFood(): Promise<void> {
    this.foods.set(this.foodSearch().trim() ? await this.api.get<Food[]>('/foods', { search: this.foodSearch() }) : []);
  }

  protected useFood(food: Food): void {
    this.set({
      kcal: food.kcal, protein_g: food.protein, carbs_g: food.carbs, fat_g: food.fat, fdc_id: food.fdc_id, matched_to: food.name,
      grams_per_ml: this.draft().grams_per_ml ?? food.grams_per_ml,
    });
  }

  protected async save(): Promise<void> {
    const { id, ...data } = this.draft();
    if (id) await this.api.put(`/ingredients/${id}`, data);
    else await this.api.post('/ingredients', data);
    this.dialog().nativeElement.close();
    this.toast.show(`Saved ${data.name}`);
    await this.load();
  }

  protected async remove(): Promise<void> {
    const { id, name } = this.draft();
    if (!(await this.confirmation().ask(`Delete ${name}?`, 'Delete'))) return;
    await this.api.delete(`/ingredients/${id}`);
    this.dialog().nativeElement.close();
    await this.load();
  }
}
