import { decodeStatement, detectCsvMapping, looksLikeOfx, looksLikePdf, parseAmount, parseCsv, parseDate, parseOfx, rowsFromCsv } from './parse';

const TODAY = '2026-11-29';

describe('parseAmount', () => {
  it.each([
    ['1.234,56', 123456],
    ['-12,34', -1234],
    ['R$ 12,34', 1234],
    ['R$ -1.234,00', -123400],
    ['12.34', 1234],
    ['45.9', 4590],
    ['1234.56', 123456],
    ['1.234', 123400],
    ['(12,34)', -1234],
    ['12,34-', -1234],
    ['12,34 D', -1234],
    ['12,34 C', 1234],
    ['-R$ 5,00', -500],
    ['100', 10000],
  ])('%s → %i centavos', (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });

  it('não é valor', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('12/11')).toBeNull();
  });
});

describe('parseDate', () => {
  it.each([
    ['05/11/2026', '2026-11-05'],
    ['05/11/26', '2026-11-05'],
    ['2026-11-05', '2026-11-05'],
    ['2026-11-05T10:00:00Z', '2026-11-05'],
    ['20261105120000[-3:BRT]', '2026-11-05'],
    ['05-11-2026', '2026-11-05'],
    ['5.11.2026', '2026-11-05'],
    ['05 NOV', '2026-11-05'],
    ['05 nov 2025', '2025-11-05'],
  ])('%s → %s', (input, date) => {
    expect(parseDate(input, TODAY)).toBe(date);
  });

  it('sem ano usa o ano passado quando a data ainda não chegou', () => {
    expect(parseDate('15/12', TODAY)).toBe('2025-12-15');
    expect(parseDate('15/11', TODAY)).toBe('2026-11-15');
  });

  it('rejeita datas impossíveis', () => {
    expect(parseDate('31/02/2026', TODAY)).toBeNull();
    expect(parseDate('Data', TODAY)).toBeNull();
  });
});

