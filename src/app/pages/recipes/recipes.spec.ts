import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RecipesPage } from './recipes';

const row = (id: string, status = 'draft') => ({ id, title: id, status, image_url: null, duration_minutes: 10, protein_g: 30, kcal: 400, options: [], roadmaps: 0 });

describe('All recipes', () => {
  let fixture: ComponentFixture<RecipesPage>;
  let server: HttpTestingController;
  let page: HTMLElement;
  const button = (name: string) => [...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === name) as HTMLButtonElement;
  const box = (name: string) => page.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!;
  const settle = async (wait = 0) => { await new Promise((done) => setTimeout(done, wait)); await fixture.whenStable(); };
  const answer = (items: unknown[]) => server.expectOne((r) => r.url === '/api/v1/recipes').flush({ items, total: items.length });

  const open = async (admin: boolean) => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    TestBed.configureTestingModule({ imports: [RecipesPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { isAdmin: signal(admin) } }] });
    fixture = TestBed.createComponent(RecipesPage);
    server = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    fixture.detectChanges();
    await settle();
    answer([row('Soup'), row('Stew', 'published'), row('Pie')]);
    await settle();
  };

  it('deletes the selected recipes after one question', async () => {
    await open(true);
    expect(button('Delete').disabled).toBe(true);
    box('Select all on this page').click();
    await settle();
    box('Select Pie').click();
    await settle();
    expect(page.textContent).toContain('2 selected');
    expect(box('Select all on this page').indeterminate).toBe(true);

    button('Delete').click();
    await settle();
    const dialog = page.querySelector('app-confirm dialog') as HTMLDialogElement;
    expect(dialog.textContent).toContain('Delete 2 recipes?');
    expect(dialog.textContent).toContain('Soup, Stew. 1 of them is published.');
    dialog.returnValue = 'yes';
    dialog.dispatchEvent(new Event('close'));
    await settle();
    const request = server.expectOne('/api/v1/recipes/delete');
    expect(request.request.body).toEqual({ ids: ['Soup', 'Stew'] });
    request.flush({ deleted: 2, kept: [] });
    await settle(250);
    answer([row('Pie')]);
    await settle();
    expect(page.querySelectorAll('tbody tr').length).toBe(1);
    expect(button('Delete').disabled).toBe(true);
  });

  it('shows no checkboxes to people who may not delete', async () => {
    await open(false);
    expect(page.querySelectorAll('input[type=checkbox]').length).toBe(0);
    expect(button('Delete')).toBeUndefined();
  });
});
