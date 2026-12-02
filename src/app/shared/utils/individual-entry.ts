import { Subject } from 'rxjs';
import { TOKEN_PATTERN } from '../../core/config/product';
export interface IndividualEntry {
  token: string | null;
  invalid: boolean;
}
let pending: IndividualEntry | null = null;
const incoming = new Subject<void>();
export const incomingIndividualEntry = incoming.asObservable();
let watching = false;
export function watchIndividualFragments(): void {
  if (watching) return;
  watching = true;
  const capture = () => {
    if (/^\/meu-segredo\/?$/.test(window.location.pathname) && window.location.hash) {
      captureInitialIndividualFragment();
      incoming.next();
    }
  };
  // Instalar antes do Router: Location lê a URL já limpa, até com percent-encoding inválido.
  window.addEventListener('popstate', capture, true);
  window.addEventListener('hashchange', capture, true);
}
export function parseIndividualFragment(fragment: string): IndividualEntry {
  try {
    const value = decodeURIComponent(fragment.replace(/^#/, '').replace(/^key=/, ''));
    return TOKEN_PATTERN.test(value)
      ? { token: value, invalid: false }
      : { token: null, invalid: true };
  } catch {
    return { token: null, invalid: true };
  }
}
export function removeIndividualFragment(): void {
  const clean = window.location.pathname + window.location.search;
  try {
    window.history.replaceState(window.history.state, '', clean);
  } catch {
    window.location.replace(clean);
  } // Falha segura: URL limpa, sem transferir o segredo para persistência.
}
export function captureInitialIndividualFragment(): void {
  if (/^\/meu-segredo\/?$/.test(window.location.pathname) && window.location.hash) {
    pending = parseIndividualFragment(window.location.hash);
    removeIndividualFragment();
  }
}
export function takeInitialIndividualEntry(): IndividualEntry | null {
  const value = pending;
  pending = null;
  return value;
}
