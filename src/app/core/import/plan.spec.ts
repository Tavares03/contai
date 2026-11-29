import { DEFAULT_BUSINESS_CATEGORIES, DEFAULT_CATEGORIES } from '../data/defaults';
import type { CategoryRule, Expense } from '../models';
import { exp } from '../finance/fixtures';
import { findRule, guessCategory, ignoredReason, normalizeKey, parseInstallment, prettyName } from './categorize';
import type { RawTx } from './parse';
import { buildPlan, guessExpensesPositive, planToEntries, type PlanContext } from './plan';

const rule = (key: string, categoryId: string, name: string | null = null): CategoryRule => ({
  id: `r-${key}`,
  key,
  categoryId,
  name,
  createdAt: 1,
});

describe('nomes do extrato', () => {
  it('normalizeKey tira códigos, números e a parcela', () => {
    expect(normalizeKey('PG *GUILHERME 8273645')).toBe('PG *GUILHERME');
    expect(normalizeKey('PG *Guilherme 9182736')).toBe('PG *GUILHERME');
    expect(normalizeKey('Loja Centro - Parcela 2/3')).toBe('LOJA CENTRO');
    expect(normalizeKey('Transferência enviada pelo Pix - PADARIA PÃO QUENTE - •••.123.456-•• - BANCO X (0260)')).toBe(
      'TRANSFERENCIA ENVIADA PELO PIX PADARIA PAO QUENTE BANCO X',
    );
  });

  it('parseInstallment', () => {
    expect(parseInstallment('Loja - Parcela 2/3')).toEqual({ index: 2, count: 3 });
    expect(parseInstallment('MAGAZINE PARC 03/10')).toEqual({ index: 3, count: 10 });
    expect(parseInstallment('MAGAZINE 03/10')).toEqual({ index: 3, count: 10 });
    expect(parseInstallment('PIX 12/11')).toBeNull(); // 12 > 11: parece data, não parcela
    expect(parseInstallment('UBER')).toBeNull();
  });

  it('prettyName deixa legível o que vem em maiúsculas', () => {
    expect(prettyName('PG *GUILHERME 8273645')).toBe('Pg *Guilherme 8273645');
    expect(prettyName('Loja Centro - Parcela 2/3')).toBe('Loja Centro');
  });

  it('findRule usa o nome salvo mais específico', () => {
    const rules = [rule('PG', 'cat-outros'), rule('PG *GUILHERME', 'cat-transporte', 'Estacionamento')];
    expect(findRule('PG *GUILHERME', rules)?.categoryId).toBe('cat-transporte');
    expect(findRule('PG *GUILHERME ESTACIONA', rules)?.name).toBe('Estacionamento');
    // Nomes curtos (menos de 4 letras) só valem quando são iguais: "PG" não pega toda maquininha.
    expect(findRule('PG *OUTRA LOJA', rules)).toBeNull();
    expect(findRule('PG', rules)?.categoryId).toBe('cat-outros');
    expect(findRule('IFOOD', rules)).toBeNull();
  });

  it('palavras conhecidas por espaço', () => {
    expect(guessCategory('IFOOD *RESTAURANTE', DEFAULT_CATEGORIES, 'pessoal')).toBe('cat-comida');
    expect(guessCategory('UBER *TRIP', DEFAULT_CATEGORIES, 'pessoal')).toBe('cat-transporte');
    expect(guessCategory('DROGASIL 123', DEFAULT_CATEGORIES, 'pessoal')).toBe('cat-saude');
    expect(guessCategory('MERCADOLIVRE*LOJA', DEFAULT_CATEGORIES, 'pessoal')).toBeNull();
    expect(guessCategory('ANTHROPIC CLAUDE.AI', DEFAULT_BUSINESS_CATEGORIES, 'negocio')).toBe('cat-n-ferramentas');
    expect(guessCategory('ATACADAO SA', DEFAULT_BUSINESS_CATEGORIES, 'negocio')).toBe('cat-n-insumos');
    expect(guessCategory('CASA DAS CARNES', DEFAULT_BUSINESS_CATEGORIES, 'negocio')).toBe('cat-n-insumos');
  });

  it('palavra conhecida só vale se a categoria estiver ativa', () => {
    const cats = DEFAULT_CATEGORIES.map((c) => (c.id === 'cat-comida' ? { ...c, archived: true } : c));
    expect(guessCategory('IFOOD', cats, 'pessoal')).toBeNull();
  });

  it('ignora pagamento de fatura, investimento, saque e créditos do cartão', () => {
    expect(ignoredReason('Pagamento de fatura', 'saida', 'conta')).toMatch(/fatura/);
    expect(ignoredReason('Aplicação RDB', 'saida', 'conta')).toMatch(/Investimento/);
    expect(ignoredReason('SAQUE 24H', 'saida', 'conta')).toMatch(/Saque/);
    expect(ignoredReason('Pagamento recebido', 'entrada', 'cartao')).toMatch(/cartão/);
    expect(ignoredReason('SALDO DO DIA', 'entrada', 'conta')).toMatch(/saldo/);
    expect(ignoredReason('IFOOD', 'saida', 'cartao')).toBeNull();
  });
});

