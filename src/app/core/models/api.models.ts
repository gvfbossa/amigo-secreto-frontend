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
  description: string | null;
  eventDate: string;
  location: string | null;
  minGiftAmount: number | null;
  maxGiftAmount: number | null;
  address: string | null;
}
export interface CreateGroupInput extends GroupInput {
  participate?: boolean;
  giftSuggestions?: string | null;
}
export interface CreatedGroup {
  group: Group;
  participationPath: string;
  organizerParticipant: Participant | null;
}
export interface ParticipantInput {
  giftSuggestions: string | null;
}
export interface Participant extends ParticipantInput {
  id: number;
  name: string;
  createdAt: string;
}
export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}
export interface AuthResponse {
  user: User;
  expiresAt: string;
}
export interface ProfileInput {
  name: string;
  email: string;
}
export interface LoginInput {
  email: string;
  password: string;
}
export interface RegisterInput extends LoginInput {
  name: string;
  passwordConfirmation: string;
}
export interface CsrfResponse {
  headerName: string;
  token: string;
}
export interface MyGroups {
  administered: Group[];
  participating: Group[];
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
