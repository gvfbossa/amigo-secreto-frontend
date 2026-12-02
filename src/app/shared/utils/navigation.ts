import { UUID_PATTERN } from '../../core/config/product';
export function safeReturnTo(value: string | null | undefined): string {
  if (value === '/criar-grupo' || value === '/meus-grupos') return value;
  const match = value?.match(/^\/grupos\/([^/]+)(?:\/(admin|resultado))?$/);
  return match && UUID_PATTERN.test(match[1]) ? value! : '/meus-grupos';
}
