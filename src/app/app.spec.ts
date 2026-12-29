import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { errorText } from './services/api';
import { AuthService } from './services/auth.service';
import { Sorting } from './ui/ui';

describe('Panel', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined }));
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  });

  async function start(role: string) {
    const loaded = TestBed.inject(AuthService).loadUser();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/me').flush({ role, email: 'a@b.c' });
    await loaded;
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the team page only to admins', async () => {
    expect((await start('admin')).querySelector('nav')?.textContent).toContain('Team');
  });

  it('shows editors a menu without the team page', async () => {
    const menu = (await start('editor')).querySelector('nav')?.textContent;
    expect(menu).toContain('Connections and limits');
    expect(menu).not.toContain('Team');
  });

  it('shows no menu without a role', async () => {
    expect((await start('viewer')).querySelector('nav')).toBeNull();
  });

  it('follows the computer and remembers the chosen colours', async () => {
    const page = await start('editor');
    const button = page.querySelector<HTMLButtonElement>('button[aria-label="Use light colours"]')!;
    button.click();
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
  });
});

describe('errorText', () => {
  it('uses the message of the server', () => {
    expect(errorText(new HttpErrorResponse({ status: 422, error: { detail: 'Too long' } }))).toBe('Too long');
    expect(errorText(new HttpErrorResponse({ status: 422, error: { detail: [{ loc: ['body', 'title'], msg: 'Field required' }] } }))).toBe('title: Field required');
    expect(errorText(new HttpErrorResponse({ status: 0 }))).toContain('cannot be reached');
  });
});

describe('Sorting', () => {
  it('sorts by a column and turns around on the second click', () => {
    const sorting = new Sorting<{ n: number }>({ n: (row) => row.n });
    const rows = [{ n: 2 }, { n: 10 }, { n: 1 }];
    sorting.toggle('n');
    expect(sorting.apply(rows).map((r) => r.n)).toEqual([1, 2, 10]);
    sorting.toggle('n');
    expect(sorting.apply(rows).map((r) => r.n)).toEqual([10, 2, 1]);
  });
});
