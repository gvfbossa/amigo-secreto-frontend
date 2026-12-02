import { Injectable, signal } from '@angular/core';
import { Session } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CredentialsService {
  private readonly sessions = new Map<string, Session>();
  readonly participantToken = signal<string | null>(null);
  readonly expiredGroup = signal<string | null>(null);
  saveAdmin(groupId: string, session: Session): void {
    this.sessions.set(groupId.toLowerCase(), session);
    this.expiredGroup.set(null);
  }
  adminToken(groupId: string): string | null {
    const session = this.sessions.get(groupId.toLowerCase());
    if (!session) return null;
    if (Date.parse(session.expiresAt) <= Date.now()) {
      this.clearAdmin(groupId, true);
      return null;
    }
    return session.accessToken;
  }
  adminExpiry(groupId: string): number | null {
    const session = this.sessions.get(groupId.toLowerCase());
    return session ? Date.parse(session.expiresAt) : null;
  }
  clearAdmin(groupId: string, expired = false): void {
    this.sessions.delete(groupId.toLowerCase());
    if (expired) this.expiredGroup.set(groupId);
  }
  clearParticipant(): void {
    this.participantToken.set(null);
  }
}
