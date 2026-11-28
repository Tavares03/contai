import { LocalStore } from './local-store';

class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  clear() {
    this.m.clear();
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe('LocalStore', () => {
  it('put avisa quem observa, como dado do servidor', async () => {
    const s = new LocalStore(new MemoryStorage());
    const seen: { items: { id: string }[]; fromServer: boolean }[] = [];
    s.watch('expenses', (items, fromServer) => seen.push({ items, fromServer }));
    await s.put('expenses', { id: 'a', amount: 1 });
    expect(seen.at(-1)!.items).toEqual([{ id: 'a', amount: 1 }]);
    expect(seen.at(-1)!.fromServer).toBe(true);
  });

  it('remove tira o item', async () => {
    const s = new LocalStore(new MemoryStorage());
    let last: { id: string }[] = [];
    s.watch('cards', (items) => (last = items));
    await s.put('cards', { id: 'a' });
    await s.remove('cards', 'a');
    expect(last).toEqual([]);
  });

  it('dados continuam lá numa nova instância', async () => {
    const storage = new MemoryStorage();
    await new LocalStore(storage).putMany([
      { c: 'incomes', item: { id: 'x' } },
      { c: 'incomes', item: { id: 'y' } },
    ]);
    let got: { id: string }[] = [];
    new LocalStore(storage).watch('incomes', (items) => (got = items));
    expect(got.map((i) => i.id).sort()).toEqual(['x', 'y']);
  });

  it('não perde o que outra aba gravou (lê antes de gravar)', async () => {
    const storage = new MemoryStorage();
    const a = new LocalStore(storage);
    const b = new LocalStore(storage);
    a.watch('expenses', () => {});
    await b.put('expenses', { id: 'de-b' });
    await a.put('expenses', { id: 'de-a' });
    let got: { id: string }[] = [];
    new LocalStore(storage).watch('expenses', (items) => (got = items));
    expect(got.map((i) => i.id).sort()).toEqual(['de-a', 'de-b']);
  });
});
