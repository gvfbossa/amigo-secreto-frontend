import { InjectionToken } from '@angular/core';
import { API_BASE, UUID_PATTERN } from './product';
export const API_URL = new InjectionToken<string>('Trusted API URL', {
  providedIn: 'root',
  factory: () => API_BASE,
});
export function trustedApiPath(value: string, configured: string, origin: string): string | null {
  try {
    // Absolute http(s) or a root-relative URL only; reject normalization tricks and credentials.
    if (
      (!value.startsWith('/') && !/^https?:\/\//.test(value)) ||
      value.startsWith('//') ||
      /[\\%#]/.test(value)
    )
      return null;
    const base = new URL(configured, origin),
      target = new URL(value, origin);
    if (
      !['http:', 'https:'].includes(base.protocol) ||
      target.origin !== base.origin ||
      target.username ||
      target.password ||
      target.search ||
      target.hash
    )
      return null;
    const root = base.pathname.replace(/\/$/, '');
    if (!target.pathname.startsWith(root + '/')) return null;
    const suffix = target.pathname.slice(root.length);
    const match = suffix.match(/^\/groups\/([^/]+)(.*)$/);
    if (
      suffix === '/groups' ||
      suffix === '/me/groups' ||
      /^\/auth\/(csrf|register|login|logout|me)$/.test(suffix)
    )
      return suffix;
    if (!match || !UUID_PATTERN.test(match[1])) return null;
    return /^(|\/participants(?:\/me)?|\/result|\/admin(?:\/(?:participants(?:\/[1-9]\d*)?|restrictions(?:\/[1-9]\d*)?|draw))?)$/.test(
      match[2],
    )
      ? suffix
      : null;
  } catch {
    return null;
  }
}