describe('OFX', () => {
  const ofx = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX>
<CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261105000000[-3:BRT]
<TRNAMT>-45.90
<FITID>abc123
<MEMO>IFOOD *RESTAURANTE BOM
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261106
<TRNAMT>-12,00
<FITID>abc124
<NAME>PG *GUILHERME 8273645
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261110
<TRNAMT>500.00
<FITID>abc125
<MEMO>Pagamento recebido
</STMTTRN>
</BANKTRANLIST>
</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1>
</OFX>`;

  it('lê lançamentos, valores com ponto ou vírgula e o tipo (cartão)', () => {
    expect(looksLikeOfx(ofx)).toBe(true);
    const r = parseOfx(ofx, TODAY);
    expect(r.kind).toBe('cartao');
    expect(r.rows).toEqual([
      { date: '2026-11-05', amount: -4590, text: 'IFOOD *RESTAURANTE BOM', bankId: 'abc123' },
      { date: '2026-11-06', amount: -1200, text: 'PG *GUILHERME 8273645', bankId: 'abc124' },
      { date: '2026-11-10', amount: 50000, text: 'Pagamento recebido', bankId: 'abc125' },
    ]);
  });

  it('extrato de conta', () => {
    const conta = '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><STMTTRN><DTPOSTED>20261101<TRNAMT>-10.00<MEMO>PIX ENVIADO</STMTTRN></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>';
    const r = parseOfx(conta, TODAY);
    expect(r.kind).toBe('conta');
    expect(r.rows[0]).toEqual({ date: '2026-11-01', amount: -1000, text: 'PIX ENVIADO' });
  });
});

describe('arquivo', () => {
  it('Windows-1252 é decodificado quando não é UTF-8', () => {
    const bytes = new Uint8Array([0x50, 0x41, 0x44, 0x41, 0x52, 0x49, 0x41, 0x20, 0x50, 0xc3, 0x4f]); // "PADARIA PÃO" em 1252 (Ã = 0xC3)
    expect(decodeStatement(bytes)).toBe('PADARIA PÃO');
    expect(decodeStatement(new TextEncoder().encode('Padaria Pão'))).toBe('Padaria Pão');
  });

  it('reconhece PDF', () => {
    expect(looksLikePdf(new TextEncoder().encode('%PDF-1.4 ...'))).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode('date,title'))).toBe(false);
  });
});

describe('CSV', () => {
  it('fatura do Nubank (date,title,amount; compras positivas)', () => {
    const t = parseCsv('date,title,amount\n2026-11-03,Uber *Trip,23.45\n2026-11-04,"Loja, Centro - Parcela 2/3",100.00\n2026-11-10,Pagamento recebido,-500\n');
    expect(t.delimiter).toBe(',');
    const m = detectCsvMapping(t, TODAY)!;
    expect(m).toMatchObject({ headerRow: 0, date: 0, text: [1], amount: 2 });
    const { rows } = rowsFromCsv(t, m, TODAY);
    expect(rows).toEqual([
      { date: '2026-11-03', amount: 2345, text: 'Uber *Trip' },
      { date: '2026-11-04', amount: 10000, text: 'Loja, Centro - Parcela 2/3' },
      { date: '2026-11-10', amount: -50000, text: 'Pagamento recebido' },
    ]);
  });

  it('conta do Nubank (Data,Valor,Identificador,Descrição)', () => {
    const t = parseCsv(
      'Data,Valor,Identificador,Descrição\n05/11/2026,-35.00,6a1b-uuid,Transferência enviada pelo Pix - PADARIA PAO QUENTE - •••.123.456-•• - BANCO X\n06/11/2026,2500.00,7c2d-uuid,Transferência recebida pelo Pix - CLIENTE\n',
    );
    const m = detectCsvMapping(t, TODAY)!;
    expect(m.id).toBe(2);
    const { rows } = rowsFromCsv(t, m, TODAY);
    expect(rows[0]).toMatchObject({ date: '2026-11-05', amount: -3500, bankId: '6a1b-uuid' });
    expect(rows[1].amount).toBe(250000);
  });

  it('banco com ; e linhas antes do cabeçalho, juntando histórico e descrição', () => {
    const t = parseCsv(
      'Extrato Conta Corrente\nAgência: 0001;Conta: 12345-6\n\nData Lançamento;Histórico;Descrição;Valor;Saldo\n03/11/2026;Pix enviado;Mercado Sol;-1.234,56;100,00\n04/11/2026;Compra no débito;Posto Shell;-150,00;-50,00\n',
    );
    expect(t.delimiter).toBe(';');
    const m = detectCsvMapping(t, TODAY)!;
    expect(m.headerRow).toBe(2);
    expect(m.text).toEqual([1, 2]);
    expect(m.amount).toBe(3);
    const { rows } = rowsFromCsv(t, m, TODAY);
    expect(rows[0]).toEqual({ date: '2026-11-03', amount: -123456, text: 'Pix enviado - Mercado Sol' });
  });

  it('colunas separadas de crédito e débito', () => {
    const t = parseCsv('Data;Descrição;Crédito;Débito\n01/11/2026;Salário;3.000,00;\n02/11/2026;Aluguel;;1.500,00\n');
    const m = detectCsvMapping(t, TODAY)!;
    expect(m.amount).toBeNull();
    const { rows } = rowsFromCsv(t, m, TODAY);
    expect(rows.map((r) => r.amount)).toEqual([300000, -150000]);
  });

  it('sem cabeçalho: acha data, valor e texto pelo conteúdo', () => {
    const t = parseCsv('03/11/2026;IFOOD;-45,90\n04/11/2026;UBER TRIP;-12,30\n05/11/2026;FARMACIA;-30,00\n');
    const m = detectCsvMapping(t, TODAY)!;
    expect(m).toMatchObject({ headerRow: -1, date: 0, text: [1], amount: 2 });
    expect(rowsFromCsv(t, m, TODAY).rows).toHaveLength(3);
  });

  it('não reconhecido devolve null (o usuário escolhe as colunas)', () => {
    const t = parseCsv('a;b\nx;y\n');
    expect(detectCsvMapping(t, TODAY)).toBeNull();
  });
});
