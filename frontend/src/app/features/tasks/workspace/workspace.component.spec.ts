import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { TaskApiService } from '../task-api.service';
import { TaskResponseDTO } from '../task.model';
import { WorkspaceComponent } from './workspace.component';

describe('WorkspaceComponent and task dialogs', () => {
  const tasks: TaskResponseDTO[] = [
    { id: 21, title: 'Préparer un brouillon', description: null, status: 'TODO' },
    { id: 22, title: 'Relire la checklist', description: null, status: 'IN_PROGRESS' },
    { id: 23, title: 'Vérifier le brouillon', description: null, status: 'DONE' },
    { id: 24, title: 'Archiver les notes', description: null, status: null },
    { id: 25, title: 'Classer les notes', description: null, status: null },
    { id: 26, title: 'Relire le résumé', description: null, status: 'TODO' },
  ];
  const api = { getTasks: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const logout = vi.fn();
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(() => {
    api.getTasks.mockReset().mockReturnValue(of(tasks));
    api.create.mockReset();
    api.update.mockReset();
    api.delete.mockReset();
    logout.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: WorkspaceComponent, data: { dashboard: true } },
          { path: 'tasks', component: WorkspaceComponent },
        ]),
        { provide: AuthService, useValue: { logout } },
        { provide: TaskApiService, useValue: api },
      ],
    });
  });

  it('counts each status and rounds completion using all tasks, including unclassified tasks', async () => {
    await render('/');

    expect(texts('.stat-card strong')).toEqual(['6', '2', '1', '1']);
    expect(page.querySelector('.progress-ring')?.getAttribute('aria-label'))
      .toBe('17 pour cent de tâches terminées');
    expect(texts('tbody .status-pill')).toContain('Sans statut');
  });

  it('combines the URL status and normalized search and clears both filters', async () => {
    await render('/tasks?status=TODO');
    expect(texts('tbody th strong')).toEqual(['Relire le résumé', 'Préparer un brouillon']);

    type('input[type="search"]', '  preparer  ');
    expect(texts('tbody th strong')).toEqual(['Préparer un brouillon']);

    await clickFilter('Terminées');
    expect(TestBed.inject(Router).url).toBe('/tasks?status=DONE');
    expect(page.querySelector('.list-state')?.textContent).toContain('Aucune tâche ne correspond');

    page.querySelector<HTMLButtonElement>('.list-state button')!.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/tasks');
    expect(page.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('');
    expect(texts('tbody th strong')).toEqual(tasks.map(task => task.title).reverse());
  });

  it('treats an unknown status query parameter as unfiltered', async () => {
    await render('/tasks?status=unknown');

    expect(page.querySelector('.filter[aria-pressed="true"]')?.textContent).toContain('Toutes');
    expect(texts('tbody th strong')).toHaveLength(tasks.length);
  });

  it('shows loading and a retryable error before rendering the empty dashboard', async () => {
    const loading = new Subject<TaskResponseDTO[]>();
    api.getTasks.mockReturnValueOnce(loading).mockReturnValueOnce(of([]));
    await render('/');
    const create = page.querySelector<HTMLButtonElement>('header button.button-primary')!;
    expect(create.disabled).toBe(true);

    loading.error(new HttpErrorResponse({ status: 0 }));
    harness.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Impossible de joindre');
    expect(create.disabled).toBe(true);

    page.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    harness.detectChanges();
    expect(api.getTasks).toHaveBeenCalledTimes(2);
    expect(page.querySelector('.list-state')?.textContent).toContain('Aucune tâche pour le moment');
    expect(page.querySelector('.progress-ring')?.getAttribute('aria-label')).toContain('0 pour cent');
    expect(create.disabled).toBe(false);
  });

  it('blocks invalid task drafts and accepts the exact title and description limits', async () => {
    const title = 'T'.repeat(120);
    const description = 'D'.repeat(2000);
    api.create.mockReturnValue(of({ id: 31, title, description, status: 'TODO' }));
    await render('/tasks');
    const dialog = openCreateDialog();

    type('#task-title', '   ');
    submitTask();
    expect(dialog.querySelector('#title-feedback')?.textContent).toContain('titre est obligatoire');

    type('#task-title', title + 'T');
    type('#task-description', description + 'D');
    submitTask();
    expect(dialog.querySelector('#title-feedback')?.textContent).toContain('120 caractères');
    expect(dialog.querySelector('#description-feedback')?.textContent).toContain('2000 caractères');
    expect(api.create).not.toHaveBeenCalled();

    type('#task-title', title);
    type('#task-description', description);
    submitTask();
    expect(api.create).toHaveBeenCalledExactlyOnceWith({ title, description, status: 'TODO' });
    expect(dialog.open).toBe(false);
    expect(texts('tbody th strong')[0]).toBe(title);
    expect(page.querySelector('.notice-success')?.textContent).toContain('Tâche créée');
  });

  it('prefills the edit form, preserves server errors and replaces the row after a retry', async () => {
    const original = tasks[0];
    const title = 'Finaliser le brouillon';
    api.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'Données invalides.', errors: { title: ['Ce titre est indisponible.'] } },
    }))).mockReturnValueOnce(of({ ...original, title }));
    await render('/tasks');
    const [dialog] = page.querySelectorAll('dialog');
    page.querySelector<HTMLButtonElement>(`[aria-label="Modifier ${original.title}"]`)!.click();
    harness.detectChanges();
    expect(dialog.querySelector<HTMLInputElement>('#task-title')?.value).toBe(original.title);

    submitTask();
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('Données invalides');
    expect(dialog.querySelector('#title-feedback')?.textContent).toContain('Ce titre est indisponible');
    expect(texts('tbody th strong')).toContain(original.title);

    type('#task-title', title);
    submitTask();
    expect(api.update).toHaveBeenLastCalledWith(original.id, { title, description: null, status: 'TODO' });
    expect(dialog.open).toBe(false);
    expect(texts('tbody th strong')).toContain(title);
    expect(texts('tbody th strong')).not.toContain(original.title);
    expect(page.querySelector('.notice-success')?.textContent).toContain('Tâche modifiée');
  });

  it('keeps the task after a failed deletion and removes it only after confirmation succeeds', async () => {
    const task = tasks[0];
    api.delete.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403 })))
      .mockReturnValueOnce(of(undefined));
    await render('/tasks');
    page.querySelector<HTMLButtonElement>(`[aria-label="Supprimer ${task.title}"]`)!.click();
    harness.detectChanges();
    const dialog = page.querySelector<HTMLDialogElement>('dialog[open]')!;
    const confirm = Array.from(dialog.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === 'Supprimer')!;
    expect(dialog.textContent).toContain(task.title);
    expect(api.delete).not.toHaveBeenCalled();

    confirm.click();
    harness.detectChanges();
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('accès à cette action');
    expect(texts('tbody th strong')).toContain(task.title);

    confirm.click();
    harness.detectChanges();
    expect(api.delete.mock.calls).toEqual([[task.id], [task.id]]);
    expect(dialog.open).toBe(false);
    expect(texts('tbody th strong')).not.toContain(task.title);
    expect(page.querySelector('.notice-success')?.textContent).toContain('Tâche supprimée');
  });

  async function render(url: string) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, WorkspaceComponent);
    page = harness.routeNativeElement!;
    // jsdom does not implement native dialog interactions.
    for (const dialog of page.querySelectorAll('dialog')) {
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => { dialog.open = false; };
    }
  }

  function texts(selector: string) {
    return Array.from(page.querySelectorAll(selector), element => element.textContent?.trim());
  }

  function type(selector: string, value: string) {
    const field = page.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
  }

  async function clickFilter(label: string) {
    const button = Array.from(page.querySelectorAll<HTMLButtonElement>('.filter'))
      .find(filter => filter.textContent?.trim() === label)!;
    button.click();
    await harness.fixture.whenStable();
  }

  function openCreateDialog() {
    page.querySelector<HTMLButtonElement>('header button.button-primary')!.click();
    harness.detectChanges();
    return page.querySelector<HTMLDialogElement>('dialog[open]')!;
  }

  function submitTask() {
    page.querySelector('dialog[open] form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
  }
});
