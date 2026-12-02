import { UUID_PATTERN } from '../../core/config/product';
export function participationLink(origin: string, id: string): string {
  return `${origin}/grupos/${encodeURIComponent(id)}`;
}
export function administrativeLink(origin: string, id: string): string {
  return `${participationLink(origin, id)}/admin`;
}
export function individualLink(origin: string, token?: string): string {
  return `${origin}/meu-segredo${token ? '#' + encodeURIComponent(token) : ''}`;
}
export function mapsLink(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
export function administrativeId(value: string, origin: string): string | null {
  const raw = value.trim();
  if (UUID_PATTERN.test(raw)) return raw.toLowerCase();
  try {
    const link = new URL(raw, origin);
    if (link.origin !== origin || link.username || link.password || link.search || link.hash)
      return null;
    const match = link.pathname.match(/^\/grupos\/([^/]+)(?:\/admin(?:\/entrar)?)?\/?$/);
    return match && UUID_PATTERN.test(match[1]) ? match[1].toLowerCase() : null;
  } catch {
    return null;
  }
}
