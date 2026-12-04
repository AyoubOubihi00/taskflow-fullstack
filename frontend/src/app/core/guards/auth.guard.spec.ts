import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { authGuard, guestGuard } from './auth.guard';

describe('authentication route guards', () => {
  const accessToken = vi.fn<() => string | null>();
  let router: Router;

  beforeEach(() => {
    accessToken.mockReset().mockReturnValue(null);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { accessToken } }],
    });
    router = TestBed.inject(Router);
  });

  it('allows authenticated users into a protected route', () => {
    accessToken.mockReturnValue('test-token');
    expect(check(authGuard)).toBe(true);
  });

  it('redirects guests from a protected route to login', () => {
    const redirect = check(authGuard);
    expect(redirect).toBeInstanceOf(UrlTree);
    expect((redirect as UrlTree).toString()).toBe('/login');
  });

  it('allows guests to access authentication routes', () => {
    expect(check(guestGuard)).toBe(true);
  });

  it('redirects authenticated users from authentication routes to the dashboard', () => {
    accessToken.mockReturnValue('test-token');
    const redirect = check(guestGuard);
    expect(redirect).toBeInstanceOf(UrlTree);
    expect((redirect as UrlTree).toString()).toBe('/');
  });

  function check(guard: typeof authGuard) {
    return TestBed.runInInjectionContext(() =>
      guard(new ActivatedRouteSnapshot(), router.routerState.snapshot),
    );
  }
});
