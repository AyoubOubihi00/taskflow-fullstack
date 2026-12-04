import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL, TASKS_URL } from '../config/api.config';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const accessToken = vi.fn<() => string | null>();
  const rejectToken = vi.fn();
  let client: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    accessToken.mockReset().mockReturnValue('test-token');
    rejectToken.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { accessToken, rejectToken } },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('adds the bearer token to task collection and individual task requests', () => {
    client.get(TASKS_URL).subscribe();
    client.delete(TASKS_URL + '/23').subscribe();

    for (const url of [TASKS_URL, TASKS_URL + '/23']) {
      const request = http.expectOne(url);
      expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
      request.flush(null);
    }
  });

  it('does not send the token to authentication, lookalike or third-party URLs', () => {
    const urls = [API_URL + '/auth/login', TASKS_URL + '-archive', 'https://other.example.test/api/tasks'];
    for (const url of urls) {
      client.get(url).subscribe();
      const request = http.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush(null);
    }
    expect(accessToken).not.toHaveBeenCalled();
  });

  it('leaves unauthenticated task requests without a bearer header', () => {
    accessToken.mockReturnValue(null);
    client.get(TASKS_URL).subscribe();

    const request = http.expectOne(TASKS_URL);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
  });

  it('rejects the token sent with an unauthorized request and propagates the error', () => {
    const error = vi.fn();
    client.get(TASKS_URL).subscribe({ error });
    const request = http.expectOne(TASKS_URL);
    accessToken.mockReturnValue('new-token');
    request.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(rejectToken).toHaveBeenCalledExactlyOnceWith('test-token');
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
  });

  it('propagates forbidden responses without ending the session', () => {
    const error = vi.fn();
    client.get(TASKS_URL).subscribe({ error });
    http.expectOne(TASKS_URL).flush(null, { status: 403, statusText: 'Forbidden' });

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }));
    expect(rejectToken).not.toHaveBeenCalled();
  });
});
