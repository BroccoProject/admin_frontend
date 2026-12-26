import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReviewItem } from '../../models/runs';
import { ReviewPage } from './review';

const check = (key: string, ok: boolean) => ({ key, text: key, ok, problem: ok ? '' : `${key} is wrong` });
const item = (solved: boolean, confirmed: boolean): ReviewItem => ({
  id: 'i1', base: { url: 'https://a.com/x', site: 'a.com', title: 'Omelette' }, others: [], photos: [], checks: [],
  problems: [{ key: 'k', check: 'match', text: "The page says 'hen egg'. We used egg", solved, fixable: false, alias: 'hen egg' }],
  cards: [{ title: 'Whisk', instruction: 'Whisk the eggs.', done_when: null, duration_seconds: null, quotes: ['Beat the eggs well.'], done_from: null, changed: false }],
  ingredients: [{ id: 'egg', name: 'egg', confirmed, matched_to: 'Egg, raw', allergens: ['eggs'], amount: 3, unit: 'piece', quotes: ['3 hen eggs'], grams: 150, protein_g: 19 }],
  recipe: {
    id: 'r1', status: 'draft', origin: 'import', updated_at: '', roadmaps: [], checks: [check('confirmed', confirmed)],
    calculated: { kcal: 200, protein_g: 19, carbs_g: 1, fat_g: 14, options: [], allergens: [], main_protein: 'eggs' },
    data: { title: 'Omelette', image_url: null, duration_minutes: 10, servings: 1 } as ReviewItem['recipe']['data'],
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
    expect(page.querySelector('.cards tbody')?.textContent).toContain('Whisk the eggs.');
    expect(page.textContent).toContain('Not on the page, left empty');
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
