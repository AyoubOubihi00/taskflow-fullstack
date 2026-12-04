import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TASKS_URL } from '../../core/config/api.config';
import { TaskApiService, taskErrorMessage } from './task-api.service';
import { TaskRequestDTO, TaskResponseDTO } from './task.model';

describe('TaskApiService', () => {
  const draft: TaskRequestDTO = { title: 'Review notes', description: null, status: 'TODO' };
  const task: TaskResponseDTO = { ...draft, id: 21 };
  const taskUrl = TASKS_URL + '/' + task.id;
  let service: TaskApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TaskApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('retrieves tasks, including legacy tasks without a status', () => {
    const tasks = [task, { ...task, id: 22, status: null }];
    const received = vi.fn();
    service.getTasks().subscribe(received);
    http.expectOne({ method: 'GET', url: TASKS_URL }).flush(tasks);

    expect(received).toHaveBeenCalledWith(tasks);
  });

  it('posts a task draft and returns the created task', () => {
    const received = vi.fn();
    service.create(draft).subscribe(received);

    const request = http.expectOne({ method: 'POST', url: TASKS_URL });
    expect(request.request.body).toEqual(draft);
    request.flush(task, { status: 201, statusText: 'Created' });
    expect(received).toHaveBeenCalledWith(task);
  });

  it('updates the task at its item URL and returns the server response', () => {
    const edited: TaskRequestDTO = { ...draft, status: 'DONE' };
    const received = vi.fn();
    service.update(task.id, edited).subscribe(received);

    const request = http.expectOne({ method: 'PUT', url: taskUrl });
    expect(request.request.body).toEqual(edited);
    const saved = { ...edited, id: task.id };
    request.flush(saved);
    expect(received).toHaveBeenCalledWith(saved);
  });

  it('deletes the task and completes on a no-content response', () => {
    const complete = vi.fn();
    service.delete(task.id).subscribe({ complete });
    const request = http.expectOne({ method: 'DELETE', url: taskUrl });
    expect(request.request.body).toBeNull();
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(complete).toHaveBeenCalledOnce();
  });

  it('preserves the status and response body when a task no longer exists', () => {
    const error = vi.fn();
    service.update(task.id, draft).subscribe({ error });
    const body = { message: 'Task not found' };
    http.expectOne(taskUrl).flush(body, { status: 404, statusText: 'Not Found' });

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 404, error: body }));
  });
});

describe('taskErrorMessage', () => {
  it('uses the API message when one is present', () => {
    const error = new HttpErrorResponse({ status: 400, error: { message: 'Invalid title' } });
    expect(taskErrorMessage(error, 'Fallback')).toBe('Invalid title');
  });

  it('explains connectivity and access errors when no API message is available', () => {
    expect(taskErrorMessage(new HttpErrorResponse({ status: 0 }), 'Fallback'))
      .toContain('Impossible de joindre');
    expect(taskErrorMessage(new HttpErrorResponse({ status: 403 }), 'Fallback'))
      .toContain('accès à cette action');
    expect(taskErrorMessage(new Error('Unexpected error'), 'Fallback')).toBe('Fallback');
  });
});
