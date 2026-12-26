import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dish } from '../../models/sites';
import { FromSites } from './from-sites';

const site = (name: string, status = 'ready', message: string | null = null) => ({ name, status, message, pages: 100, recipes: 2 });
const dish = (name: string, chosen: boolean, options: string[]): Dish => ({ name, chosen, options, sites: 5, sweet: false, minutes: 20, protein: 31 });
const found = {
  target: 15, options: ['high_protein', 'no_cook'], have: { high_protein: 4, no_cook: 0 }, found: 3,
  dishes: [dish('Beef tacos', true, ['high_protein']), dish('Greek salad', true, ['no_cook']), dish('Pea soup', false, ['high_protein'])],
};

describe('Dishes from websites', () => {
  let fixture: ComponentFixture<FromSites>;
  let server: HttpTestingController;
  let page: HTMLElement;
  const settle = async () => { await new Promise((done) => setTimeout(done)); await fixture.whenStable(); };
  const gaps = () => [...page.querySelectorAll('.gaps b')].map((b) => b.textContent);
  const button = (name: string) => [...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [FromSites], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(FromSites);
    server = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    fixture.detectChanges();
    server.expectOne('/api/v1/sites').flush({ sites: [site('a.com'), site('b.com'), site('c.com', 'unusable', 'The site does not allow Claude')], per_site: 30, dishes: 3, looked_at: 3, to_look_at: 3 });
    await settle();
    server.expectOne('/api/v1/sites/dishes?count=20').flush(found);
    await settle();
  });
  afterEach(() => fixture.destroy());

  it('counts the options again when a dish is unticked', async () => {
    expect(gaps()).toEqual(['5 of 15', '1 of 15']);
    page.querySelector<HTMLInputElement>('[aria-label="Add Greek salad"]')!.click();
    await settle();
    expect(gaps()).toEqual(['5 of 15', '0 of 15']);
    expect(page.textContent).toContain('Greek salad');
    expect(page.textContent).not.toContain('Pea soup');
    button('Start with 1').click();
    const request = server.expectOne('/api/v1/imports');
    expect(request.request.body).toEqual({ lines: ['Beef tacos'], sites: [] });
  });

  it('can use only one website, and says why another cannot be used', async () => {
    expect(page.textContent).toContain('The site does not allow Claude');
    button('Only this').click();
    server.expectOne('/api/v1/sites/dishes?count=20&site=a.com').flush(found);
    await settle();
    button('Start with 2').click();
    expect(server.expectOne('/api/v1/imports').request.body).toEqual({ lines: ['Beef tacos', 'Greek salad'], sites: ['a.com'] });
  });
});
