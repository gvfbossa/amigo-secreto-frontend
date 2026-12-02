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
  ParticipantInput,
  Restriction,
  RestrictionInput,
  MyGroups,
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
    return this.http.post<Participant>(`${this.group(id)}/participants`, input);
  }
  myParticipation(id: string) {
    return this.http.get<Participant>(`${this.group(id)}/participants/me`);
  }
  updateMyParticipation(id: string, input: ParticipantInput) {
    return this.http.put<Participant>(`${this.group(id)}/participants/me`, input);
  }
  adminGroup(id: string) {
    return this.http.get<Group>(`${this.group(id)}/admin`);
  }
  update(id: string, input: GroupInput) {
    return this.http.put<Group>(`${this.group(id)}/admin`, input);
  }
  participants(id: string) {
    return this.http.get<Participant[]>(`${this.group(id)}/admin/participants`);
  }
  removeParticipant(id: string, participantId: number) {
    return this.http.delete<void>(`${this.group(id)}/admin/participants/${participantId}`);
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
  mine() {
    return this.http.get<MyGroups>(`${API_BASE}/me/groups`);
  }
  result(id: string) {
    return this.http.get<IndividualResult>(`${this.group(id)}/result`);
  }
}
