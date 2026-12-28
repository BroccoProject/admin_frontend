import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReviewItem } from '../../models/runs';
import { ReviewPage } from './review';

const check = (key: string, ok: boolean) => ({ key, text: key, ok, problem: ok ? '' : `${key} is wrong` });
const item = (solved: boolean, confirmed: boolean): ReviewItem => ({
  id: 'i1', base: { url: 'https://a.com/x', site: 'a.com', title: 'Omelette', kcal: 211.6, protein: 18 }, others: [], photos: [], checks: [],
  problems: [{ key: 'k', check: 'match', text: "The page says 'hen egg'. We used egg", solved, fixable: false, alias: 'hen egg' }],
  cards: [{ title: 'Whisk', instruction: 'Whisk the eggs.', done_when: null, duration_seconds: null, quotes: ['Beat the eggs well.'], original: ['Dobrze ubij jajka.'], done_from: null, changed: false, ingredients: [{ name: 'egg', amount: 3, unit: 'piece' }, { name: 'salt', amount: null, unit: null }] }],
  page_minutes: 5,
  ingredients: [{ id: 'egg', name: 'egg', confirmed, matched_to: 'Egg, raw', allergens: ['eggs'], amount: 3, unit: 'piece', quotes: ['3 hen eggs'], original: ['3 kurze jajka'], grams: 150, protein_g: 19 }],
  recipe: {
    id: 'r1', status: 'draft', origin: 'import', updated_at: '', revision: 'one', roadmaps: [], checks: [check('confirmed', confirmed)],
    calculated: { kcal: 200, protein_g: 19, carbs_g: 1, fat_g: 14, options: [], allergens: [], main_protein: 'eggs' },
    data: { title: 'Omelette', image_url: null, duration_minutes: 10, servings: 1, videos: [{ youtube_id: 'abc', title: 'Perfect omelette', channel: 'Ann Cooks' }] } as ReviewItem['recipe']['data'],
  },
});

describe('Review', () => {
  let fixture: ComponentFixture<ReviewPage>;
  let server: HttpTestingController;
  let page: HTMLElement;
  const button = (name: string) => [...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
  const settle = async () => { await new Promise((done) => setTimeout(done)); await fixture.whenStable(); };

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [ReviewPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(ReviewPage);
    server = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    fixture.detectChanges();
    server.expectOne('/api/v1/settings').flush({ batch_publishing: false });
    server.expectOne('/api/v1/imports/review').flush([{ id: 'i1', title: 'Omelette', image_url: null, state: 'check', problems: 2 }]);
    await settle();
    server.expectOne('/api/v1/imports/review/i1').flush(item(false, false));
    await settle();
  });

  it('shows the page next to our card', () => {
    expect(page.querySelector('.cards tbody')?.textContent).toContain('Beat the eggs well.');
    expect(page.querySelector('.cards tbody')?.textContent).toContain('Original: Dobrze ubij jajka.');
    expect(page.querySelector('.cards tbody')?.textContent).toContain('Whisk the eggs.');
    expect(page.querySelector('.cards tbody')?.textContent).toContain('Shows: 3 egg, salt');
    expect(page.querySelector('.kv')?.textContent).toContain('10 min (page: 5 min, without the waiting)');
    expect(page.textContent).toContain('Not on the page, left empty');
    expect(page.querySelector('.kv')?.textContent).toContain('200 kcal (page: 212 kcal)');
    expect(page.querySelector('.kv')?.textContent).toContain('Perfect omelette by Ann Cooks');
  });

  it('does not call a check passed that could not run', async () => {
    button('Yes, it is the same').click();
    const checks = [{ ...check('nutrition', true), by: 'Code', skipped: 'No page gives its nutrition' }, { ...check('time', true), by: 'Code', skipped: null }];
    server.expectOne({ method: 'POST', url: '/api/v1/imports/review/i1/solve' }).flush({ ...item(true, true), checks });
    await settle();
    button('Checks').click();
    await settle();
    const rows = [...page.querySelectorAll('tbody tr')].map((r) => r.textContent!);
    expect(rows.find((r) => r.includes('nutrition'))).toMatch(/No page gives its nutrition.*Not checked/);
    expect(rows.find((r) => r.includes('time'))).toContain('Passed');
  });

  it('lets AI fix what is wrong with the text', async () => {
    expect(button('Fix with AI')).toBeUndefined();
    button('Yes, it is the same').click();
    const text = { key: 't', check: 'compare', text: 'Card 1: Say how long.', solved: false, fixable: true };
    server.expectOne({ method: 'POST', url: '/api/v1/imports/review/i1/solve' }).flush({ ...item(true, true), problems: [text] });
    await settle();
    button('Fix with AI').click();
    server.expectOne({ method: 'POST', url: '/api/v1/imports/review/i1/fix' }).flush(null);
    await settle();
    server.expectOne('/api/v1/imports/review').flush([]);
    await settle();
    expect(page.textContent).toContain('Nothing to review');
  });

  it('asks to confirm or change an estimated amount', async () => {
    button('Yes, it is the same').click();
    const guess = { key: 'e', check: 'estimate', text: "The page says '1 scoop'. We estimated 30 g", solved: false, fixable: false };
    server.expectOne({ method: 'POST', url: '/api/v1/imports/review/i1/solve' }).flush({ ...item(true, true), problems: [guess] });
    await settle();
    expect(page.querySelector('.alert')?.textContent).toContain('We estimated 30 g');
    expect([...page.querySelectorAll('.alert a')].map((a) => a.textContent)).toEqual(['Change']);
    button('Confirm').click();
    const call = server.expectOne({ method: 'POST', url: '/api/v1/imports/review/i1/solve' });
    expect(call.request.body).toEqual({ key: 'e' });
    call.flush(item(true, true));
    await settle();
    expect(button('Publish and next').disabled).toBe(false);
  });

  it('can only publish when every problem is solved and every check passes', async () => {
    expect(button('Publish and next').disabled).toBe(true);
    button('Yes, it is the same').click();
    server.expectOne({ method: 'POST', url: '/api/v1/imports/review/i1/solve' }).flush(item(true, false));
    await settle();
    expect(button('Publish and next').disabled).toBe(true);

    button('Look at them').click();
    await settle();
    button('Confirm').click();
    server.expectOne('/api/v1/ingredients/confirm').flush({});
    await settle();
    server.expectOne('/api/v1/imports/review/i1').flush(item(true, true));
    await settle();
    server.expectOne('/api/v1/imports/review').flush([{ id: 'i1', title: 'Omelette', image_url: null, state: 'ready', problems: 0 }]);
    await settle();
    expect(button('Publish and next').disabled).toBe(false);
  });
});

