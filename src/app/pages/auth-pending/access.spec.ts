import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AuthService } from '../../services/auth.service';

const ME = '/api/v1/auth/me';

describe('Getting access', () => {
  let server: HttpTestingController;
  let harness: RouterTestingHarness;
  const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done, 5)); };
  /** The first visit of a page loads its code, which takes a while. */
  const arrive = (url: string) => vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(url), { timeout: 4000 });
  const nobody = () => server.match(ME).forEach((r) => r.flush({}, { status: 401, statusText: 'No' }));
  const page = () => harness.fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  it('opens the link from the mail after signing in, and confirms with it', async () => {
    const router = TestBed.inject(Router);
    void router.navigateByUrl('/auth/confirm?token=abc');
    await settle();
    nobody();
    await arrive('/login');

    void TestBed.inject(AuthService).signIn('ann@example.com', 'secret');
    server.expectOne('/api/v1/auth/login').flush({});
    await settle();
    server.expectOne(ME).flush({ email: 'ann@example.com', role: 'viewer', access_status: 'confirm_email' });
    await arrive('/auth/confirm?token=abc');
    await settle();
    const confirm = server.expectOne('/api/v1/auth/confirm-email');
    expect(confirm.request.body).toEqual({ token: 'abc' });
    confirm.flush(null);
    await settle();
    server.expectOne(ME).flush({ email: 'ann@example.com', role: 'viewer', access_status: 'not_registered' });
    await arrive('/auth/pending');

    await harness.fixture.whenStable();
    [...page().querySelectorAll('button')].find((b) => b.textContent!.includes('Ask for access'))!.click();
    expect(server.expectOne('/api/v1/access-requests').request.body).toEqual({});
  });

  it('brings an administrator from the mail to the team page, also through Google', async () => {
    const router = TestBed.inject(Router);
    void router.navigateByUrl('/team');
    await settle();
    nobody();
    await arrive('/login');
    void router.navigateByUrl('/dashboard'); // Google always comes back to the first page.
    await settle();
    server.expectOne(ME).flush({ email: 'boss@example.com', role: 'admin' });
    await arrive('/team');
  });
});
