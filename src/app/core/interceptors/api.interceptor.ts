import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { API_BASE } from '../config/product';
import { CredentialsService } from '../services/credentials.service';

@Injectable()
export class ApiInterceptor implements HttpInterceptor {
  constructor(
    private credentials: CredentialsService,
    private router: Router,
  ) { }
  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Only trusted API routes may receive credentials.
    if (!req.url.startsWith(API_BASE + '/')) return next.handle(req);

    const apiPath = req.url.slice(API_BASE.length);

    const adminMatch = apiPath.match(
      /^\/groups\/([0-9a-f-]+)\/admin(?:\/(?:participants(?:\/\d+(?:\/token)?)?|restrictions(?:\/\d+)?|draw|sessions\/current))?$/i,
    );
    const groupId = adminMatch?.[1];
    const individual = req.url === `${API_BASE}/me/result`;
    const token = groupId
      ? this.credentials.adminToken(groupId)
      : individual
        ? this.credentials.participantToken()
        : null;
    let headers = req.headers.set('Accept', 'application/json').delete('Authorization');
    if (token) headers = headers.set('Authorization', `Bearer ${token}`);
    return next.handle(req.clone({ headers })).pipe(
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          if (groupId) {
            this.credentials.clearAdmin(groupId, true);
            void this.router.navigate(['/grupos', groupId, 'admin', 'entrar']);
          }
          if (individual) this.credentials.clearParticipant();
        }
        return throwError(() => error);
      }),
    );
  }
}
