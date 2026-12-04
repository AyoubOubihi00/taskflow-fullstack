import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../config/api.config';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const credentials = { email: 'account@example.test', password: 'test-only-password' };
  const now = new Date('2026-01-01T10:00:00Z');
  const session = {
    email: credentials.email,
    accessToken: 'test-token',
    expiresAt: '2026-01-01T10:01:00Z',
  };
  const navigateByUrl = vi.fn();
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    navigateByUrl.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      vi.useRealTimers();
    }
  });

  it('posts login credentials and exposes the token only after a successful response', () => {
    const received = vi.fn();
    service.login(credentials).subscribe(received);

    expect(service.accessToken()).toBeNull();
    const request = http.expectOne({ method: 'POST', url: API_URL + '/auth/login' });
    expect(request.request.body).toEqual(credentials);
    request.flush(session);

    expect(received).toHaveBeenCalledWith(session);
    expect(service.accessToken()).toBe(session.accessToken);
  });

  it('posts registration credentials and the optional claim code', () => {
    const registration = { ...credentials, claimCode: 'test-only-claim' };
    service.register(registration).subscribe();

    const request = http.expectOne({ method: 'POST', url: API_URL + '/auth/register' });
    expect(request.request.body).toEqual(registration);
    request.flush(session);

    expect(service.accessToken()).toBe(session.accessToken);
  });

  it('propagates a failed login without establishing a session', () => {
    const error = vi.fn();
    service.login(credentials).subscribe({ error });
    http.expectOne(API_URL + '/auth/login')
      .flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
    expect(service.accessToken()).toBeNull();
  });

  it.each([
    { accessToken: '', expiresAt: session.expiresAt },
    { accessToken: session.accessToken, expiresAt: now.toISOString() },
    { accessToken: session.accessToken, expiresAt: 'invalid-date' },
  ])('rejects unusable sessions %#', invalidSession => {
    const error = vi.fn();
    service.login(credentials).subscribe({ error });
    http.expectOne(API_URL + '/auth/login').flush({ ...session, ...invalidSession });

    expect(error).toHaveBeenCalledWith(expect.any(Error));
    expect(service.accessToken()).toBeNull();
  });

  it('clears the token on logout and cancels its expiry timer', () => {
    establishSession();
    service.logout();
    vi.advanceTimersByTime(60_000);

    expect(service.accessToken()).toBeNull();
    expect(service.sessionNotice()).toBe('');
    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/login', { replaceUrl: true });
  });

  it('expires the session at its deadline and redirects with a notice', () => {
    establishSession();
    vi.advanceTimersByTime(59_999);
    expect(service.accessToken()).toBe(session.accessToken);

    vi.advanceTimersByTime(1);
    expect(service.accessToken()).toBeNull();
    expect(service.sessionNotice()).toContain('Ta session a expiré');
    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/login', { replaceUrl: true });
  });

  it('keeps a replacement token active when an old request is rejected', () => {
    establishSession();
    establishSession({ ...session, accessToken: 'replacement-token', expiresAt: '2026-01-01T10:02:00Z' });

    service.rejectToken(session.accessToken);
    vi.advanceTimersByTime(60_000);
    expect(service.accessToken()).toBe('replacement-token');
    expect(navigateByUrl).not.toHaveBeenCalled();

    service.rejectToken('replacement-token');
    expect(service.accessToken()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/login', { replaceUrl: true });
  });

  function establishSession(response = session) {
    service.login(credentials).subscribe();
    http.expectOne(API_URL + '/auth/login').flush(response);
  }
});
