export type CollectionName =
  | 'categories'
  | 'cards'
  | 'expenses'
  | 'incomes'
  | 'settings'
  | 'recurring'
  | 'rules'
  | 'businesses';

export const COLLECTIONS: CollectionName[] = [
  'categories',
  'cards',
  'expenses',
  'incomes',
  'settings',
  'recurring',
  'rules',
  'businesses',
];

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

/**
 * Id que sai sempre igual para o mesmo texto (dois hashes FNV-1a de 32 bits).
 * Serve para que dois aparelhos gravem o mesmo documento em vez de duplicar.
 */
export function hashId(text: string, prefix = ''): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    a = Math.imul(a ^ ch, 0x01000193) >>> 0;
    b = Math.imul(b ^ ch, 0x5bd1e995) >>> 0;
    b ^= b >>> 13;
  }
  return prefix + a.toString(36).padStart(7, '0') + b.toString(36).padStart(7, '0');
}

export function newId(): string {
  const rnd = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return rnd.replace(/-/g, '').slice(0, 20);
}
