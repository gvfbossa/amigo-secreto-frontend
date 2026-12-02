import { Inject, Injectable, OnDestroy } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { API_URL } from '../config/api-target';
import { AuthResponse, LoginInput, RegisterInput, ProfileInput } from '../models/api.models';
import { SessionStateService } from './session-state.service';
@Injectable({ providedIn: 'root' })
export class AuthService implements OnDestroy {
  private readonly onFocus = () => {
    if (this.state.status() !== 'unchecked') void this.restore();
  };
  private restoring: Promise<void> | null = null;
  constructor(
    private http: HttpClient,
    @Inject(API_URL) private base: string,
    readonly state: SessionStateService,
  ) {
    window.addEventListener('focus', this.onFocus);
    try {
      window.localStorage.removeItem('operacao-noel.admin-groups.v1');
    } catch {
      /* Only our obsolete key; storage is not required. */
    }
  }
  ngOnDestroy(): void {
    window.removeEventListener('focus', this.onFocus);
  }
  ensure(): Promise<void> {
    return this.state.status() === 'unchecked'
      ? this.restore()
      : (this.restoring ?? Promise.resolve());
  }
  restore(): Promise<void> {
    if (this.restoring) return this.restoring;
    const revision = this.state.revision();
    const task = firstValueFrom(
      this.http.get<AuthResponse>(this.base + '/auth/me').pipe(timeout(15000)),
    )
      .then((value) => {
        if (revision === this.state.revision()) this.state.accept(value);
      })
      .catch((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) return; // Interceptor handles expiration.
        if (revision === this.state.revision()) this.state.unavailable();
      })
      .finally(() => {
        if (this.restoring === task) this.restoring = null;
      });
    this.restoring = task;
    return task;
  }
  login(input: LoginInput): Promise<AuthResponse> {
    return firstValueFrom(this.http.post<AuthResponse>(this.base + '/auth/login', input));
  }
  register(input: RegisterInput): Promise<AuthResponse> {
    return firstValueFrom(this.http.post<AuthResponse>(this.base + '/auth/register', input));
  }
  async updateProfile(input: ProfileInput): Promise<AuthResponse> {
    const revision = this.state.revision();
    const response = await firstValueFrom(
      this.http.put<AuthResponse>(this.base + '/auth/me', input),
    );
    if (revision !== this.state.revision() || response.user.id !== this.state.user()?.id)
      throw new HttpErrorResponse({ status: 409, error: { code: 'SESSION_CHANGED' } });
    // Older in-flight /me responses must not overwrite a freshly saved profile.
    this.state.revision.update((value) => value + 1);
    this.state.accept(response);
    return response;
  }
  async logout(): Promise<void> {
    await firstValueFrom(this.http.post<void>(this.base + '/auth/logout', null));
  }
}
