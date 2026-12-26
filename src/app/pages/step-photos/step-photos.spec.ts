import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StepPhotosPage } from './step-photos';

const step = (changes: object) => ({
  id: 's1', number: 1, title: 'Fry', instruction: 'Fry it.', image_url: null, image_is_ai: false, description: 'A pan.', outdated: false, status: 'idle', message: null, new_url: null, ...changes,
});
const detail = (...steps: object[]) => ({ title: 'Eggs', ready: true, style: 'Style.', steps });

it('only puts a new photo into the recipe when someone uses it, and marks it as AI', async () => {
  TestBed.configureTestingModule({ imports: [StepPhotosPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(StepPhotosPage);
  const settle = async () => { await new Promise((done) => setTimeout(done)); await fixture.whenStable(); };
  fixture.componentRef.setInput('id', 'r1');
  const server = TestBed.inject(HttpTestingController);
  const page: HTMLElement = fixture.nativeElement;
  const press = (name: string) => [...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!.click();
  fixture.detectChanges();
  server.expectOne('/api/v1/recipes/r1/step-photos').flush(detail(step({}), step({ id: 's2', number: 2, image_url: '/media/a.webp' })));
  await settle();

  press('Create 1 photo');
  const queued = server.expectOne('/api/v1/recipes/r1/step-photos/create');
  expect(queued.request.body).toEqual({ steps: ['s1'] });
  queued.flush(detail(step({ status: 'ready', new_url: '/media/b.webp' })));
  await settle();
  expect(page.textContent).toContain('New photo to check');

  press('Use it');
  expect(server.expectOne('/api/v1/recipes/r1/step-photos/s1/use').request.body).toEqual({ url: '/media/b.webp', is_ai: true });
});