function ctx(p: Partial<PlanContext> = {}): PlanContext {
  return {
    source: { kind: 'cartao', cardId: 'c1' },
    space: 'pessoal',
    expenses: [],
    incomes: [],
    rules: [],
    categories: DEFAULT_CATEGORIES,
    expensesPositive: false,
    ...p,
  };
}

const tx = (date: string, amount: number, text: string, bankId?: string): RawTx => ({ date, amount, text, ...(bankId ? { bankId } : {}) });

describe('buildPlan', () => {
  it('sinal: a maioria das linhas é saída', () => {
    expect(guessExpensesPositive([tx('2026-11-01', 100, 'a'), tx('2026-11-02', 200, 'b'), tx('2026-11-03', -50, 'c')])).toBe(true);
    expect(guessExpensesPositive([tx('2026-11-01', -100, 'a'), tx('2026-11-02', 300, 'b'), tx('2026-11-03', -50, 'c')])).toBe(false);
  });

  it('categoriza por nome salvo, por palavra e deixa o resto pendente', () => {
    const rows = buildPlan(
      [tx('2026-11-05', -4590, 'IFOOD *X'), tx('2026-11-06', -1200, 'PG *GUILHERME 8273645'), tx('2026-11-07', -999, 'LOJA ESTRANHA 77')],
      ctx({ rules: [rule('PG *GUILHERME', 'cat-transporte', 'Estacionamento')] }),
    );
    expect(rows.map((r) => [r.categoryId, r.categorySource, r.name])).toEqual([
      ['cat-comida', 'palavra', 'Ifood *X'],
      ['cat-transporte', 'nome salvo', 'Estacionamento'],
      ['pendente', 'pendente', 'Loja Estranha 77'],
    ]);
    expect(rows.every((r) => r.status === 'novo' && r.include && r.method === 'credito')).toBe(true);
  });

  it('reimportar o mesmo arquivo não duplica', () => {
    const raw = [tx('2026-11-05', -4590, 'IFOOD *X', 'fit1'), tx('2026-11-05', -500, 'CAFE'), tx('2026-11-05', -500, 'CAFE')];
    const first = buildPlan(raw, ctx());
    expect(new Set(first.map((r) => r.importId)).size).toBe(3);
    const saved = planToEntries(first, { kind: 'cartao', cardId: 'c1' }).expenses;
    const again = buildPlan(raw, ctx({ expenses: saved }));
    expect(again.map((r) => r.status)).toEqual(['importado', 'importado', 'importado']);
    expect(again.every((r) => !r.include)).toBe(true);
  });

  it('gasto lançado à mão com mesmo valor e data próxima fica de fora e ganha o id do extrato', () => {
    const manual: Expense = exp({ id: 'manual1', amount: 4590, date: '2026-11-04', method: 'credito', cardId: 'c1' });
    const rows = buildPlan([tx('2026-11-05', -4590, 'IFOOD *X')], ctx({ expenses: [manual] }));
    expect(rows[0]).toMatchObject({ status: 'repetido', include: false });
    expect(rows[0].duplicateOf?.id).toBe('manual1');
    const out = planToEntries(rows, { kind: 'cartao', cardId: 'c1' });
    expect(out.expenses).toHaveLength(0);
    expect(out.linked[0]).toMatchObject({ id: 'manual1', importId: rows[0].importId });
    // Na próxima importação, já é reconhecido.
    expect(buildPlan([tx('2026-11-05', -4590, 'IFOOD *X')], ctx({ expenses: out.linked }))[0].status).toBe('importado');
  });

  it('parcela: cria a compra inteira com a data da 1ª parcela', () => {
    const rows = buildPlan(
      [tx('2026-11-04', -10000, 'LOJA - Parcela 3/10'), tx('2026-11-10', -2000, 'UBER'), tx('2026-11-12', -1000, 'CAFE')],
      ctx(),
    );
    expect(rows[0]).toMatchObject({ amount: 100000, lineAmount: 10000, date: '2026-09-04', installment: { index: 3, count: 10 } });
    const e = planToEntries(rows, { kind: 'cartao', cardId: 'c1' }).expenses[0];
    expect(e).toMatchObject({ amount: 100000, installments: 10, date: '2026-09-04', method: 'credito', cardId: 'c1' });
  });

  it('parcela com a data original da compra não é recuada', () => {
    const rows = buildPlan(
      [tx('2026-09-04', -10000, 'LOJA PARC 03/10'), tx('2026-11-10', -2000, 'UBER'), tx('2026-11-12', -1000, 'CAFE')],
      ctx(),
    );
    expect(rows[0].date).toBe('2026-09-04');
  });

  it('a parcela seguinte da mesma compra, na fatura do mês que vem, é reconhecida', () => {
    const nov = buildPlan([tx('2026-11-04', -10000, 'LOJA - Parcela 3/10'), tx('2026-11-10', -2000, 'UBER')], ctx());
    const saved = planToEntries(nov, { kind: 'cartao', cardId: 'c1' }).expenses;
    const dez = buildPlan([tx('2026-12-04', -10000, 'LOJA - Parcela 4/10'), tx('2026-12-10', -2000, 'UBER')], ctx({ expenses: saved }));
    expect(dez[0].status).toBe('importado');
    expect(dez[0].reason).toMatch(/Parcela 4\/10/);
  });

  it('compra parcelada lançada à mão não é duplicada pela parcela do extrato', () => {
    const manual = exp({ id: 'm', amount: 100000, installments: 10, date: '2026-09-02', method: 'credito', cardId: 'c1' });
    const rows = buildPlan([tx('2026-11-04', -10000, 'LOJA - Parcela 3/10'), tx('2026-11-10', -2000, 'UBER')], ctx({ expenses: [manual] }));
    expect(rows[0].status).toBe('repetido');
  });

  it('conta: Pix vira pix, o resto débito; fatura e investimento são ignorados', () => {
    const rows = buildPlan(
      [
        tx('2026-11-05', -3500, 'PIX ENVIADO PADARIA'),
        tx('2026-11-06', -15000, 'COMPRA DEBITO POSTO SHELL'),
        tx('2026-11-07', -200000, 'PAGAMENTO DE FATURA'),
        tx('2026-11-08', -10000, 'APLICACAO RDB'),
        tx('2026-11-09', 300000, 'PIX RECEBIDO EMPRESA'),
      ],
      ctx({ source: { kind: 'conta', cardId: 'd1' } }),
    );
    expect(rows.map((r) => [r.method, r.status, r.kind])).toEqual([
      ['pix', 'novo', 'gasto'],
      ['debito', 'novo', 'gasto'],
      ['debito', 'ignorado', 'gasto'],
      ['debito', 'ignorado', 'gasto'],
      ['pix', 'novo', 'renda'],
    ]);
    // No Pessoal, entradas vêm desmarcadas.
    expect(rows[4].include).toBe(false);
    const out = planToEntries(rows, { kind: 'conta', cardId: 'd1' });
    expect(out.expenses.map((e) => [e.method, e.cardId])).toEqual([
      ['pix', null],
      ['debito', 'd1'],
    ]);
  });

  it('no Negócio, entradas da conta viram vendas marcadas', () => {
    const rows = buildPlan(
      [tx('2026-11-05', 120000, 'PIX RECEBIDO CLIENTE'), tx('2026-11-06', -5000, 'ATACADAO'), tx('2026-11-07', -2000, 'ANTHROPIC')],
      ctx({ source: { kind: 'conta', cardId: null }, space: 'negocio', categories: DEFAULT_BUSINESS_CATEGORIES }),
    );
    expect(rows[0]).toMatchObject({ kind: 'venda', include: true });
    const out = planToEntries(rows, { kind: 'conta', cardId: null });
    expect(out.incomes[0]).toMatchObject({ kind: 'venda', date: '2026-11-05', amount: 120000 });
    expect(out.expenses.map((e) => e.categoryId)).toEqual(['cat-n-insumos', 'cat-n-ferramentas']);
  });

  it('pendentes guardam o texto do extrato e a chave para lembrar depois', () => {
    const rows = buildPlan([tx('2026-11-06', -1200, 'PG *GUILHERME 8273645')], ctx());
    const e = planToEntries(rows, { kind: 'cartao', cardId: 'c1' }).expenses[0];
    expect(e).toMatchObject({ pending: true, categoryId: 'pendente', bankText: 'PG *GUILHERME 8273645', importKey: 'PG *GUILHERME' });
  });
});

