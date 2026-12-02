import { computed, Injectable, signal } from '@angular/core';
import { AuthResponse } from '../models/api.models';
export type AuthStatus = 'unchecked' | 'authenticated' | 'anonymous' | 'unavailable';
@Injectable({ providedIn: 'root' })
export class SessionStateService {
  readonly status = signal<AuthStatus>('unchecked');
  readonly identity = signal<AuthResponse | null>(null);
  readonly revision = signal(0);
  readonly csrfWarning = signal(false);
  readonly user = computed(() => this.identity()?.user ?? null);
  accept(value: AuthResponse): void {
    if (this.identity()?.user.id !== value.user.id || this.status() !== 'authenticated')
      this.revision.update((v) => v + 1);
    this.identity.set(value);
    this.status.set('authenticated');
  }
  anonymous(): void {
    this.revision.update((v) => v + 1);
    this.identity.set(null);
    this.status.set('anonymous');
  }
  unavailable(): void {
    this.status.set('unavailable');
  }
}
