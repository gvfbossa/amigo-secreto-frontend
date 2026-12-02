import { Inject, Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { API_URL, trustedApiPath } from '../config/api-target';
import { ApiSecurityService } from '../services/api-security.service';
import { SessionStateService } from '../services/session-state.service';
@Injectable()
export class ApiInterceptor implements HttpInterceptor {
  constructor(
    @Inject(API_URL) private base: string,
    private security: ApiSecurityService,
    private state: SessionStateService,
  ) {}
  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const revision = this.state.revision();
    const path = trustedApiPath(req.url, this.base, window.location.origin);
    // Strip app security data even if an external caller accidentally requested it.
    const headers = req.headers.delete('Authorization').delete('X-CSRF-TOKEN');
    if (!path) return next.handle(req.clone({ headers, withCredentials: false }));
    const prepared = req.clone({
      headers: headers.set('Accept', 'application/json'),
      withCredentials: true,
    });
    const request = ['GET', 'HEAD', 'OPTIONS'].includes(req.method)
      ? next.handle(prepared)
      : this.security.mutation(prepared, next, path);
    return request.pipe(
      map((event) => {
        if (
          req.method === 'GET' &&
          event instanceof HttpResponse &&
          revision !== this.state.revision() &&
          !/^\/groups\/[^/]+$/.test(path) &&
          path !== '/auth/csrf'
        )
          throw new HttpErrorResponse({ status: 409, error: { code: 'SESSION_CHANGED' } });
        return event;
      }),
      catchError((error: unknown) => {
        if (
          error instanceof HttpErrorResponse &&
          error.status === 401 &&
          error.error?.code !== 'INVALID_CREDENTIALS' &&
          revision === this.state.revision()
        ) {
          this.state.anonymous();
          this.security.invalidate();
        }
        return throwError(() => error);
      }),
    );
  }
}
