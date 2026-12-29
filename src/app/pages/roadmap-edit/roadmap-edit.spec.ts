import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RoadmapEditPage } from './roadmap-edit';

const dish = (id: string) => ({
  id, title: `Dish ${id}`, image_url: null, status: 'published', duration_minutes: 20, difficulty_level: 'Beginner', main_protein: 'eggs', protein_g: 30, kcal: 400, options: [], roadmaps: 0, updated_at: '',
});
const data = { title: 'Basics', goal: 'Cook.', stages: [{ name: 'A', dishes: ['1'] }, { name: 'B', dishes: ['2'] }, { name: 'C', dishes: [] as string[] }] };

describe('Roadmap editor', () => {
  let fixture: ComponentFixture<RoadmapEditPage>;
  let server: HttpTestingController;
  let page: HTMLElement;
  const settle = async (ms = 0) => { await new Promise((done) => setTimeout(done, ms)); await fixture.whenStable(); };
  const press = (label: string) => page.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
  const stage = (i: number) => page.querySelectorAll('section')[i].textContent;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [RoadmapEditPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(RoadmapEditPage);
    fixture.componentRef.setInput('id', 'm1');
    server = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    fixture.detectChanges();
    await settle(5);
    server.expectOne((r) => r.url === '/api/v1/recipes').flush({ items: ['1', '2', '3'].map(dish), total: 3 });
    server.expectOne('/api/v1/roadmaps/m1').flush({ id: 'm1', status: 'draft', data, dishes: ['1', '2'].map(dish), checks: [] });
    await settle();
  });

  it('adds a dish only once and moves it between stages', async () => {
    expect(page.querySelector('button[aria-label="Add Dish 1"]')).toBeNull();
    press('Add Dish 3');
    await settle();
    expect(stage(0)).toContain('Dish 3');
    expect(page.querySelector('button[aria-label="Add Dish 3"]')).toBeNull();
    press('Move Dish 3 one stage later');
    await settle();
    expect(stage(0)).not.toContain('Dish 3');
    expect(stage(1)).toContain('Dish 3');
  });

  it('asks the server to check changes before they are saved', async () => {
    press('Remove Dish 2');
    await settle(300);
    const request = server.expectOne('/api/v1/roadmaps/m1/check');
    expect(request.request.body.stages[1].dishes).toEqual([]);
    request.flush([{ key: 'stages', text: '', ok: false, problem: "No dish yet in 'B'", needed: true }]);
    await settle();
    expect(page.textContent).toContain("No dish yet in 'B'");
    expect([...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Publish')!.disabled).toBe(true);
  });

  it('sends the locked dishes to AI and shows its answer without saving', async () => {
    press('Lock Dish 1');
    await settle();
    page.querySelector<HTMLButtonElement>('.improve button')!.click();
    const request = server.expectOne('/api/v1/roadmaps/m1/improve');
    expect(request.request.body.locked).toEqual(['1']);
    request.flush({ stages: [data.stages[0], { name: 'B', dishes: ['3'] }, data.stages[2]], dishes: [dish('3')], missing: ['Quiche'] });
    await settle();
    expect(stage(1)).toContain('Dish 3');
    expect(page.textContent).toContain('Not saved');
    expect(page.textContent).toContain('AI would add Quiche');
  });
});
