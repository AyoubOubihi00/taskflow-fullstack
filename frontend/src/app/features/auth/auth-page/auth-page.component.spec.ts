import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { AuthPageComponent } from './auth-page.component';

describe('AuthPageComponent', () => {
  const credentials = { email: 'account@example.test', password: 'test-only-password' };
  const auth = { login: vi.fn(), register: vi.fn(), sessionNotice: signal('') };
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(() => {
    auth.login.mockReset();
    auth.register.mockReset();
    auth.sessionNotice.set('');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: AuthPageComponent },
          { path: 'register', component: AuthPageComponent, data: { registration: true } },
        ]),
        { provide: AuthService, useValue: auth },
      ],
    });
  });

  it('blocks login with an invalid email or a blank password and shows both errors', async () => {
    await render('/login');
    type('#account-email', 'invalid-email');
    type('#account-password', '   ');
    submit();

    expect(auth.login).not.toHaveBeenCalled();
    expect(page.querySelector('#email-feedback')?.textContent).toContain('adresse e-mail valide');
    expect(page.querySelector('#password-feedback')?.textContent).toContain('mot de passe est obligatoire');
  });

  it('prevents duplicate submissions while login is pending and redirects on success', async () => {
    const login = new Subject<void>();
    auth.login.mockReturnValue(login);
    await render('/login');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    enterCredentials();

    submit();
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    submit();
    expect(auth.login).toHaveBeenCalledExactlyOnceWith(credentials);

    login.next();
    login.complete();
    harness.detectChanges();

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/', { replaceUrl: true });
    expect(page.querySelector<HTMLInputElement>('#account-password')?.value).toBe('');
  });

  it('shows a session notice and recovers from rejected login without clearing the email', async () => {
    auth.sessionNotice.set('Ta session a expiré.');
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    await render('/login');
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Ta session a expiré');
    enterCredentials();
    submit();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('mot de passe incorrect');
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);
    expect(page.querySelector<HTMLInputElement>('#account-email')?.value).toBe(credentials.email);
  });

  it('rejects short registration passwords and enforces the UTF-8 byte limit', async () => {
    await render('/register');
    type('#account-email', credentials.email);
    type('#account-password', 'short');
    submit();
    expect(page.querySelector('#password-feedback .auth-field-error')?.textContent).toContain('12 caractères');

    type('#account-password', 'é'.repeat(37));
    submit();
    expect(page.querySelector('#password-feedback .auth-field-error')?.textContent).toContain('72 octets');
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('submits regular registration without a claim code and displays field errors from the API', async () => {
    const serverError = 'Cette adresse e-mail est déjà utilisée.';
    auth.register.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'Inscription refusée.', errors: { email: [serverError] } },
    })));
    await render('/register');
    enterCredentials();
    expect(page.querySelector('#claim-code')).toBeNull();
    submit();

    expect(auth.register).toHaveBeenCalledExactlyOnceWith({ ...credentials, claimCode: undefined });
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Inscription refusée');
    expect(page.querySelector('#email-feedback')?.textContent).toContain(serverError);

    type('#account-email', 'updated@example.test');
    harness.detectChanges();
    expect(page.querySelector('#email-feedback')?.textContent).not.toContain(serverError);
  });

  async function render(url: string) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, AuthPageComponent);
    page = harness.routeNativeElement!;
  }

  function type(selector: string, value: string) {
    const input = page.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function enterCredentials() {
    type('#account-email', credentials.email);
    type('#account-password', credentials.password);
  }

  function submit() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
  }
});
