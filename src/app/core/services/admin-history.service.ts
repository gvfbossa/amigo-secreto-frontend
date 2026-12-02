import { Injectable, signal } from '@angular/core';
import { UUID_PATTERN } from '../config/product';
export interface AdminGroupEntry {
  id: string;
  name: string;
}
export const ADMIN_HISTORY_KEY = 'operacao-noel.admin-groups.v1';
@Injectable({ providedIn: 'root' })
export class AdminHistoryService {
  readonly groups = signal<AdminGroupEntry[]>([]);
  readonly warning = signal('');
  constructor() {
    try {
      const raw = window.localStorage.getItem(ADMIN_HISTORY_KEY);
      if (!raw) return;
      const data: unknown = JSON.parse(raw);
      if (!Array.isArray(data)) throw new Error();
      const records = new Map<string, AdminGroupEntry>();
      for (const item of data) {
        const entry = this.entry(item);
        if (entry && !records.has(entry.id)) records.set(entry.id, entry);
      }
      this.groups.set([...records.values()]);
      if (JSON.stringify(data) !== JSON.stringify(this.groups())) this.persist();
    } catch {
      this.warning.set(
        'O histórico salvo não está disponível. Você ainda pode entrar com o link ou identificador do grupo.',
      );
    }
  }
  private entry(value: unknown): AdminGroupEntry | null {
    if (
      !value ||
      typeof value !== 'object' ||
      !('id' in value) ||
      !('name' in value) ||
      typeof value.id !== 'string' ||
      !UUID_PATTERN.test(value.id) ||
      typeof value.name !== 'string' ||
      !value.name.trim() ||
      value.name.length > 100
    )
      return null;
    return { id: value.id.toLowerCase(), name: value.name.trim() };
  }
  remember(value: AdminGroupEntry): void {
    const entry = this.entry(value);
    if (!entry) return;
    this.groups.set([entry, ...this.groups().filter((group) => group.id !== entry.id)]);
    this.persist();
  }
  forget(id: string): void {
    this.groups.update((groups) => groups.filter((group) => group.id !== id.toLowerCase()));
    this.persist();
  }
  private persist(): void {
    try {
      window.localStorage.setItem(
        ADMIN_HISTORY_KEY,
        JSON.stringify(this.groups().map(({ id, name }) => ({ id, name }))),
      );
      this.warning.set('');
    } catch {
      this.warning.set(
        'Não foi possível salvar o histórico neste navegador. Guarde seu link administrativo para voltar depois.',
      );
    }
  }
}
