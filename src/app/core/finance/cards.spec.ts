import { cardUsage } from './cards';
import { data, exp, nubank } from './fixtures';
import { allParcels } from './summary';

const d = data({
  expenses: [
    exp({ amount: 30000, method: 'credito', cardId: 'c1', installments: 3, date: '2026-11-10', categoryId: 'cat-lazer' }),
    exp({ amount: 5000, method: 'pix', date: '2026-11-11' }),
    exp({ amount: 7000, method: 'debito', cardId: 'c1', date: '2026-11-12' }),
  ],
});
const parcels = allParcels(d);

describe('cardUsage', () => {
  it('compra parcelada ocupa o limite das parcelas ainda não vencidas', () => {
    const u = cardUsage(nubank, parcels, '2026-11-20');
    expect(u.used).toBe(30000);
    expect(u.available).toBe(70000);
    expect(u.pct).toBe(30);
  });

  it('libera o limite quando a fatura vence', () => {
    expect(cardUsage(nubank, parcels, '2026-12-13').used).toBe(20000);
  });

  it('status das faturas', () => {
    const u = cardUsage(nubank, parcels, '2026-12-08');
    expect(u.invoices.map((i) => [i.month, i.status])).toEqual([
      ['2026-12', 'fechada'],
      ['2027-01', 'aberta'],
      ['2027-02', 'futura'],
    ]);
    expect(u.current?.month).toBe('2026-12');
    expect(u.openMonth).toBe('2027-01');
    expect(u.invoices[0].due).toBe('2026-12-12');
  });

  it('débito no cartão não usa limite', () => {
    const u = cardUsage(nubank, parcels, '2026-11-20');
    expect(u.invoices.flatMap((i) => i.parcels).every((p) => p.expense.method === 'credito')).toBe(true);
  });

  it('uso por categoria em % do limite', () => {
    const u = cardUsage(nubank, parcels, '2026-11-20');
    expect(u.byCategory).toEqual([{ categoryId: 'cat-lazer', amount: 30000, pctOfLimit: 30 }]);
  });

  it('cartão sem limite tem % nulo', () => {
    expect(cardUsage({ ...nubank, creditLimit: 0 }, parcels, '2026-11-20').pct).toBeNull();
  });
});
