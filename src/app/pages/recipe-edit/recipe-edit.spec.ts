import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { amountText, RecipeDetail } from '../../models/recipe';
import { RecipeSaver } from '../../services/recipe-saver';
import { ToastService } from '../../services/toast.service';
import { Confirm } from '../../ui/ui';
import { RecipeEditPage } from './recipe-edit';

const DETAIL: RecipeDetail = {
  id: 'r1', status: 'draft', origin: 'own', updated_at: '2026-01-01T00:00:00Z', revision: 'one', roadmaps: [], checks: [],
  calculated: { kcal: 500, protein_g: 40, carbs_g: 50, fat_g: 10, options: [], allergens: [], main_protein: 'eggs' },
  data: {
    title: 'Omelette', description: null, difficulty_level: null, duration_minutes: 10, servings: 1, meal_type: null, cuisine: null, dish_type: null, methods: [], occasions: [], skills: [],
    image_url: null, image_source_url: null, image_credit: null, image_license: null, source_url: null, cooked_by_us: false, videos: [],
    ingredients: [{ ingredient_id: 'egg', amount: 3, unit: 'piece', prep_note: null }, { ingredient_id: 'salt', amount: null, unit: null, prep_note: null }],
    steps: [
      { id: 's1', title: 'Whisk', instruction: 'Whisk the eggs.', done_when: null, duration_seconds: null, technique_id: null, image_url: null, image_is_ai: false, ingredients: [{ ingredient_id: 'egg', amount: 2, unit: 'piece' }] },
      { id: 's2', title: 'Fry', instruction: 'Fry them.', done_when: null, duration_seconds: 90, technique_id: null, image_url: null, image_is_ai: false, ingredients: [] },
    ],
  },
};

describe('Recipe editor', () => {
  let fixture: ComponentFixture<RecipeEditPage>;
  let server: HttpTestingController;
  let page: HTMLElement;
  const button = (name: string) => [...page.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent!).trim() === name)!;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [RecipeEditPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(RecipeEditPage);
    fixture.componentRef.setInput('id', 'r1');
    server = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    server.expectOne('/api/v1/recipes/r1').flush(DETAIL);
    server.expectOne('/api/v1/ingredients').flush([{ id: 'egg', name: 'egg', aliases: ['eggs'] }, { id: 'salt', name: 'salt', aliases: [] }]);
    server.expectOne('/api/v1/techniques').flush([]);
    server.expectOne('/api/v1/taxonomy').flush({ option_groups: [], methods: [], occasions: [], skills: ['knife_work', 'eggs', 'searing', 'sauces'].map((key) => ({ key, name: key })), meal_types: [], cuisines: [], dish_types: [], main_proteins: [], allergens: [], food_groups: [], difficulties: [] });
    await fixture.whenStable();
    // The page loads in promises, which finish before the next timer.
    await new Promise((done) => setTimeout(done));
    await fixture.whenStable();
    page = fixture.nativeElement;
  });

  it('only lets you save after a change, and undoing it makes it clean again', async () => {
    expect(button('Save').disabled).toBe(true);
    button('salt').click();
    await fixture.whenStable();
    expect(button('Save').disabled).toBe(false);
    button('salt').click();
    await fixture.whenStable();
    expect(button('Save').disabled).toBe(true);
  });

  it('sends the steps in their new order', async () => {
    button('Move step down').click();
    await fixture.whenStable();
    button('Save').click();
    const request = server.expectOne({ method: 'PUT', url: '/api/v1/recipes/r1' });
    expect(request.request.body.data.steps.map((s: { id: string }) => s.id)).toEqual(['s2', 's1']);
  });

  it('keeps the skill that was ticked first as the main skill, and allows three', async () => {
    const box = (name: string) => [...page.querySelectorAll('label')].find((l) => l.textContent!.trim().startsWith(name))!.querySelector('input')!;
    for (const name of ['searing', 'knife_work', 'eggs']) {
      box(name).click();
      await fixture.whenStable();
    }
    expect(box('searing').parentElement!.textContent).toContain('(main)');
    expect(box('sauces').disabled).toBe(true);
    expect(box('eggs').disabled).toBe(false);
    button('Save').click();
    expect(server.expectOne({ method: 'PUT', url: '/api/v1/recipes/r1' }).request.body.data.skills).toEqual(['searing', 'knife_work', 'eggs']);
  });

  it('takes a removed ingredient out of the steps too', async () => {
    button('Remove egg').click();
    await fixture.whenStable();
    button('Save').click();
    expect(server.expectOne({ method: 'PUT', url: '/api/v1/recipes/r1' }).request.body.data.steps[0].ingredients).toEqual([]);
  });

  it('shows the step like the app does', () => {
    expect(page.querySelector('app-phone-card')?.textContent).toContain('Step 1 of 2');
    expect(page.querySelector('app-phone-card .chips')?.textContent).toContain('2 egg');
  });

  it('knows how much each step needs', async () => {
    const amounts = () => [...page.querySelectorAll<HTMLInputElement>('.parts input')].map((i) => i.value);
    expect(amounts()).toEqual(['2']);
    button('Remove step').click();  // Then no step has the eggs, so the next one gets all of them.
    await fixture.whenStable();
    button('egg').click();
    await fixture.whenStable();
    expect(amounts()).toEqual(['3']);
    const field = page.querySelector<HTMLInputElement>('.parts input')!;
    field.value = '1';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    button('Save').click();
    expect(server.expectOne({ method: 'PUT', url: '/api/v1/recipes/r1' }).request.body.data.steps[0].ingredients).toEqual([{ ingredient_id: 'egg', amount: 1, unit: 'piece' }]);
  });
});

