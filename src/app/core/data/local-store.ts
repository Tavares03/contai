import type { CollectionName, Store, StoreEntry } from './store';

type Row = { id: string };
type Listener = (items: Row[], fromServer: boolean) => void;

/** Guarda os dados no localStorage do aparelho (modo local). */
export class LocalStore implements Store {
  readonly kind = 'local' as const;
  private listeners = new Map<CollectionName, Set<Listener>>();

  constructor(
    private storage: Storage = localStorage,
    private prefix = 'manteiga.v1.',
  ) {
    if (typeof window !== 'undefined' && storage === globalThis.localStorage) {
      // Outra aba gravou: atualiza esta.
      window.addEventListener('storage', (ev) => {
        if (ev.key?.startsWith(this.prefix)) this.notify(ev.key.slice(this.prefix.length) as CollectionName);
      });
    }
  }

  private read(c: CollectionName): Record<string, Row> {
    try {
      const raw = this.storage.getItem(this.prefix + c);
      return raw ? (JSON.parse(raw) as Record<string, Row>) : {};
    } catch {
      return {};
    }
  }

  private write(c: CollectionName, rows: Record<string, Row>) {
    this.storage.setItem(this.prefix + c, JSON.stringify(rows));
  }

  private notify(c: CollectionName) {
    const set = this.listeners.get(c);
    if (!set?.size) return;
    const items = Object.values(this.read(c));
    for (const cb of set) cb(items, true);
  }

  watch<T extends Row>(c: CollectionName, cb: (items: T[], fromServer: boolean) => void): () => void {
    const set = this.listeners.get(c) ?? new Set<Listener>();
    set.add(cb as Listener);
    this.listeners.set(c, set);
    cb(Object.values(this.read(c)) as T[], true);
    return () => set.delete(cb as Listener);
  }

  async put<T extends Row>(c: CollectionName, item: T): Promise<void> {
    // Lê antes de gravar para não apagar o que outra aba salvou.
    const rows = this.read(c);
    rows[item.id] = JSON.parse(JSON.stringify(item));
    this.write(c, rows);
    this.notify(c);
  }

  async remove(c: CollectionName, id: string): Promise<void> {
    const rows = this.read(c);
    delete rows[id];
    this.write(c, rows);
    this.notify(c);
  }

  async putMany(entries: StoreEntry[]): Promise<void> {
    const touched = new Map<CollectionName, Record<string, Row>>();
    for (const { c, item } of entries) {
      const rows = touched.get(c) ?? this.read(c);
      rows[item.id] = JSON.parse(JSON.stringify(item));
      touched.set(c, rows);
    }
    for (const [c, rows] of touched) this.write(c, rows);
    for (const c of touched.keys()) this.notify(c);
  }
}
