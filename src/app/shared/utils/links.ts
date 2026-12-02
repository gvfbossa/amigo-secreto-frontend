import { UUID_PATTERN } from '../../core/config/product';
export function participationLink(origin: string, id: string): string {
  return `${origin}/grupos/${encodeURIComponent(id)}`;
}
export function mapsLink(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
export function invitationId(value: string, origin: string): string | null {
  const raw = value.trim();
  if (UUID_PATTERN.test(raw)) return raw.toLowerCase();
  try {
    const url = new URL(raw, origin);
    const match = url.pathname.match(/^\/grupos\/([^/]+)\/?$/);
    return url.origin === origin &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      match &&
      UUID_PATTERN.test(match[1])
      ? match[1].toLowerCase()
      : null;
  } catch {
    return null;
  }
}
