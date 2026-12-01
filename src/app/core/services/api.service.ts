import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE } from '../config/product';
import {
  CreateGroupInput,
  CreatedGroup,
  Group,
  GroupInput,
  IndividualResult,
  Participant,
  ParticipantAccess,
  ParticipantInput,
  Restriction,
  RestrictionInput,
  Session,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}
  private group(id: string): string {
    return `${API_BASE}/groups/${encodeURIComponent(id)}`;
  }
  create(input: CreateGroupInput) {
    return this.http.post<CreatedGroup>(`${API_BASE}/groups`, input);
  }
  publicGroup(id: string) {
    return this.http.get<Group>(this.group(id));
  }
  join(id: string, input: ParticipantInput) {
    return this.http.post<ParticipantAccess>(`${this.group(id)}/participants`, input);
  }
  login(id: string, password: string) {
    return this.http.post<Session>(`${this.group(id)}/admin/sessions`, { password });
  }
  adminGroup(id: string) {
    return this.http.get<Group>(`${this.group(id)}/admin`);
  }
  update(id: string, input: GroupInput) {
    return this.http.put<Group>(`${this.group(id)}/admin`, input);
  }
  logout(id: string) {
    return this.http.delete<void>(`${this.group(id)}/admin/sessions/current`);
  }
  participants(id: string) {
    return this.http.get<Participant[]>(`${this.group(id)}/admin/participants`);
  }
  addParticipant(id: string, input: ParticipantInput) {
    return this.http.post<ParticipantAccess>(`${this.group(id)}/admin/participants`, input);
  }
  removeParticipant(id: string, participantId: number) {
    return this.http.delete<void>(`${this.group(id)}/admin/participants/${participantId}`);
  }
  rotate(id: string, participantId: number) {
    return this.http.post<{ token: string }>(
      `${this.group(id)}/admin/participants/${participantId}/token`,
      null,
    );
  }
  restrictions(id: string) {
    return this.http.get<Restriction[]>(`${this.group(id)}/admin/restrictions`);
  }
  addRestriction(id: string, input: RestrictionInput) {
    return this.http.post<Restriction>(`${this.group(id)}/admin/restrictions`, input);
  }
  removeRestriction(id: string, restrictionId: number) {
    return this.http.delete<void>(`${this.group(id)}/admin/restrictions/${restrictionId}`);
  }
  draw(id: string) {
    return this.http.post<Group>(`${this.group(id)}/admin/draw`, null);
  }
  result() {
    return this.http.get<IndividualResult>(`${API_BASE}/me/result`);
  }
}