describe('Two people in the recipe editor', () => {
  // The first describe has the page, so this only looks at what goes to the server.
  const settle = () => new Promise((done) => setTimeout(done));
  const setup = () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    return { saver: TestBed.inject(RecipeSaver), server: TestBed.inject(HttpTestingController), toast: TestBed.inject(ToastService) };
  };
  const refuse = (server: HttpTestingController) => server.expectOne({ method: 'PUT', url: '/api/v1/recipes/r1' }).flush({ detail: 'Somebody changed it.' }, { status: 409, statusText: 'Conflict' });
  const asks = (answer: boolean) => ({ ask: vi.fn().mockResolvedValue(answer) }) as unknown as Confirm & { ask: ReturnType<typeof vi.fn> };

  it('puts both changes together without a question', async () => {
    const { saver, server, toast } = setup();
    const confirm = asks(false);
    const shown = vi.spyOn(toast, 'show');
    const saving = saver.save(DETAIL, { ...DETAIL.data, servings: 4 }, confirm);
    refuse(server);
    await settle();
    server.expectOne({ method: 'GET', url: '/api/v1/recipes/r1' }).flush({ ...DETAIL, revision: 'two', data: { ...DETAIL.data, image_url: 'new' } });
    await settle();
    const again = server.expectOne({ method: 'PUT', url: '/api/v1/recipes/r1' });
    expect(again.request.body).toEqual({ revision: 'two', data: { ...DETAIL.data, image_url: 'new', servings: 4 } });
    again.flush({ ...DETAIL, revision: 'three' });
    expect((await saving)?.revision).toBe('three');
    expect(confirm.ask).not.toHaveBeenCalled();
    expect(shown.mock.calls).toEqual([['Saved, together with what somebody else changed meanwhile']]);
  });

  it('asks before it replaces what somebody else wrote', async () => {
    const { saver, server } = setup();
    const confirm = asks(false);
    const saving = saver.save(DETAIL, { ...DETAIL.data, title: 'Mine' }, confirm);
    refuse(server);
    await settle();
    server.expectOne({ method: 'GET', url: '/api/v1/recipes/r1' }).flush({ ...DETAIL, revision: 'two', data: { ...DETAIL.data, title: 'Theirs' } });
    expect(await saving).toBeNull();
    expect(confirm.ask.mock.calls[0][2]).toContain('You both changed: title');
    server.verify();
  });
});

describe('amountText', () => {
  it('uses fractions and hides the word piece', () => {
    expect(amountText(0.5, 'tsp')).toBe('½ tsp');
    expect(amountText(1.25, 'tbsp')).toBe('1¼ tbsp');
    expect(amountText(2, 'piece')).toBe('2');
    expect(amountText(312.4, 'g')).toBe('312 g');
    expect(amountText(0.06, 'tsp')).toBe('0.06 tsp');
    expect(amountText(null, 'g')).toBe('');
  });
});