describe('buildPlan com marcas', () => {
  const brands = [
    { id: 'carne', name: 'Carne', color: '#eb6834' },
    { id: 'frango', name: 'Frango', color: '#eda100' },
  ];
  const bizCtx = (p: Partial<PlanContext> = {}) =>
    ctx({
      space: 'negocio',
      categories: DEFAULT_BUSINESS_CATEGORIES,
      source: { kind: 'conta', cardId: null, brandId: 'carne' },
      brands,
      ...p,
    });

  it('tudo entra na marca do arquivo, inclusive as vendas', () => {
    const rows = buildPlan([tx('2026-11-05', 120000, 'PIX RECEBIDO'), tx('2026-11-06', -5000, 'ATACADAO')], bizCtx());
    expect(rows.map((r) => r.brandId)).toEqual(['carne', 'carne']);
    const out = planToEntries(rows, { kind: 'conta', cardId: null, brandId: 'carne' });
    expect(out.incomes[0].brandId).toBe('carne');
    expect(out.expenses[0].brandId).toBe('carne');
  });

  it('o nome salvo pode lembrar a marca', () => {
    const rules = [{ ...rule('IFOOD *FRANGO', 'cat-n-insumos'), brandId: 'frango' }];
    const rows = buildPlan([tx('2026-11-05', -3000, 'IFOOD *FRANGO 123')], bizCtx({ rules }));
    expect(rows[0].brandId).toBe('frango');
  });

  it('marca lembrada que não existe mais é ignorada', () => {
    const rules = [{ ...rule('IFOOD *FRANGO', 'cat-n-insumos'), brandId: 'sumiu' }];
    const rows = buildPlan([tx('2026-11-05', -3000, 'IFOOD *FRANGO 123')], bizCtx({ rules }));
    expect(rows[0].brandId).toBe('carne');
  });

  it('no Pessoal não há marca', () => {
    const rows = buildPlan([tx('2026-11-05', -3000, 'IFOOD')], ctx({ source: { kind: 'cartao', cardId: 'c1', brandId: 'carne' } }));
    expect(rows[0].brandId).toBeNull();
  });

  it('categorias de um negócio novo também são achadas pelas palavras', () => {
    const cats = [
      { id: 'cat-abc-bebidas', name: 'Bebidas', icon: '🥤', color: '#2a78d6', order: 0, space: 'abc' },
      { id: 'cat-abc-insumos', name: 'Insumos', icon: '🥩', color: '#eb6834', order: 1, space: 'abc' },
    ];
    expect(guessCategory('AMBEV DISTRIBUIDORA', cats, 'abc')).toBe('cat-abc-bebidas');
    expect(guessCategory('ATACADAO SA', cats, 'abc')).toBe('cat-abc-insumos');
  });
});
