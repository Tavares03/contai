export type CollectionName = 'categories' | 'cards' | 'expenses' | 'incomes' | 'settings';

export const COLLECTIONS: CollectionName[] = ['categories', 'cards', 'expenses', 'incomes', 'settings'];

export interface StoreEntry {
  c: CollectionName;
  item: { id: string };
}

/**
 * Onde os dados ficam. Duas implementações: LocalStore (aparelho) e
 * FirestoreStore (nuvem). Escritas devolvem Promise, mas a interface
 * nunca deve esperar por elas — no Firestore offline elas só resolvem
 * quando a internet volta. A tela é atualizada pelo `watch`.
 */
export interface Store {
  readonly kind: 'local' | 'cloud';
  watch<T extends { id: string }>(
    c: CollectionName,
    cb: (items: T[], fromServer: boolean) => void,
    onError?: (err: unknown) => void,
  ): () => void;
  put<T extends { id: string }>(c: CollectionName, item: T): Promise<void>;
  remove(c: CollectionName, id: string): Promise<void>;
  putMany(entries: StoreEntry[]): Promise<void>;
}

export function newId(): string {
  const rnd = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return rnd.replace(/-/g, '').slice(0, 20);
}
