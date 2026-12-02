import { environment } from "../../../environments/environment";

export const PRODUCT = {
  name: 'Operação Noel',
  edition: 'Edição de Natal',
  tagline: 'A magia está nos pequenos segredos.',
  footer: 'Feito para reunir. Criado para surpreender.',
} as const;
export const API_BASE = environment.apiUrl;
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