describe('Quick check', () => {
  let fixture: ComponentFixture<ReviewPage>;
  let server: HttpTestingController;
  let page: HTMLElement;
  const settle = async () => { await new Promise((done) => setTimeout(done)); await fixture.whenStable(); };
  const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }));
  const row = (name: string, more = {}) => ({
    id: name, name, matched_to: `${name}, raw`, kcal: 10, protein_g: 1, allergens: [], food_group: 'vegetable', contains_meat: false, quotes: [`1 ${name}`], recipes: ['Omelette'], alias: null, key: null, item: 'i1', recipe_id: 'r1', ...more,
  });
  const queue = ['i1', 'i2'].map((id) => ({ id, title: id, image_url: null, state: 'ready', problems: 0 }));

  async function open(news: object[], first: ReviewItem): Promise<void> {
    TestBed.configureTestingModule({ imports: [ReviewPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(ReviewPage);
    fixture.componentRef.setInput('quick', true);
    server = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    fixture.detectChanges();
    server.expectOne('/api/v1/settings').flush({ batch_publishing: false });
    server.expectOne('/api/v1/imports/review').flush(queue);
    await settle();
    server.expectOne('/api/v1/imports/review/ingredients').flush(news);
    await settle();
    server.expectOne('/api/v1/imports/review/i1').flush(first);
    await settle();
  }
  afterEach(() => fixture.destroy());

  it('asks about every ingredient once, then shows the recipes', async () => {
    await open([row('leek', { food_group: null, contains_meat: true }), row('pepper', { alias: 'orange pepper', key: 'match: x' })], item(true, true));
    const rows = [...page.querySelectorAll('.news tbody tr')].map((r) => r.textContent!);
    expect(rows[0]).toMatch(/None yet\s*With meat or fish/);
    expect(rows[1]).toMatch(/vegetable\s*No meat or fish/);
    expect(page.querySelector('.news')!.textContent).toContain("The same as 'orange pepper'?");
    const answer = async () => {
      page.querySelector<HTMLButtonElement>('.news button')!.click();
      const request = server.expectOne((r) => r.method === 'POST');
      request.flush({});
      await settle();
      server.expectOne('/api/v1/imports/review').flush(queue);
      await settle();
      server.expectOne('/api/v1/imports/review/i1').flush(item(true, true));
      await settle();
      return [request.request.url, request.request.body];
    };
    expect(await answer()).toEqual(['/api/v1/ingredients/confirm', { ids: ['leek'] }]);
    expect(await answer()).toEqual(['/api/v1/imports/review/i1/solve', { key: 'match: x' }]);
    expect(page.querySelector('.news')).toBeNull();
    expect(page.textContent).toContain('Whisk the eggs.');
    expect(page.textContent).toContain('3 hen eggs');
  });

  it('publishes with P only when nothing is open, and N shows the next one', async () => {
    await open([], item(false, true));
    press('p');
    server.expectNone('/api/v1/imports/review/publish');
    press('n');
    await settle();
    server.expectOne('/api/v1/imports/review/i2').flush({ ...item(true, true), id: 'i2' });
    await settle();
    press('p');
    expect(server.expectOne('/api/v1/imports/review/publish').request.body).toEqual({ ids: ['i2'] });
  });
});
