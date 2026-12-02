import { Inject, Injectable } from '@angular/core';
import {
  HttpBackend,
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Observable, firstValueFrom, lastValueFrom, timeout } from 'rxjs';
import { API_URL } from '../config/api-target';
import { AuthResponse, CsrfResponse } from '../models/api.models';
import { SessionStateService } from './session-state.service';
@Injectable({ providedIn: 'root' })
export class ApiSecurityService {
  private readonly raw: HttpClient;
  private token: string | null = null;
  private pending: Promise<string> | null = null;
  private generation = 0;
  private tail: Promise<void> = Promise.resolve();
  constructor(
    backend: HttpBackend,
    @Inject(API_URL) private base: string,
    private state: SessionStateService,
  ) {
    this.raw = new HttpClient(backend);
  }
  invalidate(): void {
    this.generation++;
    this.token = null;
    this.pending = null;
  }
  bootstrap(): Promise<string> {
    if (this.token) return Promise.resolve(this.token);
    if (this.pending) return this.pending;
    const generation = this.generation;
    const task = firstValueFrom(
      this.raw
        .get<CsrfResponse>(this.base + '/auth/csrf', {
          withCredentials: true,
          headers: { Accept: 'application/json' },
        })
        .pipe(timeout(15000)),
    ).then((value) => {
      if (generation !== this.generation) return this.bootstrap();
      if (value.headerName !== 'X-CSRF-TOKEN' || typeof value.token !== 'string' || !value.token)
        throw new Error('CSRF bootstrap unavailable');
      this.token = value.token;
      this.state.csrfWarning.set(false);
      return value.token;
    });
    this.pending = task;
    void task
      .finally(() => {
        if (this.pending === task) this.pending = null;
      })
      .catch(() => undefined);
    return task;
  }
  // Serialize writes through auth transitions, including post-login/logout CSRF bootstrap.
  // A subscribed write already sent completes once, even if its view is destroyed.
  mutation(
    req: HttpRequest<unknown>,
    next: HttpHandler,
    path: string,
  ): Observable<HttpEvent<unknown>> {
    return new Observable((subscriber) => {
      const revision = this.state.revision();
      const run = async () => {
        if (subscriber.closed) return;
        try {
          if (revision !== this.state.revision()) throw this.changed();
          const token = await this.bootstrap();
          if (subscriber.closed) return;
          if (revision !== this.state.revision()) throw this.changed();
          const event = await lastValueFrom(
            next.handle(req.clone({ setHeaders: { 'X-CSRF-TOKEN': token } })).pipe(timeout(30000)),
          );
          const transition = ['/auth/login', '/auth/register', '/auth/logout'].includes(path);
          if (transition && event instanceof HttpResponse) {
            // Always advance identity epoch, even when logging in as the same user.
            this.state.revision.update((v) => v + 1);
            if (path === '/auth/logout') this.state.anonymous();
            else this.state.accept(event.body as AuthResponse);
            this.invalidate();
            try {
              await this.bootstrap();
            } catch {
              this.state.csrfWarning.set(true);
            }
          }
          subscriber.next(event);
          subscriber.complete();
        } catch (error) {
          if (
            error instanceof HttpErrorResponse &&
            error.status === 403 &&
            error.error?.code === 'CSRF_INVALID'
          ) {
            this.invalidate();
            try {
              await this.bootstrap();
            } catch {
              this.state.csrfWarning.set(true);
            }
          }
          subscriber.error(error);
        }
      };
      const task = this.tail.then(run);
      this.tail = task.catch(() => undefined);
      // No automatic replay; canceled queued requests are skipped before sending.
    });
  }
  private changed(): HttpErrorResponse {
    return new HttpErrorResponse({
      status: 409,
      error: { code: 'SESSION_CHANGED' },
      statusText: 'Session changed',
    });
  }
}
