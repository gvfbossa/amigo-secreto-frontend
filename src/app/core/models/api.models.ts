export type GroupStatus = 'OPEN' | 'DRAWN';
export interface Group {
  id: string;
  name: string;
  organizerName: string;
  description: string | null;
  eventDate: string;
  location: string | null;
  minGiftAmount: number | null;
  maxGiftAmount: number | null;
  address: string | null;
  status: GroupStatus;
  createdAt: string;
  drawnAt: string | null;
  participantCount: number;
}
export interface GroupInput {
  name: string;
  organizerName: string;
  description: string | null;
  eventDate: string;
  location: string | null;
  minGiftAmount: number | null;
  maxGiftAmount: number | null;
  address: string | null;
}
export interface CreateGroupInput extends GroupInput {
  adminPassword: string;
  organizerParticipant?: ParticipantInput | null;
}
export interface CreatedGroup {
  group: Group;
  participationPath: string;
  adminLoginPath: string;
  organizerParticipant: ParticipantAccess | null;
}
export interface ParticipantInput {
  name: string;
  giftSuggestions: string | null;
}
export interface Participant extends ParticipantInput {
  id: number;
  createdAt: string;
}
export interface ParticipantAccess {
  participant: Participant;
  token: string;
}
export interface Session {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
}
export interface RestrictionInput {
  sourceId: number;
  targetId: number;
}
export interface Restriction extends RestrictionInput {
  id: number;
}
export interface Recipient {
  name: string;
  giftSuggestions: string | null;
}
export interface IndividualResult {
  status: GroupStatus;
  event: Group;
  recipient: Recipient | null;
}
export interface FieldError {
  field: string;
  message: string;
}
export interface ApiError {
  timestamp: string;
  status: number;
  code: string;
  message: string;
  errors: FieldError[];
}
